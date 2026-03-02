import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useDriveStore } from './drive'
import { useLocalStore } from './local'

// 백그라운드 구글 드라이브 업로드용 큐 (Concurrency Control & ID Swapping)
export const useSyncQueueStore = defineStore('syncQueue', () => {
    const isSyncing = ref(false)
    const queue = ref([]) // 로컬 DB의 pending_upload 파일들의 ID 목록
    const concurrencyLimit = 3
    let activeUploads = 0

    // 로컬 DB에서 대기 중인 파일들을 스캔하여 큐에 올림 (주로 앱 시작 시 호출)
    async function hydrateQueue() {
        const localStore = useLocalStore()
        const allFiles = await localStore.getAllFilesLocal()
        queue.value = allFiles
            .filter(f => f.syncStatus === 'pending_upload' || f.syncStatus === 'local_unsynced')
            .map(f => f.id)

        console.log(`[SyncQueue] Hydrated ${queue.value.length} pending files.`)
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

        isSyncing.value = true
        const driveStore = useDriveStore()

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
                    }
                    return
                }

                // 🚨 [최적화] 큐가 완전히 비었을 때만 종료. 불필요한 processQueue 방지
                if (queue.value.length === 0 && activeUploads === 0) {
                    isSyncing.value = false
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
            // 🚨 [보안/예외 처리] 1. getFileLocal은 내부적으로 ephemeralPin을 사용해 완벽히 AES-256 복호화된 원문만 반환합니다.
            const localStore = useLocalStore()
            const file = await localStore.getFileLocal(fileId)

            if (!file) return true // 삭제되었거나 없는 경우 다음 큐 진행용으로 true 리턴

            console.log(`[SyncQueue] Uploading: ${file.name}`)

            // pushFile 내부 로직을 통해 구글 API 호출:
            // - file.content 에 담긴 복호화된 텍스트가 전송됨.
            // - 신규 파일이면 POST, 아니면 PATCH.
            // - driveStore 내에서 구글 응답(진짜 ID)을 받아오면 file.id 교체 (ID Swapping) 수행
            // 이 작업을 위해 driveStore의 pushFile 함수는 로컬 ID 스와핑 처리를 지원해야 함 (drive.js 에서 수정 구역).
            await driveStore.pushFile(file, true) // skipLogUpload = true 로 최적화

            return true // 정상 처리 완료

        } catch (e) {
            console.error(`[SyncQueue] Failed to upload ${fileId}:`, e)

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
        isSyncing,
        queue,
        hydrateQueue,
        enqueue,
        processQueue
    }
})
