import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'
import { useLocalStore } from './local'

const BASE = 'https://www.googleapis.com/drive/v3'
const UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'
const SETTINGS_FOLDER_NAME = '_Settings'

export const useDriveApi = defineStore('drive-api', () => {
    const rootFolderId = ref(null)
    const logFileId = ref(null) // Cache for log file ID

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

    function buildMultipartRelatedBody(metadata, content, mimeType) {
        const boundary = '-------314159265358979323846'
        const delimiter = `\r\n--${boundary}\r\n`
        const close_delim = `\r\n--${boundary}--`

        const body =
            delimiter +
            'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
            JSON.stringify(metadata) +
            delimiter +
            `Content-Type: ${mimeType}\r\n\r\n` +
            content +
            close_delim

        return { body, boundary }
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

        let allNovels = []
        let pageToken = null

        do {
            const pageTokenParam = pageToken ? `&pageToken=${pageToken}` : ''
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=nextPageToken,files(id,name,createdTime)&orderBy=name&pageSize=1000${pageTokenParam}`)
            const data = await res.json()
            if (data.files) allNovels = allNovels.concat(data.files)
            pageToken = data.nextPageToken
        } while (pageToken)

        return allNovels
    }

    async function getCloudFiles(folderId) {
        let allFiles = []
        let allFolders = []

        let foldersToSearch = [folderId]
        const folderIsSettingMap = { [folderId]: false }

        while (foldersToSearch.length > 0) {
            const chunk = foldersToSearch.splice(0, 30)
            const parentQuery = chunk.map(id => `'${id}' in parents`).join(' or ')
            const q = encodeURIComponent(`(${parentQuery}) and (mimeType='application/vnd.google-apps.folder' or mimeType='text/markdown' or mimeType='application/json' or mimeType='text/plain' or name contains '.md' or name contains '.json') and trashed=false`)

            let pageToken = null
            let fetchedItems = []

            do {
                const pageTokenParam = pageToken ? `&pageToken=${pageToken}` : ''
                const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=nextPageToken,files(id,name,parents,mimeType,modifiedTime,size)&orderBy=name&pageSize=1000${pageTokenParam}`)
                const data = await res.json()
                if (data.files) fetchedItems = fetchedItems.concat(data.files)
                pageToken = data.nextPageToken
            } while (pageToken)

            const newFolders = fetchedItems.filter(item => item.mimeType === 'application/vnd.google-apps.folder')
            const newFiles = fetchedItems.filter(item => item.mimeType !== 'application/vnd.google-apps.folder')

            for (const folder of newFolders) {
                const parentId = folder.parents ? folder.parents[0] : null
                const parentIsSetting = parentId ? folderIsSettingMap[parentId] : false
                folder.isSetting = parentIsSetting || folder.name === SETTINGS_FOLDER_NAME

                folderIsSettingMap[folder.id] = folder.isSetting
                foldersToSearch.push(folder.id)
                allFolders.push(folder)
            }

            for (const file of newFiles) {
                const parentId = file.parents ? file.parents[0] : null
                if (parentId && parentId !== folderId) {
                    file.chapterId = parentId
                    const parentFolder = allFolders.find(f => f.id === parentId)
                    if (parentFolder) {
                        file.chapterName = parentFolder.name
                    }
                }
                file.isSetting = parentId ? folderIsSettingMap[parentId] : false
                allFiles.push(file)
            }
        }

        allFiles.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
        return { cloudFiles: allFiles, cloudFolders: allFolders }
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

    // createCloudNovel 통합됨 -> createCloudFolder 사용

    // updateCloudNovelName 및 updateCloudFolderData 통합
    async function updateCloudItemName(id, name) {
        await fetchWithAuth(`${BASE}/files/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name })
        })
    }

    async function deleteCloudFile(id) {
        await fetchWithAuth(`${BASE}/files/${id}`, { method: 'DELETE' })
    }

    // 폴더 이름과 부모 ID를 받아 폴더 생성 (parentId가 없으면 루트 폴더에 생성)
    async function createCloudFolder(name, parentId = null) {
        if (!parentId) {
            await findOrCreateRootFolder()
            parentId = rootFolderId.value
        }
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
        const { body, boundary } = buildMultipartRelatedBody(meta, content, mimeType)

        const res = await fetchWithAuth(`${UPLOAD_BASE}/files?uploadType=multipart`, {
            method: 'POST',
            headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
            body: body
        })
        return await res.json()
    }

    // updateCloudFolderData 통합됨 -> updateCloudItemName 사용

    async function updateCloudFileMultipart(id, name, content, mimeType) {
        const meta = { name }
        const { body, boundary } = buildMultipartRelatedBody(meta, content, mimeType)

        await fetchWithAuth(`${UPLOAD_BASE}/files/${id}?uploadType=multipart`, {
            method: 'PATCH',
            headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
            body: body
        })
    }

    async function moveCloudFile(id, newParentId, removeParentId) {
        await fetchWithAuth(
            `${BASE}/files/${id}?addParents=${newParentId}&removeParents=${removeParentId}&fields=id,parents`,
            { method: 'PATCH', body: JSON.stringify({}) }
        )
    }

    async function updateCloudFileMedia(id, content, mimeType = 'text/markdown') {
        await fetchWithAuth(`${UPLOAD_BASE}/files/${id}?uploadType=media`, {
            method: 'PATCH',
            headers: { 'Content-Type': mimeType },
            body: content
        })
    }

    let _findLogFilePromise = null

    async function getOrCreateLogFile() {
        if (logFileId.value) return logFileId.value
        if (_findLogFilePromise) return _findLogFilePromise

        _findLogFilePromise = (async () => {
            try {
                const localStore = useLocalStore()
                const profileId = localStore.activeProfileId || 'default'
                const logFileName = `NovelUp_Logs_${profileId}.json`

                if (!rootFolderId.value) await findOrCreateRootFolder()
                const q = encodeURIComponent(`name='${logFileName}' and '${rootFolderId.value}' in parents and trashed=false`)
                const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id)`)
                const data = await res.json()

                if (data.files && data.files.length > 0) {
                    logFileId.value = data.files[0].id
                    return logFileId.value
                }

                const meta = { name: logFileName, parents: [rootFolderId.value] }
                const createRes = await fetchWithAuth(`${BASE}/files`, {
                    method: 'POST',
                    body: JSON.stringify(meta)
                })
                const created = await createRes.json()

                logFileId.value = created.id
                await updateLogFile(created.id, [])
                return created.id
            } finally {
                _findLogFilePromise = null
            }
        })()

        return _findLogFilePromise
    }

    async function readLogFile(fileId) {
        const res = await fetchWithAuth(`${BASE}/files/${fileId}?alt=media`)
        if (!res.ok) return []
        return await res.json()
    }

    async function updateLogFile(fileId, logs) {
        const meta = { mimeType: 'application/json' }
        const content = JSON.stringify(logs)
        const { body, boundary } = buildMultipartRelatedBody(meta, content, 'application/json')

        await fetchWithAuth(`${UPLOAD_BASE}/files/${fileId}?uploadType=multipart`, {
            method: 'PATCH',
            headers: {
                'Content-Type': `multipart/related; boundary=${boundary}`
            },
            body: body
        })
    }

    // 계정 전환 및 로그아웃 시 캐시 초기화
    function resetStore() {
        rootFolderId.value = null
        logFileId.value = null
    }

    return {
        rootFolderId,
        fetchWithAuth,
        findOrCreateRootFolder,
        getCloudNovels,
        getCloudFiles,
        getFileContent,
        createCloudFolder,
        updateCloudItemName,
        deleteCloudFile,
        createCloudFile,
        updateCloudFileMultipart,
        moveCloudFile,
        updateCloudFileMedia,
        getOrCreateLogFile,
        readLogFile,
        updateLogFile,
        resetStore
    }
})