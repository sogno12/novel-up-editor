import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'
import { useLocalStore } from './local'

const BASE = 'https://www.googleapis.com/drive/v3'
const UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'
const SETTINGS_FOLDER_NAME = '_Settings'

export const useDriveApi = defineStore('drive-api', () => {
    const rootFolderId = ref(null)

    function authHeader() {
        const auth = useAuthStore()
        return `Bearer ${auth.accessToken}`
    }

    // 공통 통신 래퍼 함수 (모든 구글 API는 이 함수를 통과합니다)
    async function fetchWithAuth(url, options = {}) {
        const fetchOptions = { ...options }
        fetchOptions.headers = { ...(options.headers || {}) }
        fetchOptions.headers['Authorization'] = authHeader()

        if (!(fetchOptions.body instanceof window.FormData) && !fetchOptions.headers['Content-Type']) {
            fetchOptions.headers['Content-Type'] = 'application/json'
        }

        const res = await fetch(url, fetchOptions)

        if (res.status === 401) {
            console.warn('구글 토큰이 만료되었습니다. 재로그인 처리 대기.')
            const auth = useAuthStore()
            auth.isExpired = true
            auth.isTokenExpiredModalOpen = true
            throw new Error('TOKEN_EXPIRED')
        }

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}))
            throw new Error(errorData.error?.message || `API_ERROR: ${res.status}`)
        }

        return res
    }

    let _findRootPromise = null

    async function findOrCreateRootFolder() {
        // 1. 이미 메모리에 ID가 있다면 즉시 반환
        if (rootFolderId.value) return rootFolderId.value

        // 2. 이미 누군가 폴더를 찾거나 만드는 중이라면 그 약속(Promise)에 합류
        if (_findRootPromise) return _findRootPromise

        _findRootPromise = (async () => {
            try {
                const name = import.meta.env.VITE_DRIVE_FOLDER_NAME || 'NovelUp'
                const q = encodeURIComponent(`name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)
                // createdTime 정렬: 가장 오래된(원본) 폴더를 우선 사용
                const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,createdTime)&orderBy=createdTime`)

                const data = await res.json()
                if (data.files && data.files.length > 0) {
                    if (data.files.length > 1) {
                        console.warn(`[Drive] ⚠️ "${name}" 루트 폴더가 ${data.files.length}개 발견됨! 가장 오래된 폴더를 사용합니다:`, data.files.map(f => `${f.name}(${f.id.slice(0, 12)}, created=${f.createdTime})`))
                    }
                    rootFolderId.value = data.files[0].id
                } else {
                    const createRes = await fetchWithAuth(`${BASE}/files`, {
                        method: 'POST',
                        body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder' })
                    })
                    const folder = await createRes.json()
                    rootFolderId.value = folder.id
                }
                return rootFolderId.value
            } finally {
                _findRootPromise = null // 작업 완료 후 초기화
            }
        })()

        return _findRootPromise
    }

    async function getCloudNovels() {
        await findOrCreateRootFolder()
        const q = encodeURIComponent(`'${rootFolderId.value}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`)
        const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,createdTime)&orderBy=name`)
        const data = await res.json()
        return data.files || []
    }

    async function getCloudFiles(folderId) {
        const q = encodeURIComponent(`'${folderId}' in parents and (mimeType='application/vnd.google-apps.folder' or name contains '.md' or name contains '.json') and trashed=false`)
        const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,mimeType,modifiedTime,size)&orderBy=name&pageSize=500`)
        const data = await res.json()
        const cloudItems = data.files || []

        const cloudFolders = cloudItems.filter(item => item.mimeType === 'application/vnd.google-apps.folder')
        let cloudFiles = cloudItems.filter(item => item.mimeType !== 'application/vnd.google-apps.folder')

        let allFolders = [...cloudFolders]

        if (cloudFolders.length > 0) {
            const folderIdsQuery = cloudFolders.map(f => `'${f.id}' in parents`).join(' or ')
            const subQ = encodeURIComponent(`(${folderIdsQuery}) and (mimeType='application/vnd.google-apps.folder' or name contains '.md' or name contains '.json') and trashed=false`)
            const subRes = await fetchWithAuth(`${BASE}/files?q=${subQ}&fields=files(id,name,parents,mimeType,modifiedTime,size)&orderBy=name&pageSize=500`)
            const subData = await subRes.json()
            const subItems = subData.files || []

            const subFolders = subItems.filter(item => item.mimeType === 'application/vnd.google-apps.folder')
            const subFiles = subItems.filter(item => item.mimeType !== 'application/vnd.google-apps.folder')

            for (const subFile of subFiles) {
                const parentFolderId = subFile.parents ? subFile.parents[0] : null
                if (parentFolderId) {
                    subFile.chapterId = parentFolderId
                    const folderInfo = cloudFolders.find(f => f.id === parentFolderId)
                    if (folderInfo) {
                        subFile.chapterName = folderInfo.name
                        if (folderInfo.name === SETTINGS_FOLDER_NAME) {
                            subFile.isSetting = true
                        }
                    }
                }
            }
            cloudFiles = [...cloudFiles, ...subFiles]

            for (const subFold of subFolders) {
                const parentFolderId = subFold.parents ? subFold.parents[0] : null
                if (parentFolderId) {
                    const folderInfo = cloudFolders.find(f => f.id === parentFolderId)
                    if (folderInfo && folderInfo.name === SETTINGS_FOLDER_NAME) {
                        subFold.isSetting = true
                    }
                }
            }
            allFolders = [...allFolders, ...subFolders]

            // 1-depth Settings Folders 내부의 파일 조회
            if (subFolders.length > 0) {
                const subSubFolderIdsQuery = subFolders.map(f => `'${f.id}' in parents`).join(' or ')
                const subSubQ = encodeURIComponent(`(${subSubFolderIdsQuery}) and (name contains '.md' or name contains '.json') and trashed=false`)
                const subSubRes = await fetchWithAuth(`${BASE}/files?q=${subSubQ}&fields=files(id,name,parents,modifiedTime,size)&orderBy=name&pageSize=500`)
                const subSubData = await subSubRes.json()
                const subSubFiles = subSubData.files || []

                for (const ssf of subSubFiles) {
                    const parentFolderId = ssf.parents ? ssf.parents[0] : null
                    if (parentFolderId) {
                        ssf.chapterId = parentFolderId
                        const folderInfo = subFolders.find(f => f.id === parentFolderId)
                        if (folderInfo) {
                            ssf.chapterName = folderInfo.name
                            ssf.isSetting = true
                        }
                    }
                }
                cloudFiles = [...cloudFiles, ...subSubFiles]
            }
        }

        cloudFiles.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        return { cloudFiles, cloudFolders: allFolders }
    }

    async function getFileContent(fileId) {
        try {
            const res = await fetchWithAuth(`${BASE}/files/${fileId}?alt=media`)
            return await res.text()
        } catch (e) {
            if (e.message && e.message.includes('Use Export')) {
                const res = await fetchWithAuth(`${BASE}/files/${fileId}/export?mimeType=text/plain`)
                return await res.text()
            }
            throw e
        }
    }

    async function createCloudNovel(name) {
        await findOrCreateRootFolder()
        const res = await fetchWithAuth(`${BASE}/files`, {
            method: 'POST',
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [rootFolderId.value] })
        })
        return await res.json()
    }

    async function updateCloudNovelName(id, name) {
        await fetchWithAuth(`${BASE}/files/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name })
        })
    }

    async function deleteCloudFile(id) {
        await fetchWithAuth(`${BASE}/files/${id}`, { method: 'DELETE' })
    }

    async function createCloudFolder(name, parentId) {
        const res = await fetchWithAuth(`${BASE}/files`, {
            method: 'POST',
            body: JSON.stringify({
                name: name,
                mimeType: 'application/vnd.google-apps.folder',
                parents: [parentId]
            })
        })
        return await res.json()
    }

    async function createCloudFile(name, parentId, content, mimeType) {
        const meta = { name, parents: [parentId], mimeType }
        const form = new FormData()
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
        form.append('file', new Blob([content], { type: mimeType }))

        const res = await fetchWithAuth(`${UPLOAD_BASE}/files?uploadType=multipart`, {
            method: 'POST',
            body: form
        })
        return await res.json()
    }

    async function updateCloudFolderData(id, name) {
        await fetchWithAuth(`${BASE}/files/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name })
        })
    }

    async function updateCloudFileMultipart(id, name, content, mimeType) {
        const meta = { name }
        const form = new FormData()
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
        form.append('file', new Blob([content], { type: mimeType }))

        await fetchWithAuth(`${UPLOAD_BASE}/files/${id}?uploadType=multipart`, {
            method: 'PATCH',
            body: form
        })
    }

    async function moveCloudFile(id, newParentId, removeParentId) {
        await fetchWithAuth(
            `${BASE}/files/${id}?addParents=${newParentId}&removeParents=${removeParentId}&fields=id,parents`,
            { method: 'PATCH', body: JSON.stringify({}) }
        )
    }

    async function updateCloudFileMedia(id, content) {
        await fetchWithAuth(`${UPLOAD_BASE}/files/${id}?uploadType=media`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'text/markdown' },
            body: content
        })
    }

    async function getOrCreateLogFile() {
        const localStore = useLocalStore()
        const profileId = localStore.activeProfileId || 'default'
        const logFileName = `NovelUp_Logs_${profileId}.json`

        if (!rootFolderId.value) await findOrCreateRootFolder()
        const q = encodeURIComponent(`name='${logFileName}' and '${rootFolderId.value}' in parents and trashed=false`)
        const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id)`)
        const data = await res.json()

        if (data.files && data.files.length > 0) {
            return data.files[0].id
        }

        const meta = { name: logFileName, parents: [rootFolderId.value] }
        const createRes = await fetchWithAuth(`${BASE}/files`, {
            method: 'POST',
            body: JSON.stringify(meta)
        })
        const created = await createRes.json()

        await updateLogFile(created.id, [])
        return created.id
    }

    async function readLogFile(fileId) {
        const res = await fetchWithAuth(`${BASE}/files/${fileId}?alt=media`)
        if (!res.ok) return []
        return await res.json()
    }

    async function updateLogFile(fileId, logs) {
        const meta = { mimeType: 'application/json' }
        const form = new FormData()
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
        form.append('file', new Blob([JSON.stringify(logs)], { type: 'application/json' }))
        await fetchWithAuth(`${UPLOAD_BASE}/files/${fileId}?uploadType=multipart`, {
            method: 'PATCH',
            body: form
        })
    }

    return {
        rootFolderId,
        fetchWithAuth,
        findOrCreateRootFolder,
        getCloudNovels,
        getCloudFiles,
        getFileContent,
        createCloudNovel,
        updateCloudNovelName,
        deleteCloudFile,
        createCloudFolder,
        createCloudFile,
        updateCloudFolderData,
        updateCloudFileMultipart,
        moveCloudFile,
        updateCloudFileMedia,
        getOrCreateLogFile,
        readLogFile,
        updateLogFile
    }
})