<template>
  <!-- 로딩 화면 -->
  <div v-if="!isReady"
    style="display: flex; align-items: center; justify-content: center; height: 100dvh; background: var(--bg-base); color: var(--text-main);">
    <p>로컬 저장소를 불러오는 중...</p>
  </div>

  <!-- 로그인을 강제하던 화면을 선택적 진입으로 변경할 예정이지만, 지금은 숨김 -->
  <LoginScreen v-else-if="showLoginScreen" />

  <!-- 메인 앱 (재방문 & DB 데이터 있을 때, 혹은 오프라인 빈 상태일 때) -->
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
import { ref, computed, onMounted, watch } from 'vue'
import { useAuthStore } from './stores/auth'
import { useDriveStore } from './stores/drive'
import { useEditorStore } from './stores/editor'
import { useSettingsStore } from './stores/settings'
import { usePaneStore } from './stores/pane'
import { useLogStore } from './stores/logStore'
import { useLocalStore } from './stores/local'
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
const localStore = useLocalStore()

const showSettings = ref(false)
const showLogDashboard = ref(false)

const showLoginScreen = ref(false)
const isReady = ref(false)

// 사이드바 이벤트, 설정 초기화 및 오프라인-퍼스트 부팅 로직
onMounted(async () => {
  settings.applyAll()
  await auth.initAuth()

  try {
    const keys = await localStore.filesDB.keys()

    // 로컬 데이터를 불러옵니다.
    await drive.listNovelsLocal()

    // 로컬에 데이터가 없고, 구글 로그인도 안되어있으면 알림 모달 출력 (로그인 강제 안함)
    if (keys.length === 0 && !auth.isLoggedIn) {
      useAlertStore().showAlert('구글 드라이브와 연동되지 않은 오프라인 모드입니다.\n\n기존 작업물을 불러오려면 왼쪽 상단의 [☁️ 드라이브로부터 받기] 버튼을 눌러 연동해주세요.', '오프라인 전용 모드')
    }
  } catch (e) {
    console.error(e)
  }

  isReady.value = true
})

// 로그인이 완료되면 (선택적 가입 포함) 에디터 화면으로 전환
watch(() => auth.isLoggedIn, (loggedIn) => {
  if (loggedIn) {
    showLoginScreen.value = false
  }
})

// 로그인 완료 시 백그라운드 데이터 처리 및 메타데이터 동기화 준비
watch(() => !auth.isLoading && auth.isLoggedIn, async (loggedIn) => {
  if (loggedIn) {
    await auth.fetchProfile()

    // 로컬 로그 불러오기 및 구글 드라이브 동기화 백그라운드 실행
    logStore.initLogs().then(() => {
      logStore.syncWithDrive()
    })

    // (향후 drive.js 개편 시 메타데이터 조회 용도로 교체)
    await drive.listNovelsRemote()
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
