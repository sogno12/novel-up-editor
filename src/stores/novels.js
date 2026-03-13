import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'
import { useLocalStore } from './local'
import { useSyncQueueStore } from './syncQueue'

const BASE = 'https://www.googleapis.com/drive/v3'
const UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'

const SETTINGS_FOLDER_NAME = '_Settings'
const LOCAL_SATRT_WITH = 'local_'

// 파일 동기화 상태 상수 (모듈 레벨 export — 다른 파일에서 import 가능)
export const syncStatus = {
    synced: 'synced',                           // 동기화 완료
    local_unsynced: 'local_unsynced',           // 로컬에만 있는 파일
    remote_newer: 'remote_newer',               // 클라우드에 더 최신 버전 있음
    conflict: 'conflict',                       // 양쪽 모두 수정됨 (충돌)
    pending_move: 'pending_move',               // 오프라인 이동 대기 → 온라인 시 Drive PATCH
    pending_delete: 'pending_delete',           // 오프라인 삭제 대기 → 온라인 시 Drive DELETE
    remote_newer_moved: 'remote_newer_moved',   // 클라우드에 새 내용 + 로컬에서 위치 변경 (주의필요)
}

export const useNovelsStore = defineStore('novels', () => {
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
    // 동기화 큐에 파일 ID 추가
    function enqueue(fileId) {
        useSyncQueueStore().enqueue(fileId)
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

    // 🔒 로컬 ID 통합 생성기
    function generateLocalId() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return LOCAL_SATRT_WITH + crypto.randomUUID()
        }
        return LOCAL_SATRT_WITH + Date.now() + '_' + Math.floor(Math.random() * 1000000)
    }

    // 🔒 Race Condition 방어: 동시 호출 시 한 번만 실행되도록 Promise 캐싱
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

    // 오프라인 퍼스트 소설 목록 로딩 (로컬 DB 전용)
    async function listNovelsLocal() {
        console.log('[Drive] listNovelsLocal()')
        isLoading.value = true
        error.value = null

        const localStore = useLocalStore()

        try {
            // 1. 오프라인 퍼스트: 로컬 DB에서 즉각 로드
            const localNovels = await localStore.getNovelsLocal()
            console.log('[Drive] listNovelsLocal: 로컬 DB에서 소설 목록 로드', localNovels.length)
            if (localNovels && localNovels.length > 0) {
                // 삭제 예정 방어
                novels.value = localNovels.filter(n => n.syncStatus !== 'pending_delete')

                // 설정된 소설이 없으면 첫번째 선택
                if (!currentNovel.value && novels.value.length > 0) {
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
        console.log('[Drive] listNovelsRemote 요청')

        isLoading.value = true
        error.value = null
        const localStore = useLocalStore()

        try {
            // 2. 백그라운드 구글 드라이브 조회
            await findOrCreateRootFolder()
            const q = encodeURIComponent(`'${rootFolderId.value}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`)
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,createdTime)&orderBy=name`)
            const data = await res.json()
            // 클라우드와 로컬 대조: 로컬에 pending_delete가 마킹된 소설 제외
            const localNovels = await localStore.getNovelsLocal() || []
            const pendingDeletes = new Set(localNovels.filter(n => n.syncStatus === 'pending_delete').map(n => n.id))

            const fetched = (data.files || [])
                .filter(n => !pendingDeletes.has(n.id))
                .sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            // [FIX] 로컬 전용(local_*) 소설 + pending_delete 소설 보존
            const fetchedIds = new Set(fetched.map(n => n.id))
            const localOnlyNovels = localNovels.filter(n =>
                !fetchedIds.has(n.id) && n.syncStatus !== 'pending_delete'
            )
            const pendingDeleteNovels = localNovels.filter(n => n.syncStatus === 'pending_delete')

            // UI에는 클라우드 + 로컬 전용 표시 (pending_delete 제외)
            novels.value = [...fetched, ...localOnlyNovels].sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            // DB에는 모두 보존 (pending_delete 포함)
            const allToSave = [...fetched, ...localOnlyNovels]
            pendingDeleteNovels.forEach(n => {
                if (!allToSave.some(t => t.id === n.id)) allToSave.push(n)
            })
            await localStore.saveNovelsLocal(allToSave)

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
        } finally {
            isLoading.value = false
        }
    }

    // 하위 호환성을 유지하기 위한 기존 통합 listNovels 함수 (앱 초기 로딩 시 사용)
    async function listNovels() {
        console.log('[Drive] listNovels()')
        await listNovelsLocal() // 로컬드라이브 목록
        await listNovelsRemote() // 구글드라이브 목록
    }

    // 🔍 [진단 로깅] IndexedDB 파일 트리 덤프
    async function _dumpLocalFileTree(triggerLabel) {
        const localStore = useLocalStore()
        const novelId = currentNovel.value?.id
        if (!novelId) { console.log(`[📂 DUMP:${triggerLabel}] currentNovel 없음`); return }

        const allFiles = await localStore.getAllFilesLocal()
        const novelFiles = allFiles.filter(f => f.novelId === novelId)
        const orphans = allFiles.filter(f => !f.novelId)

        // 폴더 추출
        const folders = novelFiles.filter(f => f.isFolder)
        const nonFolderFiles = novelFiles.filter(f => !f.isFolder)

        console.group(`📂 [DUMP:${triggerLabel}] 소설="${currentNovel.value.name}" (${novelId.slice(0, 12)}...) | DB전체=${allFiles.length}개, 이 소설=${novelFiles.length}개, orphan(novelId없음)=${orphans.length}개`)

        for (const folder of folders) {
            const children = nonFolderFiles.filter(f => f.chapterId === folder.id)
            const tag = folder.isSetting ? '⚙️' : '📁'
            console.log(`  ${tag} ${folder.name} (id=${folder.id.slice(0, 20)}, isSetting=${folder.isSetting || false})`)
            for (const child of children) {
                console.log(`    📄 ${child.name} (id=${child.id.slice(0, 20)}, novelId=${child.novelId ? 'O' : '❌없음'}, isSetting=${child.isSetting || false})`)
            }
        }

        // 폴더에 속하지 않은 파일
        const rootFiles = nonFolderFiles.filter(f => !f.chapterId)
        if (rootFiles.length > 0) {
            console.log(`  📁 (루트, 폴더없음)`)
            for (const f of rootFiles) {
                console.log(`    📄 ${f.name} (id=${f.id.slice(0, 20)}, novelId=${f.novelId ? 'O' : '❌없음'}, isSetting=${f.isSetting || false})`)
            }
        }

        // orphan 파일 (novelId가 없는 항목)
        if (orphans.length > 0) {
            console.warn(`  ⚠️ orphan(novelId 없음): ${orphans.length}개`)
            for (const o of orphans) {
                console.warn(`    ❌ ${o.name || '(이름없음)'} (id=${(o.id || '?').toString().slice(0, 20)}, isFolder=${o.isFolder || false})`)
            }
        }

        console.groupEnd()
    }

    // 🧹 [임시] orphan 파일 일괄 삭제 (novelId가 없는 파일 제거)
    async function _cleanupOrphans() {
        const localStore = useLocalStore()
        const allFiles = await localStore.getAllFilesLocal()
        const orphans = allFiles.filter(f => !f.novelId)
        if (orphans.length === 0) return
        console.warn(`🧹 [CLEANUP] orphan ${orphans.length}개 삭제 시작...`)
        for (const o of orphans) {
            console.warn(`  🗑️ ${o.name || '(이름없음)'} (id=${(o.id || '?').toString().slice(0, 25)})`)
            await localStore.deleteFileLocal(o.id)
        }
        console.warn(`🧹 [CLEANUP] orphan ${orphans.length}개 삭제 완료`)
    }

    async function selectNovel(novel) {
        currentNovel.value = { ...novel }
        files.value = []
        await listFiles(novel.id)
        const localStore = useLocalStore()
        await localStore.saveNovelsLocal(novels.value) // 혹시 모를 로컬DB 메타 동기화
        await _cleanupOrphans()  // 🧹 orphan 정리
        await _dumpLocalFileTree('소설이동')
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
            let allLocalFiles = await localStore.getAllFilesLocal()
            // 🚨 N+1 방지: 소설이 가지고 있는 모든 파일(폴더 포함)을 가져옵니다.
            const uiFiles = allLocalFiles.filter(f => f.novelId === id)
            files.value = uiFiles

            if (!navigator.onLine) {
                // 🔍 [DEBUG] 오프라인 모드 시 파일 현황
                const settingsCount = uiFiles.filter(f => f.isSetting).length
                console.log(`[listFiles OFFLINE] novelId=${id}, total=${uiFiles.length}, settings=${settingsCount}`)
                if (settingsCount > 0) {
                    console.log(`  설정파일 목록:`, uiFiles.filter(f => f.isSetting).map(f => `${f.name}(id=${f.id.slice(0, 12)},folder=${f.isFolder},chId=${(f.chapterId || 'none').toString().slice(0, 12)})`))
                }
                return
            }

            // 🚨 2. 백그라운드 구글 드라이브 메타데이터 조회
            const q = encodeURIComponent(`'${id}' in parents and (mimeType='application/vnd.google-apps.folder' or name contains '.md' or name contains '.json') and trashed=false`)
            const res = await fetchWithAuth(`${BASE}/files?q=${q}&fields=files(id,name,mimeType,modifiedTime,size)&orderBy=name&pageSize=500`)
            const data = await res.json()
            const cloudItems = (data.files || [])

            // 🛡️ 방어: 클라우드 조회 결과가 비었지만 로컬에 데이터가 있는 경우
            // → drive.file 스코프로 인한 접근 제한 또는 잘못된 루트 폴더 참조로 판단, 로컬 캐시 유지
            if (cloudItems.length === 0 && uiFiles.length > 0) {
                console.warn(`[listFiles] ⚠️ 클라우드에서 하위 항목 0개 반환 (로컬에는 ${uiFiles.length}개 있음) → 로컬 캐시 유지`)
                return
            }

            const cloudFolders = cloudItems.filter(item => item.mimeType === 'application/vnd.google-apps.folder')
            let cloudFiles = cloudItems.filter(item => item.mimeType !== 'application/vnd.google-apps.folder')

            // 🔍 [진단] 1단계: 소설 직속 폴더/파일
            console.log(`[listFiles ONLINE] 1단계 소설직속: folders=${cloudFolders.map(f => f.name).join(',')} | files=${cloudFiles.map(f => f.name).join(',')}`)

            let allFolders = [...cloudFolders]

            if (cloudFolders.length > 0) {
                const folderIdsQuery = cloudFolders.map(f => `'${f.id}' in parents`).join(' or ')
                const subQ = encodeURIComponent(`(${folderIdsQuery}) and (mimeType='application/vnd.google-apps.folder' or name contains '.md' or name contains '.json') and trashed=false`)
                const subRes = await fetchWithAuth(`${BASE}/files?q=${subQ}&fields=files(id,name,parents,mimeType,modifiedTime,size)&orderBy=name&pageSize=500`)
                const subData = await subRes.json()
                const subItems = (subData.files || [])

                const subFolders = subItems.filter(item => item.mimeType === 'application/vnd.google-apps.folder')
                const subFiles = subItems.filter(item => item.mimeType !== 'application/vnd.google-apps.folder')

                // 🔍 [진단] 2단계: 하위 항목
                console.log(`[listFiles ONLINE] 2단계 하위: subFolders=${subFolders.map(f => `${f.name}(parent=${f.parents?.[0]?.slice(0, 10)})`).join(',')} | subFiles=${subFiles.map(f => `${f.name}(parent=${f.parents?.[0]?.slice(0, 10)})`).join(',')}`)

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
                        // 🔍 [진단] 파일-부모 매칭
                        console.log(`  [2단계] 파일 "${subFile.name}" → 부모폴더="${folderInfo?.name || '미발견'}" → isSetting=${subFile.isSetting || false}`)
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
                        // 🔍 [진단] 폴더-부모 매칭
                        console.log(`  [2단계] 폴더 "${subFold.name}" → 부모폴더="${folderInfo?.name || '미발견'}" → isSetting=${subFold.isSetting || false}`)
                    }
                }
                allFolders = [...allFolders, ...subFolders]

                // 1-depth Settings Folders 내부의 파일 조회
                if (subFolders.length > 0) {
                    const subSubFolderIdsQuery = subFolders.map(f => `'${f.id}' in parents`).join(' or ')
                    const subSubQ = encodeURIComponent(`(${subSubFolderIdsQuery}) and (name contains '.md' or name contains '.json') and trashed=false`)
                    const subSubRes = await fetchWithAuth(`${BASE}/files?q=${subSubQ}&fields=files(id,name,parents,modifiedTime,size)&orderBy=name&pageSize=500`)
                    const subSubData = await subSubRes.json()
                    const subSubFiles = (subSubData.files || [])

                    for (const ssf of subSubFiles) {
                        const parentFolderId = ssf.parents ? ssf.parents[0] : null
                        if (parentFolderId) {
                            ssf.chapterId = parentFolderId
                            const folderInfo = subFolders.find(f => f.id === parentFolderId)
                            if (folderInfo) {
                                ssf.chapterName = folderInfo.name
                                ssf.isSetting = true
                            }
                            // 🔍 [진단] 3단계 파일-부모 매칭
                            console.log(`  [3단계] 파일 "${ssf.name}" → 부모폴더="${folderInfo?.name || '미발견'}" → isSetting=${ssf.isSetting || false}`)
                        }
                    }
                    cloudFiles = [...cloudFiles, ...subSubFiles]
                }
            }

            // 🔍 [진단] 최종 isSetting 현황
            const settingFiles = cloudFiles.filter(f => f.isSetting)
            const settingFolders = allFolders.filter(f => f.isSetting)
            console.log(`[listFiles ONLINE] 최종: cloudFiles=${cloudFiles.length}개(설정=${settingFiles.length}), allFolders=${allFolders.length}개(설정=${settingFolders.length})`)

            // 다시 이름순 정렬
            cloudFiles.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

            // 3. 메타데이터 대조 (remote_newer 감지)
            const updatedUiFiles = []
            // 폴더 정보 업데이트용
            const updatedFolders = []

            // 폴더 로컬 저장
            for (const cFolder of allFolders) {
                let lFolder = allLocalFiles.find(f => f.id === cFolder.id && f.isFolder)
                if (!lFolder) {
                    lFolder = {
                        id: cFolder.id,
                        novelId: id,
                        name: cFolder.name,
                        isFolder: true,
                        isSettingFolder: cFolder.name === SETTINGS_FOLDER_NAME || cFolder.isSetting,
                        isSetting: cFolder.isSetting || false,
                        localModified: new Date(cFolder.modifiedTime).getTime()
                    }
                    await localStore.saveFileLocal(lFolder)
                } else if (lFolder.name !== cFolder.name) {
                    lFolder.name = cFolder.name
                    await localStore.saveFileLocal(lFolder)
                }
                updatedFolders.push(lFolder)
            }

            for (const cFile of cloudFiles) {
                const lFile = allLocalFiles.find(f => f.id === cFile.id && !f.isFolder)
                const cloudTime = new Date(cFile.modifiedTime).getTime()

                if (!lFile) {
                    // 외부 기기에서 새로 작성된 파일! (다운로드는 나중에 수동으로)
                    const newMetaFile = {
                        id: cFile.id,
                        novelId: id,
                        name: cFile.name,
                        content: '',
                        chapterId: cFile.chapterId || null,
                        chapterName: cFile.chapterName || null,
                        isSetting: cFile.isSetting || false,
                        localModified: 0,
                        syncStatus: syncStatus.remote_newer
                    }
                    await localStore.saveFileLocal(newMetaFile)
                    updatedUiFiles.push(newMetaFile)
                } else {
                    const localTime = lFile.localModified || 0

                    if (lFile.syncStatus === syncStatus.synced && cloudTime > localTime) {
                        // 로컬 변경이 없었는데 밖에서 업데이트됨
                        lFile.syncStatus = syncStatus.remote_newer
                        await localStore.saveFileLocal(lFile)
                    }

                    // 이름 변경 연동
                    if (lFile.name !== cFile.name && lFile.syncStatus === syncStatus.synced) {
                        lFile.name = cFile.name
                        await localStore.saveFileLocal(lFile)
                    }

                    // 폴더 이동 연동
                    if (lFile.chapterId !== cFile.chapterId && lFile.syncStatus === syncStatus.synced) {
                        lFile.chapterId = cFile.chapterId || null
                        lFile.chapterName = cFile.chapterName || null
                        lFile.isSetting = cFile.isSetting || false
                        await localStore.saveFileLocal(lFile)
                    }

                    updatedUiFiles.push(lFile)
                }
            }

            // 로컬에는 존재하지만 구글 드라이브에는 (아직) 없는 모든 파일/폴더 유지
            // [FIX] 기존 필터가 cloudFolders(top-level만)만 검사하여 서브폴더가 중복/유실되던 버그 수정
            const mergedIds = new Set([...updatedUiFiles.map(f => f.id), ...updatedFolders.map(f => f.id)])
            const offlineCreatedFiles = allLocalFiles.filter(f => f.novelId === id && !mergedIds.has(f.id))

            // 🔍 [DEBUG] 파일 병합 과정 추적 로깅
            const settingsInLocal = allLocalFiles.filter(f => f.novelId === id && f.isSetting)
            const settingsInUpdated = updatedUiFiles.filter(f => f.isSetting)
            const settingsInOffline = offlineCreatedFiles.filter(f => f.isSetting)
            console.log(`[listFiles DEBUG] novelId=${id}`)
            console.log(`  전체 로컬파일(이 소설): ${allLocalFiles.filter(f => f.novelId === id).length}개`)
            console.log(`  설정파일(로컬): ${settingsInLocal.length}개 →`, settingsInLocal.map(f => `${f.name}(${f.id.slice(0, 8)}...,folder=${f.isFolder},chId=${f.chapterId?.slice(0, 8)})`))
            console.log(`  updatedUiFiles: ${updatedUiFiles.length}개, updatedFolders: ${updatedFolders.length}개`)
            console.log(`  설정파일(cloud매칭): ${settingsInUpdated.length}개`)
            console.log(`  설정파일(offline잔존): ${settingsInOffline.length}개 →`, settingsInOffline.map(f => `${f.name}(${f.id.slice(0, 8)}...)`))
            console.log(`  mergedIds 크기: ${mergedIds.size}개`)

            files.value = [...updatedUiFiles, ...updatedFolders, ...offlineCreatedFiles].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
            console.log(`  최종 files.value: ${files.value.length}개 (설정: ${files.value.filter(f => f.isSetting).length}개)`)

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
        const localStore = useLocalStore()

        // 1. 오프라인 퍼스트: 로컬에 임시 ID로 데이터 생성
        const newNovelId = generateLocalId()
        let newFolder = {
            id: newNovelId,
            name: name,
            createdTime: new Date().toISOString(),
            syncStatus: syncStatus.local_unsynced
        }
        let settingsFolderId = generateLocalId()

        // 로컬 DB에 설정 폴더 기록
        const settingsFolderRecord = {
            id: settingsFolderId,
            novelId: newFolder.id,
            name: SETTINGS_FOLDER_NAME,
            isFolder: true,
            isSettingFolder: true,
            localModified: Date.now()
        }
        await localStore.saveFileLocal(settingsFolderRecord)

        // 소설 목록 수정
        novels.value.push(newFolder)
        novels.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
        await localStore.saveNovelsLocal(novels.value)

        // 🔒 [수동 모드] 큐에 등록 (자동 실행 없음)
        enqueue(newNovelId)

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

    // 파일/폴더 혹은 퀵 메모 로컬 생성
    async function createFile(name, options = {}) {
        if (!currentNovel.value) return

        const localStore = useLocalStore()

        const newRecord = {
            id: generateLocalId(),
            novelId: currentNovel.value.id,
            name: name,
            content: options.content || '',
            chapterId: options.chapterId || null,
            chapterName: options.chapterName || null,
            isSetting: options.isSetting || false,
            isFolder: options.isFolder || false,
            localModified: Date.now(),
            syncStatus: 'local_unsynced'
        }

        await localStore.saveFileLocal(newRecord)
        console.log(`[createFile] 저장완료: name=${newRecord.name}, id=${newRecord.id}, novelId=${newRecord.novelId}, isSetting=${newRecord.isSetting}, chapterId=${newRecord.chapterId}`)

        // 🔍 [DEBUG] 저장 직후 확인
        const verifyFile = await localStore.getFileLocal(newRecord.id)
        if (!verifyFile) {
            console.error(`[createFile] ❌ 파일 저장 검증 실패! id=${newRecord.id}`)
        } else {
            // 저장된 레코드의 novelId 검증
            if (!verifyFile.novelId) {
                console.error(`[createFile] ❌ 저장된 레코드에 novelId 없음!`, verifyFile)
            }
        }

        files.value = [...files.value, newRecord].sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        // 🔒 [수동 모드] 큐에 등록
        enqueue(newRecord.id)

        const label = newRecord.isFolder ? '폴더생성' : '파일생성'
        await _dumpLocalFileTree(label)

        return newRecord
    }

    // 이름 변경
    async function renameFile(fileId, newName) {
        if (!newName.trim()) return

        let finalName = newName.trim()

        const localStore = useLocalStore()
        const lFile = await localStore.getFileLocal(fileId)
        if (lFile) {
            lFile.name = finalName
            lFile.syncStatus = syncStatus.local_unsynced
            lFile.localModified = Date.now()
            await localStore.saveFileLocal(lFile)

            // 🔒 [수동 모드] 큐에 등록
            enqueue(fileId)
        }

        if (f) f.name = finalName
        files.value = [...files.value].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    }

    async function deleteFile(fileId) {
        const localStore = useLocalStore()
        const isLocalOnly = fileId.startsWith(LOCAL_SATRT_WITH)

        if (!isLocalOnly) {
            // 지연 삭제 마킹 (pending_delete)
            const lFile = await localStore.getFileLocal(fileId)
            if (lFile) {
                lFile.syncStatus = syncStatus.pending_delete
                await localStore.saveFileLocal(lFile)
                console.log(`[Drive] 삭제 예약: ${fileId} → ${syncStatus.pending_delete}`)

                // 🔒 [수동 모드] 큐에 등록
                enqueue(fileId)
            }
            // UI에서만 즉시 숨김 (로컬 DB 레코드는 유지하여 push 시 실제 삭제)
            files.value = files.value.filter(f => f.id !== fileId)
            return
        } else {
            // local_ 파일: 로컬에만 존재하므로 바로 삭제
            await localStore.deleteFileLocal(fileId)
        }

        files.value = files.value.filter(f => f.id !== fileId)
    }

    // [내부 전용] 클라우드 파일만 즉시 삭제 (syncQueue에서 pending_delete 처리 시 호출)
    async function deleteFileDirect(fileId) {
        const localStore = useLocalStore()
        try {
            await fetchWithAuth(`${BASE}/files/${fileId}`, { method: 'DELETE' })
            console.log(`[Drive] deleteFileDirect: 클라우드 삭제 완료 ${fileId}`)
        } catch (e) {
            // 404 = 이미 삭제됨 → 정상 처리
            if (e.message && (e.message.includes('404') || e.message.includes('notFound'))) {
                console.warn(`[Drive] deleteFileDirect: 이미 삭제되어 있음 (404) ${fileId}`)
            } else {
                throw e
            }
        }
        await localStore.deleteFileLocal(fileId)
        files.value = files.value.filter(f => f.id !== fileId)
    }

    /**
     * 파일 또는 폴더의 위치를 이동합니다 (다른 폴더 또는 루트).
     * [핵심 로직]
     * 1. 유효성 검사: 존재 여부 확인 및 설정/일반 파일 간의 폴더 교차 이동 방지.
     * 2. 상태 체크: 'conflict' 상태인 파일은 정합성을 위해 이동을 차단함.
     * 3. 온라인 처리 (클라우드 파일):
     * - 'remote_newer'인 경우 데이터 유실 방지를 위해 Pull-Before-Move 수행.
     * - Google Drive API(PATCH)를 호출하여 부모 폴더(parents)를 즉시 교체.
     * 4. 오프라인/로컬 처리:
     * - 클라우드 파일: 'pending_move' 또는 'remote_newer_moved' 상태로 마킹하여 지연 동기화 예약.
     * - 로컬 전용 파일: 위치 정보만 수정하고 'local_unsynced' 유지.
     * 5. 후처리: 로컬 DB(IndexedDB) 저장 및 메모리(files.value) 즉시 갱신.
     * @param {string} fileId - 이동할 파일/폴더의 ID
     * @param {string|null} newChapterId - 대상 폴더 ID (Root 이동 시 null)
     */
    async function moveFile(fileId, newChapterId) {
        const localStore = useLocalStore()

        const lFile = await localStore.getFileLocal(fileId)
        if (!lFile) {
            console.warn(`[Drive] moveFile: 파일을 찾을 수 없음 ${fileId}`)
            return
        }

        // 유효성 검사: isSetting 파일은 설정 폴더(isSetting) or Root 로만 이동 가능
        if (lFile.isSetting && newChapterId) {
            const targetFolder = files.value.find(f => f.id === newChapterId && f.isFolder)
            if (targetFolder && !targetFolder.isSetting) {
                console.warn(`[Drive] moveFile: 설정 파일은 설정 폴더로만 이동 가능합니다.`)
                return
            }
        }
        // 반대: 일반 파일은 일반 폴더 or Root 로만 이동 가능
        else if (!lFile.isSetting && newChapterId) {
            const targetFolder = files.value.find(f => f.id === newChapterId && f.isFolder)
            if (targetFolder && targetFolder.isSetting) {
                console.warn(`[Drive] moveFile: 일반 파일은 설정 폴더로 이동 불가합니다.`)
                return
            }
        }

        const oldChapterId = lFile.chapterId || null
        const isCloudFile = !fileId.startsWith(LOCAL_SATRT_WITH)
        const currentStatus = lFile.syncStatus

        // ❌ conflict 상태 파일은 이동 차단 (충돌 해결 먼저)
        if (currentStatus === syncStatus.conflict) {
            const { useUiStore } = await import('./uiStore')
            useUiStore().showAlert(
                '충돌 상태인 파일은 이동할 수 없습니다.\n먼저 충돌을 해결해 주세요.',
                '파일 이동 불가'
            )
            return
        }

        // 🔴 지연 이동 마킹 (오프라인 퍼스트)
        lFile.chapterId = newChapterId
        if (isCloudFile) {
            if (currentStatus === syncStatus.remote_newer) {
                lFile.syncStatus = syncStatus.remote_newer_moved
                lFile.pendingRemoveParentId = oldChapterId
                console.log(`[Drive] moveFile: 오프라인 remote_newer 이동 → remote_newer_moved ${fileId}`)
            } else {
                lFile.syncStatus = syncStatus.pending_move
                lFile.pendingRemoveParentId = oldChapterId
                console.log(`[Drive] moveFile: 오프라인 이동 예약 ${fileId} → chapterId=${newChapterId}`)
            }
        } else {
            lFile.syncStatus = syncStatus.local_unsynced
        }

        await localStore.saveFileLocal(lFile)

        // 🔒 [수동 모드] 큐에 등록
        enqueue(fileId)

        // 메모리 즉시 반영
        const idx = files.value.findIndex(f => f.id === fileId)
        if (idx !== -1) {
            files.value[idx] = { ...files.value[idx], chapterId: newChapterId }
        }
    }

    async function deleteNovel(novelId) {
        const localStore = useLocalStore()
        const isLocalOnly = novelId.startsWith(LOCAL_SATRT_WITH)

        if (isLocalOnly) {
            // 로컬 전용 소설은 즉시 삭제
            novels.value = novels.value.filter(n => n.id !== novelId)
            let savedNovels = await localStore.getNovelsLocal() || []
            savedNovels = savedNovels.filter(n => n.id !== novelId)
            await localStore.saveNovelsLocal(savedNovels)

            // 관련 파일도 로컬 DB에서 즉각 삭제
            const allLocalFiles = await localStore.getAllFilesLocal()
            const toDelete = allLocalFiles.filter(f => f.novelId === novelId)
            for (const f of toDelete) {
                await localStore.deleteFileLocal(f.id)
            }
        } else {
            // 클라우드 연동 소설은 지연 삭제 (pending_delete) 마킹
            let savedNovels = await localStore.getNovelsLocal() || []
            const target = savedNovels.find(n => n.id === novelId)
            if (target) {
                target.syncStatus = syncStatus.pending_delete
                await localStore.saveNovelsLocal(savedNovels)
            }
            novels.value = novels.value.filter(n => n.id !== novelId)

            // 하위 파일들도 모두 pending_delete 마킹 (클라우드에도 지워질 수 있도록)
            const allLocalFiles = await localStore.getAllFilesLocal()
            const toDelete = allLocalFiles.filter(f => f.novelId === novelId)
            for (const f of toDelete) {
                f.syncStatus = syncStatus.pending_delete
                await localStore.saveFileLocal(f)
            }

            // 🔒 [수동 모드] 소설 + 하위 파일 큐에 등록
            const sq = useSyncQueueStore()
            sq.enqueue(novelId)
            for (const f of toDelete) {
                sq.enqueue(f.id)
            }
        }

        if (currentNovel.value?.id === novelId) {
            currentNovel.value = null
            files.value = []
            if (novels.value.length > 0) {
                await selectNovel(novels.value[0])
            }
        }
    }

    // 소설 동기화 처리 전담 함수
    async function pushNovel(novel) {
        const localStore = useLocalStore()

        // 이미 동기화가 진행 중이라면 Lock
        if (_pushPromises.has(novel.id)) {
            await _pushPromises.get(novel)
            return novel
        }

        const promise = (async () => {
            if (!rootFolderId.value) await findOrCreateRootFolder()

            // 1. 삭제 예정 (pending_delete)
            if (novel.syncStatus === syncStatus.pending_delete) {
                if (!novel.id.startsWith(LOCAL_SATRT_WITH)) {
                    try {
                        await fetchWithAuth(`${BASE}/files/${novel.id}`, { method: 'DELETE' })
                    } catch (e) {
                        if (e.status !== 404) throw e
                    }
                }

                // 로컬 진짜 삭제
                let savedNovels = await localStore.getNovelsLocal() || []
                savedNovels = savedNovels.filter(n => n.id !== novel.id)
                await localStore.saveNovelsLocal(savedNovels)

                // 메모리상에 아직 있다면 완전히 지우기
                novels.value = novels.value.filter(n => n.id !== novel.id)
                return null
            }

            // 2. 신규 생성 (local_)
            if (novel.id.startsWith(LOCAL_SATRT_WITH)) {
                console.log('☁️ 신규 소설 폴더를 구글 드라이브에 생성합니다:', novel.name)
                const res = await fetchWithAuth(`${BASE}/files`, {
                    method: 'POST',
                    body: JSON.stringify({ name: novel.name, mimeType: 'application/vnd.google-apps.folder', parents: [rootFolderId.value] })
                })
                const cloudFolder = await res.json()

                const oldNovelId = novel.id
                novel.id = cloudFolder.id
                novel.syncStatus = syncStatus.synced

                if (currentNovel.value?.id === oldNovelId) {
                    currentNovel.value.id = cloudFolder.id
                }

                files.value.forEach(f => {
                    if (f.novelId === oldNovelId) f.novelId = cloudFolder.id
                })

                const allLocalFiles = await localStore.getAllFilesLocal()
                for (const lFile of allLocalFiles) {
                    if (lFile.novelId === oldNovelId) {
                        lFile.novelId = cloudFolder.id
                        await localStore.saveFileLocal(lFile)
                    }
                }

                let savedNovels = await localStore.getNovelsLocal() || []
                const targetIdx = savedNovels.findIndex(n => n.id === oldNovelId)
                if (targetIdx !== -1) {
                    savedNovels[targetIdx] = novel
                } else {
                    savedNovels.push(novel)
                }
                await localStore.saveNovelsLocal(savedNovels)

                return novel
            }

            // 3. 이름 수정 (PATCH)
            if (novel.syncStatus === syncStatus.local_unsynced) {
                console.log('☁️ 소설 이름 변경 클라우드 반영:', novel.name)
                await fetchWithAuth(`${BASE}/files/${novel.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ name: novel.name })
                })
                novel.syncStatus = syncStatus.synced

                let savedNovels = await localStore.getNovelsLocal() || []
                const target = savedNovels.find(n => n.id === novel.id)
                if (target) {
                    target.syncStatus = syncStatus.synced
                    await localStore.saveNovelsLocal(savedNovels)
                }
                return novel
            }

            return novel
        })()

        _pushPromises.set(novel.id, promise)
        try {
            return await promise
        } finally {
            _pushPromises.delete(novel.id)
        }
    }

    const _pushPromises = new Map()

    // 소설 이름 변경
    async function renameNovel(novelId, newName) {
        if (!newName.trim()) return

        const localStore = useLocalStore()

        // 1. 메모리 업데이트
        const targetNovel = novels.value.find(n => n.id === novelId)
        if (targetNovel) {
            targetNovel.name = newName
            targetNovel.syncStatus = syncStatus.local_unsynced
        }
        if (currentNovel.value?.id === novelId) {
            currentNovel.value.name = newName
            currentNovel.value.syncStatus = syncStatus.local_unsynced
        }
        novels.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        // 2. 로컬 DB 업데이트
        await localStore.saveNovelsLocal(novels.value)

        // 🔒 [수동 모드] 큐에 등록
        enqueue(novelId)
    }

    // (명시적 통신) ☁️⬆️ 로컬 변경분을 구글 드라이브로 업로드 (Push)
    async function pushFile(file, skipLogUpload = false) {

        // 🚨 동일 파일에 대한 동시 다발적 Push(예: 부모 폴더 연쇄 Push)로 인한 중복 생성 방지 Lock
        if (_pushPromises.has(file.id)) {
            await _pushPromises.get(file.id)
            return
        }

        const promise = _doPushFile(file, skipLogUpload)
        _pushPromises.set(file.id, promise)
        try {
            await promise
        } finally {
            _pushPromises.delete(file.id)
            // 파일 ID가 교체(Swapped)된 경우를 위해 구 ID로 들어간 Map 정리 (새 ID는 어차피 끝난 후라 문제 없음)
            _pushPromises.delete(file.id)
        }
    }

    async function _doPushFile(file, skipLogUpload) {
        try {
            const localStore = useLocalStore()

            // UI에서 넘어온 file 객체는 메타데이터뿐일 수 있으므로, 로컬 DB에서 가장 최신의 본문 텍스트를 가져옵니다.
            const dbFile = await localStore.getFileLocal(file.id)
            const freshContent = dbFile ? (dbFile.content || '') : (file.content || '')

            // 0. 부모 소설 폴더가 아직 로컬에만 있는 경우 (오프라인 생성 후 첫 동기화)
            if (file.novelId && file.novelId.startsWith(LOCAL_SATRT_WITH)) {
                const novelIndex = novels.value.findIndex(n => n.id === file.novelId)
                if (novelIndex !== -1) {
                    const novel = novels.value[novelIndex]

                    const pushedNovel = await pushNovel(novel)
                    if (pushedNovel) {
                        file.novelId = pushedNovel.id
                    }
                }
            }

            // 새로운 폴더 혹은 파일인지 확인 (일원화된 ID 체계)
            if (file.id.startsWith(LOCAL_SATRT_WITH)) {

                // 🚨 폴더 생성 로직 분기
                if (file.isFolder) {
                    let parentId = file.novelId
                    if (file.isSetting) {
                        const allLocalFiles = await localStore.getAllFilesLocal()
                        const sf = allLocalFiles.find(f => f.isFolder && f.name === SETTINGS_FOLDER_NAME && f.novelId === file.novelId)
                        if (sf) parentId = sf.id
                    }

                    const res = await fetchWithAuth(`${BASE}/files`, {
                        method: 'POST',
                        body: JSON.stringify({
                            name: file.name,
                            mimeType: 'application/vnd.google-apps.folder',
                            parents: [parentId]
                        })
                    })
                    const cloudFolder = await res.json()

                    const oldId = file.id
                    file.id = cloudFolder.id
                    await localStore.deleteFileLocal(oldId)
                    console.log(`[Drive] Folder ID Swapped: ${oldId} -> ${file.id}`)

                    // 하위 파일들의 chapterId 메모리 및 로컬 갱신
                    files.value.forEach(f => {
                        if (f.chapterId === oldId) f.chapterId = cloudFolder.id
                    })
                    const allLocalFiles = await localStore.getAllFilesLocal()
                    for (const lFile of allLocalFiles) {
                        if (lFile.chapterId === oldId) {
                            lFile.chapterId = cloudFolder.id
                            await localStore.saveFileLocal(lFile)
                        }
                    }

                } else {
                    // 일반 파일 생성
                    let parentId = file.chapterId

                    // 파일의 부모 폴더가 아직 로컬 ID인 경우, 폴더를 먼저 push
                    if (parentId && parentId.startsWith(LOCAL_SATRT_WITH)) {
                        const parentFolder = files.value.find(f => f.id === parentId && f.isFolder)
                        if (parentFolder) {
                            console.log(`☁️ 하위 파일의 부모 폴더를 먼저 push합니다: ${parentFolder.name}`)
                            await pushFile(parentFolder, true)
                            // 폴더 ID가 클라우드 ID로 교체되었으므로 갱신
                            parentId = parentFolder.id
                            file.chapterId = parentFolder.id
                        }
                    }

                    if (!parentId) {
                        if (file.isSetting) {
                            const allLocalFiles = await localStore.getAllFilesLocal()
                            const sf = allLocalFiles.find(f => f.isFolder && f.name === SETTINGS_FOLDER_NAME && f.novelId === file.novelId && !f.chapterId)
                            parentId = sf ? sf.id : file.novelId
                        } else {
                            parentId = file.novelId
                        }
                    }
                    const mimeType = file.name.endsWith('.json') ? 'application/json' : 'text/markdown'

                    const meta = { name: file.name, parents: [parentId], mimeType: mimeType }
                    const form = new FormData()
                    form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
                    form.append('file', new Blob([freshContent], { type: mimeType }))

                    const res = await fetchWithAuth(`${UPLOAD_BASE}/files?uploadType=multipart`, {
                        method: 'POST',
                        body: form
                    })
                    const cloudFile = await res.json()

                    // ID 스와핑 처리를 위한 명시적 작업 (Memory Arrays 갱신)
                    const oldId = file.id
                    file.id = cloudFile.id
                    await localStore.deleteFileLocal(oldId)
                    console.log(`[Drive] File ID Swapped: ${oldId} -> ${file.id}`)
                }
            } else {
                // 기존 클라우드 파일 업데이트

                if (file.syncStatus === syncStatus.pending_move) {
                    // 🔀 pending_move: 부모 폴더 변경 (addParents/removeParents)
                    let newParentId = file.chapterId
                    if (!newParentId) {
                        if (file.isSetting) {
                            const localStore = useLocalStore()
                            const allLocal = await localStore.getAllFilesLocal()
                            const sf = allLocal.find(f => f.isFolder && f.name === SETTINGS_FOLDER_NAME && f.novelId === file.novelId)
                            newParentId = sf ? sf.id : file.novelId
                        } else {
                            newParentId = currentNovel.value?.id || file.novelId
                        }
                    }

                    let removeParentId = file.pendingRemoveParentId
                    if (!removeParentId) {
                        if (file.isSetting) {
                            const localStore = useLocalStore()
                            const allLocal = await localStore.getAllFilesLocal()
                            const sf = allLocal.find(f => f.isFolder && f.name === SETTINGS_FOLDER_NAME && f.novelId === file.novelId)
                            removeParentId = sf ? sf.id : file.novelId
                        } else {
                            removeParentId = currentNovel.value?.id || file.novelId
                        }
                    }

                    await fetchWithAuth(
                        `${BASE}/files/${file.id}?addParents=${newParentId}&removeParents=${removeParentId}&fields=id,parents`,
                        { method: 'PATCH', body: JSON.stringify({}) }
                    )
                    console.log(`[Drive] pushFile(pending_move): 클라우드 이동 완료 ${file.id}`)
                    // 임시 필드 정리
                    delete file.pendingRemoveParentId

                } else if (!file.isFolder) {
                    // 일반 내용 업데이트 (기존 로직) + 이름 메타데이터 함께 업데이트
                    const mimeType = file.name.endsWith('.json') ? 'application/json' : 'text/markdown'
                    const meta = { name: file.name }
                    const form = new FormData()
                    form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
                    form.append('file', new Blob([freshContent], { type: mimeType }))

                    await fetchWithAuth(`${UPLOAD_BASE}/files/${file.id}?uploadType=multipart`, {
                        method: 'PATCH',
                        body: form
                    })
                } else if (file.isFolder) {
                    // 폴더는 메타데이터(name)만 업데이트
                    await fetchWithAuth(`${BASE}/files/${file.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ name: file.name })
                    })
                }
            }

            file.content = freshContent
            file.syncStatus = syncStatus.synced
            file.localModified = Date.now()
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
            file.syncStatus = syncStatus.synced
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
    async function enqueueImportedFiles(novelId, importedFilesArray, targetChapterId = null) {
        if (!novelId || !importedFilesArray || importedFilesArray.length === 0) return

        const localStore = useLocalStore()

        // 1. 현재 로컬/온라인에 있는 파일 목록 이름만 추출 (충돌 방지용)
        const existingNames = files.value.map(f => f.name)

        const filesToEnqueue = []

        for (const impFile of importedFilesArray) {
            let finalName = impFile.name

            // 🚨 [충돌 방지] 2. 이름 충돌 체킹: 동일한 파일명 존재 시 (1), (2) 형태로 안전 변환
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
            const uuid = generateLocalId()

            const newFile = {
                id: uuid,
                novelId: novelId,
                name: finalName,
                content: impFile.content,
                chapterId: targetChapterId || null,
                localModified: Date.now(),
                syncStatus: syncStatus.local_unsynced // 큐의 트리거 키워드
            }

            // IndexedDB에 암호화하여 즉각 저장됨
            await localStore.saveFileLocal(newFile)
            files.value.push(newFile)
            filesToEnqueue.push(newFile.id)
        }

        // 파일 정렬 렌더링 갱신
        files.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

        // 🔒 [수동 모드] 가져온 파일들 큐에 등록
        const sq = useSyncQueueStore()
        for (const fId of filesToEnqueue) {
            sq.enqueue(fId)
        }

        return filesToEnqueue
    }

    return {
        syncStatus,
        novels, files, rootFolderId, currentNovel,
        isLoading, isLoadingFiles, error,
        listNovels, listNovelsLocal, listNovelsRemote, selectNovel, listFiles,
        getFileContent, createNovel, createFile,
        updateFile, pushFile, pushNovel, pullFile, deleteFile, deleteFileDirect, deleteNovel, renameNovel, renameFile, moveFile,
        getOrCreateLogFile, readLogFile, updateLogFile, resetStore,
        enqueueImportedFiles,
        _dumpLocalFileTree  // 진단용 export
    }
})
