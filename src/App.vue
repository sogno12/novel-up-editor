<template>
  <!-- 로그인 화면 -->
  <LoginScreen v-if="!auth.isLoggedIn" />

  <!-- 메인 앱 -->
  <div v-else class="app-layout">
    <!-- 사이드바 -->
    <Sidebar @open-settings="showSettings = true" @open-logs="showLogDashboard = true" />

    <!-- 에디터 + 상태바 -->
    <div class="main-area">
      <Editor />
    </div>
  </div>

  <!-- 설정 모달 -->
  <SettingsModal v-if="showSettings" @close="showSettings = false" />

  <!-- 로그 대시보드 모달 -->
  <LogDashboard v-if="showLogDashboard" @close="showLogDashboard = false" />

  <!-- 토큰 만료 모달 -->
  <TokenExpiredModal v-if="auth.isExpired" />

  <!-- 공통 안내 알림 모달 -->
  <AlertModal />
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from './stores/auth'
import { useDriveStore } from './stores/drive'
import { useEditorStore } from './stores/editor'
import { useSettingsStore } from './stores/settings'
import { usePaneStore } from './stores/pane'
import { useLogStore } from './stores/logStore'
import LoginScreen from './components/LoginScreen.vue'
import Sidebar from './components/Sidebar.vue'
import Editor from './components/Editor.vue'
import SettingsModal from './components/SettingsModal.vue'
import LogDashboard from './components/LogDashboard.vue'
import TokenExpiredModal from './components/TokenExpiredModal.vue'
import AlertModal from './components/AlertModal.vue'

const auth = useAuthStore()
const drive = useDriveStore()
const editor = useEditorStore()
const settings = useSettingsStore()
const pane = usePaneStore()
const logStore = useLogStore()
const showSettings = ref(false)
const showLogDashboard = ref(false)

// 사이드바에서 발생한 이벤트 수신용 (provide/inject 대신 윈도우 이벤트 활용해도 되나 emits prop 패스 용이)
onMounted(() => settings.applyAll())

// 로그인 후 Drive 파일 목록 자동 로드
import { watch } from 'vue'
watch(() => !auth.isLoading && auth.isLoggedIn, async (loggedIn) => {
  if (loggedIn) {
    await auth.fetchProfile()

    // 로컬 로그 불러오기 및 구글 드라이브 동기화 백그라운드 실행
    logStore.initLogs().then(() => {
      logStore.syncWithDrive()
    })

    await drive.listNovels()
  }
}, { immediate: true })
</script>

<style scoped>
.app-layout {
  display: flex;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg-base);
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
}
</style>
