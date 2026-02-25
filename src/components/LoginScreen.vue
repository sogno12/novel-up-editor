<template>
  <div class="login-screen">
    <div class="login-bg">
      <div class="bg-orb orb1"></div>
      <div class="bg-orb orb2"></div>
    </div>
    <div class="login-card">
      <img src="../assets/Gemini_Generated_Image_3.png" alt="Logo" class="login-logo">
      <h1 class="login-title">Novel UP Editor</h1>
      <p class="login-subtitle">Google Drive와 연결하여<br />어디서든 소설을 쓰세요</p>
      <button class="btn btn-primary login-btn" @click="handleLogin" :disabled="auth.isLoading">
        <span v-if="auth.isLoading" class="spin">⟳</span>
        <span v-else>
          <svg width="18" height="18" viewBox="0 0 24 24" style="vertical-align:middle;margin-right:6px">
            <path fill="#fff"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#fff"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#fff"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
            <path fill="#fff"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Google로 로그인
        </span>
      </button>
      <p class="login-note">
        ⚠️ 먼저 <code>.env</code> 파일에 Google Client ID를 설정하세요.<br />
        <a href="https://console.cloud.google.com" target="_blank">Google Cloud Console →</a>
      </p>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '../stores/auth'
import { onMounted } from 'vue';
import { listen } from '@tauri-apps/api/event';

const auth = useAuthStore()

// Tauri 데스크탑 환경인지 체크하는 헬퍼 상수
const isTauri = typeof window !== 'undefined' && window.__TAURI_INTERNALS__ !== undefined;

// 1. 로그인 창 띄우기 (외부 크롬 브라우저 사용)
async function handleLogin() {
  await auth.login()
}

// 2. 토큰 수신 (딥링크 대신 Tauri 내부 이벤트로 받음)
onMounted(async () => {
  // 1. 웹 환경(PWA)일 경우에만 구글 Identity Services(GIS) 로그인 준비
  if (!isTauri) {
    await auth.initGIS();
  }

  // 2. Tauri 데스크탑 환경일 경우, Rust 백엔드로부터 토큰을 수신하기 위한 이벤트 리스너 등록
  else {
    await listen('oauth_token', (event) => {
      console.log('🎉 구글 데스크탑 토큰 수신 성공!:', event.payload);

      // 전달받은 문자열에서 access_token 추출
      const params = new URLSearchParams(event.payload);
      const accessToken = params.get('access_token');

      if (accessToken) {
        // 1. 토큰을 localStorage에 안전하게 저장
        localStorage.setItem('google_access_token', accessToken);
        // 2. auth 스토어에 토큰 저장하여 로딩 해제 및 로그인 상태로 전환 (App.vue에서 자동 감지)
        auth.accessToken = accessToken;
        auth.isLoading = false;
      }
    });
  }
});
</script>

<style scoped>
.login-screen {
  position: relative;
  width: 100%;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-base);
  overflow: hidden;
}

.login-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.bg-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.15;
}

.orb1 {
  width: 400px;
  height: 400px;
  background: var(--accent);
  top: -100px;
  right: -100px;
}

.orb2 {
  width: 300px;
  height: 300px;
  background: #3b82f6;
  bottom: -80px;
  left: -80px;
}

.login-card {
  position: relative;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 48px 40px;
  width: min(440px, 90vw);
  text-align: center;
  box-shadow: var(--shadow);
  animation: slideUp 0.4s ease;
}

.login-logo {
  width: 200px;
  margin-bottom: 16px;
}

.login-title {
  font-size: 28px;
  font-weight: 700;
  font-family: 'Outfit', 'Noto Serif KR', serif;
  background: linear-gradient(135deg, #fff, var(--accent-soft));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  margin-bottom: 12px;
  letter-spacing: -0.5px;
}

.login-subtitle {
  color: var(--text-secondary);
  line-height: 1.7;
  margin-bottom: 32px;
}

.login-btn {
  width: 100%;
  justify-content: center;
  padding: 14px;
  font-size: 15px;
  border-radius: 10px;
}

.login-note {
  margin-top: 20px;
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.8;
}

.login-note code {
  background: var(--bg-base);
  padding: 1px 5px;
  border-radius: 3px;
  color: var(--accent-soft);
}

.login-note a {
  color: var(--accent-soft);
  text-decoration: none;
}

.login-note a:hover {
  text-decoration: underline;
}
</style>
