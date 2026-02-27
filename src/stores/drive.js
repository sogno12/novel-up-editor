import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'
import { useLocalStore } from './local'
import { useSyncQueueStore } from './syncQueue'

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
            throw new Error('TOKEN_EXPIRED')
        }

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}))
            throw new Error(errorData.error?.message || `API_ERROR: ${res.status}`)
        }

        return res
    }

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
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder' })
        })
        const folder = await createRes.json()
        rootFolderId.value = folder.id
        return folder.id
    }

    // [초고속 로딩 지원] 오프라인 퍼스트 소설 목록 로딩 (로컬 DB 전용)
    async function listNovelsLocal() {
        console.log('[Drive] listNovelsLocal()')
        isLoading.value = true
        error.value = null

        const localStore = useLocalStore()

        try {
            // 1. 오프라인 퍼스트: 로컬 DB에서 즉각 로드
            const localNovels = await localStore.getNovelsLocal()
            if (localNovels && localNovels.length > 0) {
                novels.value = localNovels

                // 설정된 소설이 없으면 첫번째 선택
                if (!currentNovel.value) {
                    await selectNovel(novels.value[0])
                }
            }
        } catch (e) {
            console.warn('[Drive] listNovelsLocal exception (Network issue / Offline mode):', e)
        } finally {
            isLoading.value = false
        }
    }

    // [명시적 동기화 지원] 구글 드라이브 리프레시 전용 함수
    async function listNovelsRemote() {
        console.log('[Drive] listNovelsRemote()')
        const auth = useAuthStore()

        // 구글 로그인이 안되어있거나 토큰 만료면 중단
        if (!auth.isLoggedIn || auth.isExpired) {
            throw new Error('TOKEN_EXPIRED')
        }

        isLoading.value = true
        error.value = null
        const localStore = useLocalStore()

        try {
            // 2. 백그라운드 구글 드라이브 조회
            await findOrCreateRootFolder()
            const q = encodeURIComponent(`'${rootFolderId.value}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`)
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,createdTime)&orderBy=name`)
            const data = await res.json()
            const fetched = (data.files || []).sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            novels.value = fetched
            await localStore.saveNovelsLocal(fetched)

            if (currentNovel.value) {
                const stillExists = novels.value.find(n => n.id === currentNovel.value.id)
                if (stillExists) {
                    await listFiles(currentNovel.value.id)
                } else {
                    currentNovel.value = null
                    files.value = []
                    if (novels.value.length > 0) await selectNovel(novels.value[0])
                }
            } else if (novels.value.length > 0) {
                await selectNovel(novels.value[0])
            }
        } catch (e) {
            console.error('[Drive] listNovelsRemote exception:', e)
            throw e // 이 에러를 받아 catch문에서 UI 처리가 가능하도록 던집니다
        } finally {
            isLoading.value = false
        }
    }

    // 하위 호환성을 유지하기 위한 기존 통합 listNovels 함수 (앱 초기 로딩 시 사용)
    async function listNovels() {
        console.log('[Drive] listNovels()')
        await listNovelsLocal()

        const auth = useAuthStore()
        if (auth.isLoggedIn && !auth.isExpired) {
            await listNovelsRemote()
        }
    }

    async function selectNovel(novel) {
        currentNovel.value = { ...novel }
        files.value = []
        await listFiles(novel.id)
        const localStore = useLocalStore()
        await localStore.saveNovelsLocal(novels.value) // 혹시 모를 로컬DB 메타 동기화
    }

    // [초고속 로딩 지원] 오프라인 퍼스트 화 목록 로딩 및 메타데이터 대조
    async function listFiles(folderId) {
        isLoadingFiles.value = true
        error.value = null

        const id = folderId || currentNovel.value?.id
        if (!id) {
            isLoadingFiles.value = false
            return
        }

        const localStore = useLocalStore()
        const auth = useAuthStore()

        try {
            // 1. 오프라인 퍼스트: 로컬 캐시에서 해당 소설에 속한 파일만 뿌리기
            const allLocalFiles = await localStore.getAllFilesLocal()
            const uiFiles = allLocalFiles.filter(f => f.novelId === id)
            files.value = uiFiles

            if (!auth.isLoggedIn || auth.isExpired) {
                return
            }

            // 2. 백그라운드 구글 드라이브 메타데이터 조회
            const q = encodeURIComponent(`'${id}' in parents and name contains '.md' and trashed=false`)
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=name&pageSize=500`)
            const data = await res.json()
            const cloudFiles = (data.files || []).sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            // 3. 메타데이터 대조 (remote_newer 감지)
            const updatedUiFiles = []

            for (const cFile of cloudFiles) {
                const lFile = allLocalFiles.find(f => f.id === cFile.id)
                const cloudTime = new Date(cFile.modifiedTime).getTime()

                if (!lFile) {
                    // 외부 기기에서 새로 작성된 파일! (다운로드는 나중에 수동으로)
                    const newMetaFile = {
                        id: cFile.id,
                        novelId: id,
                        name: cFile.name,
                        content: '',
                        localModified: 0,
                        syncStatus: 'remote_newer'
                    }
                    await localStore.saveFileLocal(newMetaFile)
                    updatedUiFiles.push(newMetaFile)
                } else {
                    const localTime = lFile.localModified || 0

                    if (lFile.syncStatus === 'synced' && cloudTime > localTime) {
                        // 로컬 변경이 없었는데 밖에서 업데이트됨
                        lFile.syncStatus = 'remote_newer'
                        await localStore.saveFileLocal(lFile)
                    }

                    if (lFile.name !== cFile.name && lFile.syncStatus === 'synced') {
                        lFile.name = cFile.name
                        await localStore.saveFileLocal(lFile)
                    }

                    updatedUiFiles.push(lFile)
                }
            }

            // 로컬에는 존재하지만 구글 드라이브에는 (아직) 없는 모든 파일 유지
            const offlineCreatedFiles = allLocalFiles.filter(f => f.novelId === id && !cloudFiles.find(c => c.id === f.id))

            files.value = [...updatedUiFiles, ...offlineCreatedFiles].sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        } catch (e) {
            console.warn('[Drive] listFiles exception (Network issue / Offline mode):', e)
        } finally {
            isLoadingFiles.value = false
        }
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

    async function createNovel(name) {
        const auth = useAuthStore()
        const localStore = useLocalStore()

        // 1. 오프라인 퍼스트: 로컬에 먼저 소설 데이터 생성
        const newNovelId = auth.isLoggedIn && !auth.isExpired
            ? null // 온라인이면 구글 드라이브 ID를 받아서 쓸 것임
            : `local_novel_${Date.now()}` // 오프라인이면 임시 ID 부여

        let newFolder = { id: newNovelId, name: name, createdTime: new Date().toISOString() }

        if (auth.isLoggedIn && !auth.isExpired) {
            // 2. 온라인(동기화 켜짐): 구글 드라이브에 폴더 생성
            if (!rootFolderId.value) await findOrCreateRootFolder()
            try {
                const res = await fetchWithAuth(`${BASE}/files`, {
                    method: 'POST',
                    body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [rootFolderId.value] })
                })
                newFolder = await res.json()
            } catch (error) {
                console.error('구글 드라이브 소설 생성 실패, 오프라인 모드로 폴더 생성 유지', error)
                if (!newFolder.id) newFolder.id = `local_novel_${Date.now()}`
            }
        }

        // 3. 만들어진 소설 정보를 최상단 리스트에 추가하고 로컬에 저장
        novels.value.push(newFolder)
        novels.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
        await localStore.saveNovelsLocal(novels.value)

        // 새로 만든 소설 선택
        await selectNovel(newFolder)
        return newFolder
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

    // === 수동 제어(오프라인 퍼스트) 관련 임포트된 함수들 === 

    // 1화 파일 로컬 생성
    async function createFile(name) {
        if (!currentNovel.value) return
        if (!name.endsWith('.md')) name = name + '.md'

        const localStore = useLocalStore()

        const tempId = 'local_' + Date.now()
        const newFile = {
            id: tempId,
            novelId: currentNovel.value.id,
            name: name,
            content: '',
            localModified: Date.now(),
            syncStatus: 'local_unsynced'
        }

        await localStore.saveFileLocal(newFile)
        files.value = [...files.value, newFile].sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        return newFile
    }

    // 이름 변경
    async function renameFile(fileId, newName) {
        if (!newName.trim()) return
        if (!newName.endsWith('.md')) newName = newName.trim() + '.md'

        const localStore = useLocalStore()
        const lFile = await localStore.getFileLocal(fileId)
        if (lFile) {
            lFile.name = newName
            lFile.syncStatus = 'local_unsynced'
            lFile.localModified = Date.now()
            await localStore.saveFileLocal(lFile)
        }

        const f = files.value.find(f => f.id === fileId)
        if (f) f.name = newName
        files.value = [...files.value].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    }

    async function deleteFile(fileId) {
        const auth = useAuthStore()

        // [삭제 연동] 구글 드라이브 리모트 삭제 (오프라인/로컬 파일이 아닐 경우)
        if (!fileId.startsWith('local_')) {
            if (!auth.isLoggedIn) {
                throw new Error("동기화 로그인이 필요합니다.")
            }
            if (auth.isExpired) {
                auth.expireSession()
                auth.login()
                throw new Error("토큰이 만료되어 재로그인이 필요합니다.")
            }

            try {
                await fetchWithAuth(`${BASE}/files/${fileId}`, { method: 'DELETE' })
                console.log(`[Drive] Deleted remote file: ${fileId}`)
            } catch (e) {
                console.error('[Drive] Failed to delete remote file:', e)
                if (e.message.includes('401') || e.message.includes('TOKEN_EXPIRED')) {
                    auth.expireSession()
                    auth.login()
                    throw new Error("토큰이 만료되어 재로그인이 필요합니다.")
                }
                throw e // 에러 시 로컬 삭제 중단
            }
        }

        // 로컬 DB 삭제
        const localStore = useLocalStore()
        await localStore.deleteFileLocal(fileId)
        files.value = files.value.filter(f => f.id !== fileId)
    }

    async function deleteNovel(novelId) {
        const auth = useAuthStore()
        if (!auth.isLoggedIn) return

        if (auth.isExpired) {
            auth.expireSession()
            auth.login()
            throw new Error("토큰이 만료되어 재로그인이 필요합니다.")
        }

        try {
            await fetchWithAuth(`${BASE}/files/${novelId}`, { method: 'DELETE' })
        } catch (e) {
            if (e.message.includes('401') || e.message.includes('TOKEN_EXPIRED')) {
                auth.expireSession()
                auth.login()
                throw new Error("토큰이 만료되어 재로그인이 필요합니다.")
            }
            throw e
        }

        novels.value = novels.value.filter(n => n.id !== novelId)
        if (currentNovel.value?.id === novelId) {
            currentNovel.value = null
            files.value = []
        }

        const localStore = useLocalStore()
        const fetched = novels.value
        await localStore.saveNovelsLocal(fetched)
    }

    // (명시적 통신) ☁️⬆️ 로컬 변경분을 구글 드라이브로 업로드 (Push)
    async function pushFile(file, skipLogUpload = false) {
        if (!useAuthStore().isLoggedIn) throw new Error("동기화 로그인이 필요합니다.")

        try {
            const localStore = useLocalStore()

            // UI에서 넘어온 file 객체는 메타데이터뿐일 수 있으므로, 로컬 DB에서 가장 최신의 본문 텍스트를 가져옵니다.
            const dbFile = await localStore.getFileLocal(file.id)
            const freshContent = dbFile ? (dbFile.content || '') : (file.content || '')

            // 0. 부모 소설 폴더가 아직 로컬에만 있는 경우 (오프라인 생성 후 첫 동기화)
            if (file.novelId && file.novelId.startsWith('local_novel_')) {
                const novelIndex = novels.value.findIndex(n => n.id === file.novelId)
                if (novelIndex !== -1) {
                    const novel = novels.value[novelIndex]
                    if (!rootFolderId.value) await findOrCreateRootFolder()

                    console.log('☁️ 부모 소설 폴더를 구글 드라이브에 먼저 생성합니다...')
                    const res = await fetchWithAuth(`${BASE}/files`, {
                        method: 'POST',
                        body: JSON.stringify({ name: novel.name, mimeType: 'application/vnd.google-apps.folder', parents: [rootFolderId.value] })
                    })
                    const cloudFolder = await res.json()

                    const oldNovelId = novel.id
                    novel.id = cloudFolder.id

                    // 현재 선택된 소설이라면 업데이트
                    if (currentNovel.value?.id === oldNovelId) {
                        currentNovel.value.id = cloudFolder.id
                    }

                    // 메모리 상의 파일들의 novelId 업데이트
                    files.value.forEach(f => {
                        if (f.novelId === oldNovelId) {
                            f.novelId = cloudFolder.id
                        }
                    })

                    // 로컬 DB 전체 순회하며 파일들의 novelId 갱신
                    const allLocalFiles = await localStore.getAllFilesLocal()
                    for (const lFile of allLocalFiles) {
                        if (lFile.novelId === oldNovelId) {
                            lFile.novelId = cloudFolder.id
                            await localStore.saveFileLocal(lFile)
                        }
                    }

                    // 메타데이터(폴더 리스트) 저장
                    await localStore.saveNovelsLocal(novels.value)

                    // 현재 push 중인 file 객체의 novelId 갱신
                    file.novelId = cloudFolder.id
                }
            }

            // [에러수정] crypto.randomUUID()로 생성된 ID는 local_ 로 시작하지 않음. 정규식으로 UUID 판별 추가
            const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(file.id);
            if (file.id.startsWith('local_') || isUUID) {
                // 오프라인 상태에서 생성된 신규 파일 POST (구글에 새로 등록)
                const meta = { name: file.name, parents: [file.novelId], mimeType: 'text/markdown' }
                const form = new FormData()
                form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
                // 🚨 Decryption Issue 🚨 : localStore.getFileLocal(file.id) returns the decrypted plaintext here,
                // so freshContent is already the decrypted content ready to be sent to Google.
                form.append('file', new Blob([freshContent], { type: 'text/markdown' }))

                const res = await fetchWithAuth(`${UPLOAD_BASE}/files?uploadType=multipart`, {
                    method: 'POST',
                    body: form
                })
                const cloudFile = await res.json()

                // ID 스와핑 처리를 위한 명시적 작업 (Memory Arrays 갱신)
                const oldId = file.id
                file.id = cloudFile.id
                await localStore.deleteFileLocal(oldId)
                console.log(`[Drive] ID Swapped: ${oldId} -> ${file.id}`)
            } else {
                // 기존 파일 내용 PATCH
                await fetchWithAuth(`${UPLOAD_BASE}/files/${file.id}?uploadType=media`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'text/markdown' },
                    body: freshContent
                })
            }

            file.content = freshContent
            file.syncStatus = 'synced'
            await localStore.saveFileLocal(file)

            const index = files.value.findIndex(f => f.id === file.id || (f.id !== file.id && f.name === file.name))
            if (index !== -1) files.value[index] = file
            files.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            // 원고 푸시와 함께 로그도 드라이브에 명시적으로 업로드 (단, 일괄 동기화 시에는 생략 가능)
            if (!skipLogUpload) {
                const logStore = (await import('./logStore')).useLogStore()
                await logStore.uploadToDrive()
            }

        } catch (e) {
            console.error('Push 실패:', e)
            throw e
        }
    }

    // (명시적 통신) ☁️⬇️ 구글 드라이브 원본 다운로드하여 로컬 덮어쓰기 (Pull)
    async function pullFile(file) {
        if (!useAuthStore().isLoggedIn) throw new Error("동기화 로그인이 필요합니다.")

        try {
            const localStore = useLocalStore()
            let content = ''

            try {
                const res = await fetchWithAuth(`${BASE}/files/${file.id}?alt=media`)
                content = await res.text()
            } catch (e) {
                // 구글 문서(Docs) 포맷인 경우 Export API를 통해 다운로드 시도
                if (e.message && e.message.includes('Use Export')) {
                    const res = await fetchWithAuth(`${BASE}/files/${file.id}/export?mimeType=text/plain`)
                    content = await res.text()
                } else {
                    throw e
                }
            }

            file.content = content
            file.syncStatus = 'synced'
            file.localModified = Date.now()

            await localStore.saveFileLocal(file)

            const index = files.value.findIndex(f => f.id === file.id)
            if (index !== -1) files.value[index] = file

            return content
        } catch (e) {
            console.error('Pull 실패:', e)
            throw e
        }
    }

    async function updateFile(fileId, content) {
        // 기존 호환성용 API. 나중에 pushFile(fileId) 등에서 재사용될 수 있음.
        await fetchWithAuth(`${UPLOAD_BASE}/files/${fileId}?uploadType=media`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'text/markdown' },
            body: content
        })
    }

    // 메모리 누수 방지: 계정 전환 시 이전 유저의 목록 잔재 날리기
    function resetStore() {
        novels.value = []
        files.value = []
        currentNovel.value = null
        rootFolderId.value = null
        error.value = null
    }

    // === 대량 가져오기 매니저 ===
    async function enqueueImportedFiles(novelId, importedFilesArray) {
        if (!novelId || !importedFilesArray || importedFilesArray.length === 0) return

        const localStore = useLocalStore()
        const syncQueue = useSyncQueueStore()

        // 1. 현재 로컬/온라인에 있는 파일 목록 이름만 추출 (충돌 방지용)
        const existingNames = files.value.map(f => f.name)

        const filesToEnqueue = []

        for (const impFile of importedFilesArray) {
            let finalName = impFile.name

            // 🚨 [충돌 방지] 2. 이름 충돌 체킹: 동일한 파일명 존재 시 (1), (2) 형태로 안전 변환
            // files.value는 로컬(오프라인 DB)과 리모트(구글 드라이브)가 최초 병합된 마스터 리스트이므로 완벽한 충돌 방지가 보장됨
            let conflictCounter = 1
            while (existingNames.includes(finalName)) {
                const baseNameMatch = impFile.name.match(/(.+?)(?:\.md|\.txt)$/)
                const extMatch = impFile.name.match(/(\.md|\.txt)$/)
                const base = baseNameMatch ? baseNameMatch[1] : impFile.name
                const ext = extMatch ? extMatch[1] : ''

                finalName = `${base} (${conflictCounter})${ext}`
                conflictCounter++
            }

            existingNames.push(finalName) // 그 다음 순회 충돌 방지

            // 3. 로컬 DB에 암호화 저장 시도 (오프라인 퍼스트)
            // 브라우저 crypto 혹은 시간값을 활용하여 임시 고유 ID 발급 (명시적인 local_ 접두사 부여)
            const uuid = typeof crypto !== 'undefined' && crypto.randomUUID
                ? 'local_' + crypto.randomUUID()
                : 'local_' + Date.now() + '_' + Math.floor(Math.random() * 1000)

            const newFile = {
                id: uuid,
                novelId: novelId,
                name: finalName,
                content: impFile.content,
                localModified: Date.now(),
                syncStatus: 'pending_upload' // 🌟 큐의 트리거 키워드
            }

            // IndexedDB에 암호화하여 즉각 저장됨
            await localStore.saveFileLocal(newFile)
            files.value.push(newFile)
            filesToEnqueue.push(newFile.id)
        }

        // 파일 정렬 렌더링 갱신
        files.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        // 4. `syncQueue`에 백그라운드 업로드 지시
        for (const id of filesToEnqueue) {
            syncQueue.enqueue(id)
        }

        return filesToEnqueue
    }

    return {
        novels, files, rootFolderId, currentNovel,
        isLoading, isLoadingFiles, error,
        listNovels, listNovelsLocal, listNovelsRemote, selectNovel, listFiles,
        getFileContent, createNovel, createFile,
        updateFile, pushFile, pullFile, deleteFile, deleteNovel, renameFile,
        getOrCreateLogFile, readLogFile, updateLogFile, resetStore,
        enqueueImportedFiles
    }
})
