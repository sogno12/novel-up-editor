import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useDriveStore, syncStatus } from './drive'
import { useLocalStore } from './local'


// 백그라운드 구글 드라이브 업로드용 큐 (Concurrency Control & ID Swapping)
export const useSyncQueueStore = defineStore('syncQueue', () => {
    const isSyncing = ref(false)
    const queue = ref([]) // 로컬 DB의 local_unsynced 파일들의 ID 목록
    const concurrencyLimit = 3
    let activeUploads = 0
    const driveStore = useDriveStore()

    // 로컬 DB에서 대기 중인 파일들을 스캔하여 큐에 올림 (주로 앱 시작 시 호출)
    async function hydrateQueue() {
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
        if (queue.value.length > 0) processQueue()
    }

    // 신규 수입된 파일들을 큐에 넣음
    function enqueue(fileId) {
        if (!queue.value.includes(fileId)) {
            queue.value.push(fileId)
            processQueue()
        }
    }

    async function processQueue() {
        if (queue.value.length === 0 || activeUploads >= concurrencyLimit) return

        // 🛠️ [FIX Bug 1] 토큰 만료/오프라인 상태에서 큐가 돌아가는 것을 차단
        const { useAuthStore } = await import('./auth')
        const auth = useAuthStore()
        if (!auth.isLoggedIn || auth.isExpired) {
            console.warn('[SyncQueue] 오프라인/만료 상태. 큐 실행을 건너뜁니다.')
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
            handleUpload(fileId, driveStore).then((shouldContinue) => {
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
    async function handleUpload(fileId, driveStore) {
        try {
            const localStore = useLocalStore()
            let file = await localStore.getFileLocal(fileId)
            let isNovel = false

            if (!file) {
                const novels = await localStore.getNovelsLocal() || []
                file = novels.find(n => n.id === fileId)
                if (file) isNovel = true
            }

            if (!file) return true // 삭제되었거나 없는 경우 다음 큐 진행용으로 true 리턴

            if (isNovel) {
                console.log(`[SyncQueue] Processing Novel: ${file.name} (status=${file.syncStatus})`)
                await driveStore.pushNovel(file)
                return true
            }

            // 폴더는 내용 업로드 대상 아니지만, 신규 생성(local_unsynced)이나 이동/삭제는 처리해야 함
            if (file.isFolder && !['pending_move', 'pending_delete', 'local_unsynced'].includes(file.syncStatus)) return true

            console.log(`[SyncQueue] Processing File/Folder: ${file.name} (status=${file.syncStatus})`)

            // 파일 상태에 따른 라우팅
            if (file.syncStatus === 'pending_delete') {
                // 클라우드 파일 지연 삭제 실행
                await driveStore.deleteFileDirect(file.id)
                console.log(`[SyncQueue] pending_delete 완료: ${file.name}`)
            } else if (file.syncStatus === 'pending_move') {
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
                await driveStore.pushFile(file, true)
                console.log(`[SyncQueue] pending_move 완료: ${file.name}`)
            } else if (file.syncStatus === 'remote_newer_moved' || file.syncStatus === 'conflict') {
                // 🛡️ [핵심 방어선] 충돌 관련 상태는 큐에서 자동 처리하면 안 됨. 스킵!
                console.warn(`[SyncQueue] ${file.syncStatus} 상태는 자동 처리 불가. 수동 해결 대기: ${file.name}`)
                return true // 다음 큐 진행을 위해 true 리턴
            } else {
                // 일반 업로드 (local_unsynced)
                await driveStore.pushFile(file, true) // skipLogUpload = true 로 최적화
            }

            return true // 정상 처리 완료

        } catch (e) {
            console.error(`[SyncQueue] Failed to process ${fileId}:`, e)

            // 🚨 [에러 핸들링] 2. 401 Token Expired 감지 시, 큐 루프 즉시 정지 및 Auth 모달 트리거
            if (e.message && (e.message.includes('401') || e.message.includes('TOKEN_EXPIRED') || e.message.includes('동기화 로그인'))) {
                console.warn('[SyncQueue] 401 Unauthorized 감지. 큐를 정지(Pause)하고 재로그인을 요청합니다.')
                const { useAuthStore } = await import('./auth')
                const auth = useAuthStore()
                auth.isExpired = true // 모달만 띄우기

                // 실패한 파일은 큐의 가장 앞에 다시 배치하여 재승인 직후 우선 처리되게 보장
                if (!queue.value.includes(fileId)) queue.value.unshift(fileId)
                isSyncing.value = false

                return false // 🚨 false를 리턴하여 processQueue의 상위 루프(then 체인)가 즉시 무한루프를 끊도록 강제함
            }

            // 일반 네트웍/429 임시 에러인 경우는 딜레이를 주고 재시도 큐 맨 뒤로
            setTimeout(() => {
                if (!queue.value.includes(fileId)) queue.value.push(fileId)
                processQueue()
            }, 5000)

            return true // 임시 에러이므로 다른 파일 개별 업로드는 계속 진행되어야 함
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
