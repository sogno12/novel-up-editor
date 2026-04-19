import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useNovelsStore, syncStatus } from './novels'
import { useLocalStore } from './local'

// 구글 드라이브 업로드용 큐 (Concurrency Control & ID Swapping)
// 🔒 [수동 모드] 큐는 사용자가 명시적으로 Push 버튼을 눌러야만 실행됩니다.
// hydrateQueue()는 대기 목록만 채우고, processQueue()는 수동 호출 시에만 동작합니다.
export const useSyncQueueStore = defineStore('syncQueue', () => {
    const isSyncing = ref(false)
    const queue = ref([]) // 로컬 DB의 local_unsynced 파일들의 ID 목록
    const concurrencyLimit = 3
    let activeUploads = 0
    const novelsStore = useNovelsStore()

    // 로컬 DB에서 대기 중인 파일들을 스캔하여 큐에 올림 (주로 앱 시작 시 호출)
    async function hydrateQueue() {
        console.log('[SyncQueue] Hydrating queue...')
        const localStore = useLocalStore()
        const allFiles = await localStore.getAllFilesLocal() || []
        const allNovels = await localStore.getNovelsLocal() || []

        const pendingFiles = allFiles.filter(f =>
            [syncStatus.local_unsynced, syncStatus.pending_delete, syncStatus.pending_move].includes(f.syncStatus)
        )
        const pendingNovels = allNovels.filter(n =>
            [syncStatus.local_unsynced, syncStatus.pending_delete].includes(n.syncStatus)
        )

        // 소설(novel) 객체들을 맨 앞에 두고, 그 다음 폴더, 그다음 파일 순서로 정렬
        pendingFiles.sort((a, b) => {
            const aIsFolder = a.isFolder ? 0 : 1
            const bIsFolder = b.isFolder ? 0 : 1
            return aIsFolder - bIsFolder
        })

        queue.value = [
            ...pendingNovels.map(n => n.id),
            ...pendingFiles.map(f => f.id)
        ]

        console.log(`[SyncQueue] Hydrated ${queue.value.length} pending (novels -> folders -> files).`)
        // 🔒 [수동 모드] 큐만 채우고 자동 실행하지 않음. 사용자가 Push 버튼을 눌러야 processQueue() 실행됨.
    }

    // 신규 수입된 파일들을 큐에 넣음 (자동 실행 없음)
    function enqueue(fileId) {
        console.log(`[SyncQueue] Enqueueing ${fileId}`)
        if (!queue.value.includes(fileId)) {
            queue.value.push(fileId)
        }
    }

    async function processQueue() {
        console.log(`[SyncQueue] Processing queue... (${queue.value.length} files)`)
        if (queue.value.length === 0 || activeUploads >= concurrencyLimit) return

        if (!navigator.onLine) {
            console.warn('[SyncQueue] 인터넷에 연결되어 있지 않습니다. 오프라인 상태.')
            const { useUiStore } = await import('./uiStore')
            useUiStore().showAlert('현재 오프라인 상태입니다.<br>인터넷 연결을 확인한 후 다시 시도해주세요.', '네트워크 오류')
            isSyncing.value = false
            return
        }

        const { useUiStore } = await import('./uiStore')
        const ui = useUiStore()
        ui.showLoading('클라우드 동기화 중...')
        isSyncing.value = true

        // Concurrency 한도까지 채워서 비동기 병렬 실행
        while (queue.value.length > 0 && activeUploads < concurrencyLimit) {
            const fileId = queue.value.shift()
            activeUploads++

            // 개별 파일 업로드를 백그라운드(Fire and Forget)로 던짐
            handleUpload(fileId, novelsStore).then((shouldContinue) => {
                activeUploads--

                // 🚨 치명적인 에러(401 만료 등) 발생 시 뒤이어 오는 큐 실행을 즉각 정지합니다.
                if (shouldContinue === false) {
                    // 강제 정지 시 잔여 다운로드들이 모두 끝나는 시점에 동기화 상태도 깨끗이 꺼줌
                    if (activeUploads === 0) {
                        isSyncing.value = false
                        ui.hideDialog()
                    }
                    return
                }

                // 🚨 [최적화] 큐가 완전히 비었을 때만 종료. 불필요한 processQueue 방지
                if (queue.value.length === 0 && activeUploads === 0) {
                    isSyncing.value = false
                    ui.hideDialog()
                    console.log("[SyncQueue] All background uploads completed.")
                } else if (queue.value.length > 0) {
                    // 아직 큐에 남은게 있을 때만 재귀 호출
                    processQueue()
                }
            })
        }
    }

    // 개별 파일 처리 로직 (Decryption & ID Swapping)
    async function handleUpload(fileId, novelsStore) {
        console.log(`[SyncQueue] Handling upload for ${fileId}`)

        let file = null;
        let isNovel = false;

        try {
            const localStore = useLocalStore()
            file = await localStore.getFileLocal(fileId)

            if (!file) {
                const novels = await localStore.getNovelsLocal() || []
                file = novels.find(n => n.id === fileId)
                if (file) isNovel = true
            }

            if (!file) return true // 삭제되었거나 없는 경우 다음 큐 진행용으로 true 리턴

            if (isNovel) {
                console.log(`[SyncQueue] Processing Novel: ${file.name} (status=${file.syncStatus})`)
                await novelsStore.pushNovel(file)
                return true
            }

            // 폴더는 내용 업로드 대상 아니지만, 신규 생성(local_unsynced)이나 이동/삭제는 처리해야 함
            if (file.isFolder && ![syncStatus.pending_move, syncStatus.pending_delete, syncStatus.local_unsynced].includes(file.syncStatus)) return true

            console.log(`[SyncQueue] Processing File/Folder: ${file.name} (status=${file.syncStatus})`)

            // 파일 상태에 따른 라우팅
            if (file.syncStatus === syncStatus.pending_delete) {
                // 클라우드 파일 지연 삭제 실행
                await novelsStore.deleteFileDirect(file.id)
                console.log(`[SyncQueue] pending_delete 완료: ${file.name}`)
            } else if (file.syncStatus === syncStatus.pending_move) {
                // 대상 폴더가 아직 로컬(업로드 안됨)이면 폴더를 먼저 처리하고 현재 파일은 뒤로
                if (file.chapterId && file.chapterId.startsWith('local_')) {
                    const targetFolderId = file.chapterId
                    console.warn(`[SyncQueue] pending_move: 대상 폴더(${targetFolderId})가 아직 로컬. 폴더 먼저 처리.`)
                    // 폴더를 큐 맨 앞으로, 현재 파일은 큐의 뒤로
                    if (!queue.value.includes(targetFolderId)) queue.value.unshift(targetFolderId)
                    if (!queue.value.includes(file.id)) queue.value.push(file.id)
                    return true
                }
                // 클라우드 파일 지연 이동 실행 (pushFile 내 pending_move 분기가 처리)
                await novelsStore.pushFile(file, true)
                console.log(`[SyncQueue] pending_move 완료: ${file.name}`)
            } else if (file.syncStatus === 'remote_newer_moved' || file.syncStatus === 'conflict') {
                // 🛡️ [핵심 방어선] 충돌 관련 상태는 큐에서 자동 처리하면 안 됨. 스킵!
                console.warn(`[SyncQueue] ${file.syncStatus} 상태는 자동 처리 불가. 수동 해결 대기: ${file.name}`)
                return true // 다음 큐 진행을 위해 true 리턴
            } else {
                // 일반 업로드 (local_unsynced)
                await novelsStore.pushFile(file, true) // skipLogUpload = true 로 최적화
            }

            return true // 정상 처리 완료

        } catch (e) {
            console.error(`[SyncQueue] Failed to process ${fileId}:`, e)

            const errorMessage = e.message ? e.message.toLowerCase() : '';

            // 🚨 1. 401 Token Expired 감지
            if (errorMessage.includes('401') || errorMessage.includes('token_expired') || errorMessage.includes('동기화 로그인')) {
                console.warn('[SyncQueue] 401 Unauthorized 감지. 갱신 UI 호출을 위해 auth.isExpired = true 설정')
                if (!queue.value.includes(fileId)) queue.value.unshift(fileId)
                isSyncing.value = false
                return false // 루프 즉시 정지
            }

            // 🟢 2. 404 Not Found 감지 (클라우드에 파일이 없는 경우)
            if (errorMessage.includes('404') || e.status === 404 || errorMessage.includes('not found')) {
                console.warn(`[SyncQueue] 404 감지됨: ${file.name} (${file.syncStatus})`);

                try {
                    // 삭제 대기 중이었는데 404가 떴다면? -> 이미 지워진 것이므로 성공으로 간주
                    if (file.syncStatus === syncStatus.pending_delete) {
                        console.log(`[SyncQueue] 이미 클라우드에서 삭제된 파일입니다. 성공 처리합니다.`);
                        // 로컬 DB 및 스토어에서 파일 제거 로직 호출 (이미 deleteFileDirect 내부에서 실패했으므로 여기서 마무리)
                        // 예: await localStore.deleteFileLocal(file.id);
                        return true;
                    }

                    // 일반 업로드(수정)나 이동 중이었는데 404가 떴다면? -> 새로 생성(Create)으로 전환
                    console.log(`[SyncQueue] 클라우드에 파일이 없습니다. 새로 생성을 시도합니다.`);

                    // 상태를 강제로 로컬 미동기화로 변경하여 신규 생성 취급
                    file.syncStatus = syncStatus.local_unsynced;

                    // 💡 novelsStore.pushFile에 강제 생성 플래그(forceCreate: true)를 전달하도록 호출
                    await novelsStore.pushFile(file, true, { forceCreate: true });
                    return true; // 새로 생성 성공 시 큐 다음으로 진행

                } catch (retryError) {
                    console.error(`[SyncQueue] 404 폴백(Create) 시도 중 실패:`, retryError);
                    // 실패 시 아래 공통 실패 로직으로 넘어가도록 둠
                }
            }

            // 🔒 3. 기타 에러: 실패한 파일을 큐의 맨 뒤에 남겨둠 (수동 모드이므로 무한 루프 방지)
            if (!queue.value.includes(fileId)) queue.value.push(fileId)

            return true // 다른 파일 개별 업로드는 계속 진행되어야 함
        }
    }

    return {
        syncStatus,
        isSyncing,
        queue,
        hydrateQueue,
        enqueue,
        processQueue
    }
})
