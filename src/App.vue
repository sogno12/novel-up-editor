<template>
  <!-- 로딩 화면 (Booting) -->
  <div v-if="auth.viewState === 'booting'"
    style="display: flex; align-items: center; justify-content: center; height: 100dvh; background: var(--bg-base); color: var(--text-main);">
    <p>시스템을 초기화하는 중...</p>
  </div>

  <!-- 프로필 선택 화면 -->
  <ProfileSelectionScreen v-else-if="auth.viewState === 'profiles'" />

  <!-- 구글 로그인(신규 등록) 화면 (사용 안 할 수도 있으나 Fallback으로 남김) -->
  <LoginScreen v-else-if="auth.viewState === 'login'" />

  <!-- 처음 연동 시 PIN 설정 화면 -->
  <PinSetupModal v-else-if="auth.viewState === 'pin_setup'" />

  <!-- 기존 유저 잠금 해제 화면 -->
  <PinUnlockModal v-else-if="auth.viewState === 'pin_verify'" />

  <!-- 메인 에디터 앱 -->
  <div v-else-if="auth.viewState === 'editor'" class="app-layout">
    <!-- 사이드바 -->
    <Sidebar @open-settings="showSettings = true" @open-logs="showLogDashboard = true" />

    <!-- 에디터 + 상태바 -->
    <div class="main-area">
      <Editor />
    </div>
  </div>

  <!-- 설정 및 모달 (어디서든 열릴 수 있도록 분리) -->
  <SettingsModal v-if="showSettings" @close="showSettings = false" />
  <LogDashboard v-if="showLogDashboard" @close="showLogDashboard = false" />

  <!-- 토큰 만료 시 재로그인 유도 팝업 -->
  <TokenExpiredModal v-if="auth.isExpired" />
  <!-- 공통 전역 다이얼로그 (알림, 컨펌, 로딩) -->
  <GlobalDialog />
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { useAuthStore } from './stores/auth'
import { useDriveStore } from './stores/drive'
import { useSettingsStore } from './stores/settings'
import { usePaneStore } from './stores/pane'
import { useLogStore } from './stores/logStore'
import { useLocalStore } from './stores/local'
import { useSyncQueueStore } from './stores/syncQueue'
import { useUiStore } from './stores/uiStore'

import LoginScreen from './components/LoginScreen.vue'
import ProfileSelectionScreen from './components/ProfileSelectionScreen.vue'
import PinSetupModal from './components/PinSetupModal.vue'
import PinUnlockModal from './components/PinUnlockModal.vue'
import Sidebar from './components/Sidebar.vue'
import Editor from './components/Editor.vue'
import SettingsModal from './components/SettingsModal.vue'
import LogDashboard from './components/LogDashboard.vue'
import TokenExpiredModal from './components/TokenExpiredModal.vue'
import GlobalDialog from './components/GlobalDialog.vue'

import { useAutoLock } from './composables/useAutoLock'

const auth = useAuthStore()
const drive = useDriveStore()
const settings = useSettingsStore()
const pane = usePaneStore()
const logStore = useLogStore()
const localStore = useLocalStore()
const syncQueue = useSyncQueueStore()

useAutoLock() // 자동 잠금 리스너 활성화

const showSettings = ref(false)
const showLogDashboard = ref(false)

// 앱 최초 진입 로직
onMounted(async () => {
  settings.applyAll()

  // initAuth는 내부적으로 profilesDB를 확인하고 viewState를 변경함
  await auth.initAuth()
})

// === 에디터 진입 시 데이터 초기화 (PIN 입력 성공 후) ===
watch(() => auth.viewState, async (newState) => {
  if (newState === 'editor') {
    try {
      // 로컬 데이터를 불러옵니다. (mountUserDatabase가 끝난 상태)
      await drive.listNovelsLocal()
      // 로컬에 데이터가 없고 구글 연동이 안된 상태 안내 (오프라인 모드)
      if (drive.novels.length === 0 && !auth.isLoggedIn) {
        useUiStore().showAlert('구글 드라이브와 연동되지 않은 오프라인 모드입니다.\n\n기존 작업물을 불러오려면 왼쪽 상단의 [☁️ 드라이브로부터 받기] 버튼을 눌러 연동해주세요.', '오프라인 전용 모드')
      }

      // 온라인 연결 상태라면 백그라운드 구글 드라이브 데이터 동기화
      if (auth.isLoggedIn && !auth.isExpired) {
        logStore.initLogs().then(() => {
          logStore.syncWithDrive()
        })
        await drive.listNovelsRemote()
      }
    } catch (e) {
      console.error("Editor init failed", e)
    }
  }
})

// === 백그라운드 큐 자동 재개 로직 ===
// 사용자 응답 방치 후 토큰 만료 처리된 뒤, 재로그인 성공 시 멈춰있던 큐를 다시 돌립니다.
watch(() => auth.isExpired, (isNowExpired, wasExpired) => {
  if (wasExpired === true && isNowExpired === false) {
    // 🚨 오프라인 버튼을 눌렀을 때(auth.isLoggedIn이 false일 때) 백그라운드 큐가 돌면서 
    // 다시 401을 만들고 무한 로그인 팝업루프에 빠지는 것을 명시적으로 차단합니다!
    if (auth.viewState === 'editor' && auth.isLoggedIn) {
      console.log('[App] Token refreshed successfully. Resuming sync queue...')
      syncQueue.processQueue()
      // 로그 및 리스트도 리프레시
      logStore.syncWithDrive()
      drive.listNovelsRemote()
    }
  }
})
</script>

<style scoped>
.app-layout {
  display: flex;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg-base);
}

/* PWA (홈 화면 추가) 모드에서는 100dvh가 하단 안전 영역(홈 인디케이터)을 
   제외한 높이로 계산되는 iOS 버그가 있어 100vh로 덮어씁니다. */
@media (display-mode: standalone) {
  .app-layout {
    height: 100vh;
  }
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
}
</style>
