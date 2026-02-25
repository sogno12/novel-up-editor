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

    function headers() {
        const auth = useAuthStore()
        return { Authorization: `Bearer ${auth.accessToken}`, 'Content-Type': 'application/json' }
    }

    // 루트 폴더(NovelUp) 찾기 또는 생성
    async function findOrCreateRootFolder() {
        const name = import.meta.env.VITE_DRIVE_FOLDER_NAME || 'NovelUp'
        const q = encodeURIComponent(`name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)
        const res = await fetch(`${BASE}/files?q=${q}&fields=files(id,name)`, { headers: headers() })
        if (!res.ok) {
            if (res.status === 401 || res.status === 403) throw new Error(`401 Unauthorized`)
            throw new Error(`HTTP error! status: ${res.status}`)
        }
        const data = await res.json()
        if (data.files && data.files.length > 0) {
            rootFolderId.value = data.files[0].id
            return rootFolderId.value
        }
        const createRes = await fetch(`${BASE}/files`, {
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
            const res = await fetch(`${BASE}/files?q=${q}&fields=files(id,name,createdTime)&orderBy=name`, { headers: headers() })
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
            if (e.message.includes('401') || e.message.includes('403')) {
                useAuthStore().logout()
            }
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
            const res = await fetch(`${BASE}/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=name&pageSize=500`, { headers: headers() })
            const data = await res.json()
            if (data.error) {
                console.error('[Drive] listFiles error:', data.error)
                // 401/403 → 토큰 만료나 권한 부족
                if (data.error.code === 401 || data.error.code === 403) {
                    error.value = '권한 오류 (' + data.error.code + '): 로그아웃 후 다시 로그인해 주세요.'
                } else {
                    error.value = data.error.message
                }
                return
            }
            files.value = (data.files || []).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
        } catch (e) {
            console.error('[Drive] listFiles exception:', e)
            error.value = e.message
        } finally {
            isLoadingFiles.value = false
        }
    }

    async function getFileContent(fileId) {
        const res = await fetch(`${BASE}/files/${fileId}?alt=media`, { headers: headers() })
        return await res.text()
    }

    // 새 소설(서브폴더) 생성
    async function createNovel(name) {
        if (!rootFolderId.value) await findOrCreateRootFolder()
        const res = await fetch(`${BASE}/files`, {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [rootFolderId.value] })
        })
        const folder = await res.json()
        await listNovels()
        return folder
    }

    // 새 화(.md 파일) 생성
    async function createFile(name) {
        if (!currentNovel.value) return
        if (!name.endsWith('.md')) name = name + '.md'
        const meta = { name, parents: [currentNovel.value.id], mimeType: 'text/markdown' }
        const form = new FormData()
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
        form.append('file', new Blob([''], { type: 'text/markdown' }))
        const res = await fetch(`${UPLOAD_BASE}/files?uploadType=multipart`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${useAuthStore().accessToken}` },
            body: form
        })
        const file = await res.json()
        await listFiles()
        return file
    }

    async function updateFile(fileId, content) {
        await fetch(`${UPLOAD_BASE}/files/${fileId}?uploadType=media`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${useAuthStore().accessToken}`, 'Content-Type': 'text/markdown' },
            body: content
        })
    }

    async function deleteFile(fileId) {
        await fetch(`${BASE}/files/${fileId}`, { method: 'DELETE', headers: headers() })
        files.value = files.value.filter(f => f.id !== fileId)
    }

    async function deleteNovel(novelId) {
        await fetch(`${BASE}/files/${novelId}`, { method: 'DELETE', headers: headers() })
        novels.value = novels.value.filter(n => n.id !== novelId)
        if (currentNovel.value?.id === novelId) {
            currentNovel.value = null
            files.value = []
        }
    }

    async function renameFile(fileId, newName) {
        if (!newName.trim()) return
        if (!newName.endsWith('.md')) newName = newName.trim() + '.md'
        await fetch(`${BASE}/files/${fileId}`, {
            method: 'PATCH',
            headers: headers(),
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
        updateFile, deleteFile, deleteNovel, renameFile
    }
})
