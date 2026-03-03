<template>
  <div class="modal-backdrop">
    <div class="modal-content token-modal">
      <div class="modal-header">
        <h2 class="modal-title">⚠ 세션 만료</h2>
      </div>

      <div class="modal-body">
        <p class="token-msg">
          구글 인증 토큰이 만료되었거나 권한을 잃었습니다.<br />
          <strong>동기화를 계속하려면 재로그인이 필요합니다.</strong><br />
          (안심하세요, 지금까지 데스크탑에 작성하신 원고 내용은 안전하게 보존되어 있습니다!)
        </p>
      </div>

      <div class="modal-footer stack-footer">
        <button class="btn btn-outline" @click="handleKeepOffline">나중에 하기 (오프라인 모드 유지)</button>
        <button class="btn btn-primary" @click="handleRelogin">다시 로그인</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '../stores/auth'
import { useSyncQueueStore } from '../stores/syncQueue'

const auth = useAuthStore()

function handleKeepOffline() {
  console.log('handleKeepOffline')
  // 🛠️ [FIX Bug 1] 오프라인 전환 시 백그라운드 큐도 완전 정지하여 401 무한 루프 방지
  const syncQueue = useSyncQueueStore()
  syncQueue.queue = []
  syncQueue.isSyncing = false
  // 모달을 닫고 오프라인 모드로 진입하기 위해 isExpired 플래그를 닫음
  auth.isExpired = false
}

async function handleRelogin() {
  console.log('handleRelogin')
  auth.expireSession() // 일단 현재 토큰 내리고
  await auth.login()   // 다시 로그인 플로우 시작
}
</script>

<style scoped>
.modal-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  z-index: 10000;
}

.modal-content {
  background: var(--bg-surface, #ffffff);
  border-radius: 8px;
  width: 340px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  border: 1px solid var(--border, #e0e0e0);
  overflow: hidden;
}

.modal-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-soft, #f0f0f0);
}

.modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--danger, #f44336);
  display: flex;
  align-items: center;
  gap: 8px;
}

.modal-body {
  padding: 20px;
}

.token-msg {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-primary, #333);
  text-align: center;
  word-break: keep-all;
}

.modal-footer.stack-footer {
  padding: 12px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  justify-content: center;
  border-top: 1px solid var(--border-soft, #f0f0f0);
  background: var(--bg-hover, #fafafa);
}

.btn {
  padding: 10px 24px;
  font-size: 14px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-weight: 600;
  width: 100%;
}

.btn-primary {
  background: var(--accent, #4a90e2);
  color: white;
  border: 1px solid var(--accent, #4a90e2);
}

.btn-primary:hover {
  filter: brightness(0.9);
}

.btn-outline {
  background: transparent;
  color: var(--text-secondary, #666);
  border: 1px solid var(--border, #ccc);
}

.btn-outline:hover {
  background: var(--border-soft, #f0f0f0);
  color: var(--text-primary, #333);
}
</style>
