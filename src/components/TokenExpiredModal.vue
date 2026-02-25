<template>
  <div class="modal-backdrop">
    <div class="modal-content token-modal">
      <div class="modal-header">
        <h2 class="modal-title">⚠ 세션 만료</h2>
      </div>
      
      <div class="modal-body">
        <p class="token-msg">
          구글 인증 토큰이 만료되었거나 권한을 잃었습니다.<br/>
          안전을 위해 로그아웃 처리됩니다. 다시 로그인해 주세요.
        </p>
      </div>

      <div class="modal-footer">
        <button class="btn btn-primary" @click="handleConfirm">확인</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()

function handleConfirm() {
  auth.logout()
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
  z-index: 9999;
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

.modal-footer {
  padding: 12px 20px;
  display: flex;
  justify-content: center;
  border-top: 1px solid var(--border-soft, #f0f0f0);
  background: var(--bg-hover, #fafafa);
}

.btn {
  padding: 8px 32px;
  font-size: 14px;
  border-radius: 20px;
  border: none;
  cursor: pointer;
  font-weight: 500;
}

.btn-primary {
  background: var(--accent, #4a90e2);
  color: white;
}
.btn-primary:hover {
  filter: brightness(0.9);
}
</style>
