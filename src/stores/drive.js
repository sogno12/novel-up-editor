import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'

const BASE = 'https://www.googleapis.com/drive/v3'
const UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'

export const useDriveStore = defineStore('drive', () => {
    const novels = ref([])       // 소설 목록 (서브폴더들)
    const files = ref([])        // 현재 선택된 소설의 화 목록
    const rootFolderId = ref(null)    // NovelUp 루트 폴더 ID
    const currentNovel = ref(null)    // { id, name } 현재 선택된 소설
    const isLoading = ref(false)
    const isLoadingFiles = ref(false)
    const error = ref(null)

    function authHeader() {
        const auth = useAuthStore()
        return `Bearer ${auth.accessToken}`
    }

    // 공통 통신 래퍼 함수 (모든 구글 API는 이 함수를 통과합니다)
    async function fetchWithAuth(url, options = {}) {
        options.headers = options.headers || {}
        options.headers['Authorization'] = authHeader()

        // FormData가 아닐 때, 명시된 Content-Type이 없으면 기본값(json) 지정
        if (!(options.body instanceof window.FormData) && !options.headers['Content-Type']) {
            options.headers['Content-Type'] = 'application/json'
        }

        const res = await fetch(url, options)

        // 🚨 401 에러 통합 처리!
        if (res.status === 401 || res.status === 403) {
            console.warn('구글 토큰이 만료되었거나 권한이 없습니다. 로그아웃 처리 대기.')
            const auth = useAuthStore()
            auth.isExpired = true
            throw new Error('TOKEN_EXPIRED')
        }

        // 다른 에러들 처리
        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}))
            throw new Error(errorData.error?.message || `API_ERROR: ${res.status}`)
        }

        return res
    }

    // 루트 폴더(NovelUp) 찾기 또는 생성
    async function findOrCreateRootFolder() {
        const name = import.meta.env.VITE_DRIVE_FOLDER_NAME || 'NovelUp'
        const q = encodeURIComponent(`name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)
        const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name)`)

        const data = await res.json()
        if (data.files && data.files.length > 0) {
            rootFolderId.value = data.files[0].id
            return rootFolderId.value
        }
        const createRes = await fetchWithAuth(`${BASE}/files`, {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder' })
        })
        const folder = await createRes.json()
        rootFolderId.value = folder.id
        return folder.id
    }

    // 소설 목록(서브폴더) 불러오기
    async function listNovels() {
        isLoading.value = true
        error.value = null
        try {
            await findOrCreateRootFolder()
            const q = encodeURIComponent(`'${rootFolderId.value}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`)
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,createdTime)&orderBy=name`)
            const data = await res.json()
            novels.value = (data.files || []).sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            if (currentNovel.value) {
                // 이미 소설 선택 중이면 → 파일 목록만 새로고침 (Drive 직접 삭제 반영)
                const stillExists = novels.value.find(n => n.id === currentNovel.value.id)
                if (stillExists) {
                    await listFiles(currentNovel.value.id)
                } else {
                    // 현재 소설이 삭제됐을 경우 첫 번째로 전환
                    currentNovel.value = null
                    files.value = []
                    if (novels.value.length > 0) await selectNovel(novels.value[0])
                }
            } else if (novels.value.length > 0) {
                await selectNovel(novels.value[0])
            }
        } catch (e) {
            console.error('[Drive] listNovels exception:', e)
            error.value = e.message
        } finally {
            isLoading.value = false
        }
    }

    // 소설 선택 → 해당 폴더의 화 목록 로드
    async function selectNovel(novel) {
        currentNovel.value = novel
        files.value = []
        await listFiles(novel.id)
    }

    // 선택된 소설 내 화(.md 파일) 목록 불러오기
    async function listFiles(folderId) {
        isLoadingFiles.value = true
        error.value = null
        try {
            const id = folderId || currentNovel.value?.id
            if (!id) return
            const q = encodeURIComponent(`'${id}' in parents and name contains '.md' and trashed=false`)
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=name&pageSize=500`)
            const data = await res.json()
            files.value = (data.files || []).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
        } catch (e) {
            console.error('[Drive] listFiles exception:', e)
            error.value = e.message
        } finally {
            isLoadingFiles.value = false
        }
    }

    async function getFileContent(fileId) {
        const res = await fetchWithAuth(`${BASE}/files/${fileId}?alt=media`)
        return await res.text()
    }

    // 새 소설(서브폴더) 생성
    async function createNovel(name) {
        if (!rootFolderId.value) await findOrCreateRootFolder()
        const res = await fetchWithAuth(`${BASE}/files`, {
            method: 'POST',
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [rootFolderId.value] })
        })
        const folder = await res.json()
        await listNovels()
        return folder
    }

    // 로그 파일용: NovelUp_Logs.json (id 반환 또는 생성)
    async function getOrCreateLogFile() {
        if (!rootFolderId.value) await findOrCreateRootFolder()
        const q = encodeURIComponent(`name='NovelUp_Logs.json' and '${rootFolderId.value}' in parents and trashed=false`)
        const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id)`)
        const data = await res.json()

        if (data.files && data.files.length > 0) {
            return data.files[0].id
        }

        // 새로 생성
        const meta = { name: 'NovelUp_Logs.json', parents: [rootFolderId.value] }
        const createRes = await fetchWithAuth(`${BASE}/files`, {
            method: 'POST',
            body: JSON.stringify(meta)
        })
        const created = await createRes.json()

        // 빈 배열 업로드
        await updateLogFile(created.id, [])
        return created.id
    }

    // 로그 파일 읽기
    async function readLogFile(fileId) {
        const res = await fetchWithAuth(`${BASE}/files/${fileId}?alt=media`)
        if (!res.ok) return []
        return await res.json()
    }

    // 로그 파일 덮어쓰기 (JSON)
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

    // 새 화(.md 파일) 생성
    async function createFile(name) {
        if (!currentNovel.value) return
        if (!name.endsWith('.md')) name = name + '.md'
        const meta = { name, parents: [currentNovel.value.id], mimeType: 'text/markdown' }
        const form = new FormData()
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
        form.append('file', new Blob([''], { type: 'text/markdown' }))
        const res = await fetchWithAuth(`${UPLOAD_BASE}/files?uploadType=multipart`, {
            method: 'POST',
            body: form
        })
        const file = await res.json()
        await listFiles()
        return file
    }

    async function updateFile(fileId, content) {
        await fetchWithAuth(`${UPLOAD_BASE}/files/${fileId}?uploadType=media`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'text/markdown' },
            body: content
        })
    }

    async function deleteFile(fileId) {
        await fetchWithAuth(`${BASE}/files/${fileId}`, { method: 'DELETE' })
        files.value = files.value.filter(f => f.id !== fileId)
    }

    async function deleteNovel(novelId) {
        await fetchWithAuth(`${BASE}/files/${novelId}`, { method: 'DELETE' })
        novels.value = novels.value.filter(n => n.id !== novelId)
        if (currentNovel.value?.id === novelId) {
            currentNovel.value = null
            files.value = []
        }
    }

    async function renameFile(fileId, newName) {
        if (!newName.trim()) return
        if (!newName.endsWith('.md')) newName = newName.trim() + '.md'
        await fetchWithAuth(`${BASE}/files/${fileId}`, {
            method: 'PATCH',
            body: JSON.stringify({ name: newName }),
        })
        // 로컬 배열 즉시 갱신
        const f = files.value.find(f => f.id === fileId)
        if (f) f.name = newName
        files.value = [...files.value].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    }

    return {
        novels, files, rootFolderId, currentNovel,
        isLoading, isLoadingFiles, error,
        listNovels, selectNovel, listFiles,
        getFileContent, createNovel, createFile,
        updateFile, deleteFile, deleteNovel, renameFile,
        getOrCreateLogFile, readLogFile, updateLogFile
    }
})
