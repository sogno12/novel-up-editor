<template>
  <!-- 로그인 화면 -->
  <LoginScreen v-if="!auth.isLoggedIn" />

  <!-- 메인 앱 -->
  <div v-else class="app-layout">
    <!-- 사이드바 -->
    <Sidebar @open-settings="showSettings = true" />

    <!-- 에디터 + 상태바 -->
    <div class="main-area">
      <Editor />
      <StatusBar
        :charCount="charCount"
        :charCountNoSpace="charCountNoSpace"
      />
    </div>
  </div>

  <!-- 설정 모달 -->
  <SettingsModal v-if="showSettings" @close="showSettings = false" />
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from './stores/auth'
import { useDriveStore } from './stores/drive'
import { useEditorStore } from './stores/editor'
import { useSettingsStore } from './stores/settings'
import { usePaneStore } from './stores/pane'
import LoginScreen from './components/LoginScreen.vue'
import Sidebar from './components/Sidebar.vue'
import Editor from './components/Editor.vue'
import StatusBar from './components/StatusBar.vue'
import SettingsModal from './components/SettingsModal.vue'

const auth = useAuthStore()
const drive = useDriveStore()
const editor = useEditorStore()
const settings = useSettingsStore()
const pane = usePaneStore()
const showSettings = ref(false)

// 앱 시작 시 저장된 설정 복원
onMounted(() => settings.applyAll())

// 글자 수 계산 (활성 패널 기준)
const activeContent = computed(() => {
  if (pane.splitEnabled && pane.activePane === 'right') return pane.rightPane.content || ''
  return pane.leftPane.content || ''
})
const charCount = computed(() => activeContent.value.replace(/<[^>]*>/g, '').length)
const charCountNoSpace = computed(() => activeContent.value.replace(/<[^>]*>/g, '').replace(/\s/g, '').length)

// 로그인 후 Drive 파일 목록 자동 로드
import { watch } from 'vue'
watch(() => !auth.isLoading && auth.isLoggedIn, async (loggedIn) => {
  if (loggedIn) {
    await auth.fetchProfile()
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
