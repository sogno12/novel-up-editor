<template>
  <!-- 모바일 백드롭 -->
  <div v-if="pane.isMobile && pane.isSidebarOpen" class="sidebar-backdrop" @click="pane.toggleSidebar()"></div>

  <aside class="sidebar" :class="{
    'is-loading': drive.isLoading || drive.isLoadingFiles,
    'is-mobile': pane.isMobile,
    'is-open': pane.isSidebarOpen,
    'is-thin': !pane.isMobile && !pane.isSidebarOpen
  }">
    <!-- ============================================== -->
    <!-- 1. 얇은 사이드바 (Thin Bar / Activity Bar 모드) -->
    <!-- ============================================== -->
    <template v-if="!pane.isMobile && !pane.isSidebarOpen">
      <div class="sidebar-thin-container">
        <!-- 상단 (헤더/토글) -->
        <div class="thin-top">
          <button class="btn-icon thin-action-btn" @click="pane.toggleSidebar()" title="사이드바 열기">☰</button>
        </div>
        <button class="thin-action-btn btn-icon" @click="refreshAll" :disabled="drive.isLoading || drive.isLoadingFiles"
          title="드라이브로부터 받기">
          <span :class="{ spin: drive.isLoading || drive.isLoadingFiles }">☁️</span>
        </button>

        <!-- 중앙 (탭 네비게이션) -->
        <div class="thin-middle">
          <template v-if="drive.currentNovel">
            <button class="thin-tab-btn" :class="{ active: currentSidebarTab === 'chapters' }"
              @click="openWideWithTab('chapters')" title="목차">📖</button>
            <button class="thin-tab-btn" :class="{ active: currentSidebarTab === 'settings' }"
              @click="openWideWithTab('settings')" title="설정집">📚</button>
            <button class="thin-tab-btn" :class="{ active: currentSidebarTab === 'search' }"
              @click="openWideWithTab('search')" title="검색">🔍</button>
          </template>
        </div>

        <!-- 하단 (유저) -->
        <div class="thin-bottom">
          <!-- 얇은 사이드바 전용 동기화 대기 알림 -->
          <template v-if="drive.currentNovel && (localUnsyncedFiles.length > 0 || remoteNewerFiles.length > 0)">
            <button v-if="localUnsyncedFiles.length > 0" class="thin-action-btn" title="모든 로컬 변경사항 업로드"
              @click="confirmSyncAll" style="color: var(--primary); font-size: 11px; flex-direction: column; gap: 2px;">
              <span style="font-size: 14px;">⬆️</span>
              <span style="font-weight: bold;">{{ localUnsyncedFiles.length }}</span>
            </button>
            <button v-if="remoteNewerFiles.length > 0" class="thin-action-btn" title="모든 클라우드 새 내용 다운로드"
              @click="confirmPullAll" style="color: var(--accent); font-size: 11px; flex-direction: column; gap: 2px;">
              <span style="font-size: 14px;">⬇️</span>
              <span style="font-weight: bold;">{{ remoteNewerFiles.length }}</span>
            </button>
            <div style="width: 24px; height: 1px; background: var(--border-soft); margin: 4px 0;"></div>
          </template>

          <template v-if="auth.userProfile">
            <button class="thin-avatar-btn" @click="showUserMenu = !showUserMenu" ref="userMenuRefThin">
              <img :src="auth.userProfile.picture" :alt="auth.userProfile.name" class="thin-avatar" />
              <div v-if="syncQueue.isSyncing || getSyncStatusCount() > 0" class="thin-sync-indicator"
                title="동기화 진행 중 / 대기 중"></div>
            </button>
            <div class="user-menu-popup user-menu-popup-thin" v-if="showUserMenu">
              <button class="user-menu-item" @click="emit('open-logs'); showUserMenu = false"><span>📊</span>
                통계/이력</button>
              <button class="user-menu-item" @click="emit('open-settings'); showUserMenu = false"><span>⚙</span>
                설정</button>
              <div class="user-menu-divider"></div>
              <button class="user-menu-item" @click="auth.switchProfile(); showUserMenu = false"><span>🔄</span> 잠금 및 계정
                전환</button>
              <button class="user-menu-item danger" @click="handleLogout"><span>⏻</span> 로그아웃</button>
            </div>
          </template>
          <template v-else>
            <button class="thin-action-btn offline-thin" @click="auth.login()" title="오프라인 모드 (클릭하여 로그인)">🚫</button>
          </template>
        </div>
      </div>
    </template>

    <!-- ============================================== -->
    <!-- 2. 넓은 사이드바 (기본 모드)                      -->
    <!-- ============================================== -->
    <template v-else>
      <div class="sidebar-wide-container">
        <!-- Header -->
        <div class="sidebar-header">
          <div class="sidebar-title">
            <span class="sidebar-icon">📚</span>
            <span class="sidebar-name">Novel Up</span>
          </div>
          <div v-if="pane.isMobile || pane.isSidebarOpen" style="display:flex;gap:2px;align-items:center;">
            <button class="btn-icon" @click="refreshAll" :disabled="drive.isLoading || drive.isLoadingFiles"
              title="드라이브로부터 받기">
              <span :class="{ spin: drive.isLoading || drive.isLoadingFiles }">☁️</span>
            </button>
            <button class="btn-icon" @click="pane.toggleSidebar()" title="사이드바 닫기"
              style="font-size: 14px; margin-left: 4px;">
              {{ pane.isMobile ? '✕' : '❮' }}
            </button>
          </div>
        </div>

        <!-- 에러 배너 -->
        <div class="error-banner" v-if="drive.error">
          ⚠ {{ drive.error }}
          <button class="btn-icon" style="font-size:11px;padding:3px" @click="drive.error = null">✕</button>
        </div>

        <!-- 🔄 동기화 배너 -->
        <div class="sync-banner"
          v-if="drive.currentNovel && (localUnsyncedFiles.length > 0 || remoteNewerFiles.length > 0)">
          <button v-if="localUnsyncedFiles.length > 0" class="btn btn-primary sync-all-btn" @click="confirmSyncAll"
            title="모든 로컬 변경사항을 구글 드라이브에 업로드합니다">
            ☁️⬆️ {{ localUnsyncedFiles.length }}개 업로드 대기
          </button>
          <button v-if="remoteNewerFiles.length > 0" class="btn btn-primary sync-all-btn" @click="confirmPullAll"
            title="모든 구글 드라이브의 새 내용을 다운로드합니다" style="background-color: var(--accent-glow); border-color: transparent;">
            ☁️⬇️ {{ remoteNewerFiles.length }}개 다운로드 대기
          </button>
        </div>

        <!-- 소설 선택 -->
        <NovelSelector @new-novel="openNewNovelModal" @delete-novel="confirmDeleteNovel" ref="novelSelectorRef" />

        <!-- 🌟 탭 네비게이션 -->
        <div class="sidebar-tabs" v-if="drive.currentNovel">
          <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'chapters' }"
            @click="currentSidebarTab = 'chapters'">📖 목차</button>
          <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'settings' }"
            @click="currentSidebarTab = 'settings'">📚 설정집</button>
          <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'search' }"
            @click="currentSidebarTab = 'search'">🔍 검색</button>
        </div>

        <!-- TAB: 목차 -->
        <ChapterTab v-if="drive.currentNovel && currentSidebarTab === 'chapters'" :is-deleting-id="isDeletingId"
          :current-idx="currentIdx" :active-file="activeFile" @delete-file="confirmDelete"
          @sync-action="handleSyncAction" @prev="prevEpisode" @next="nextEpisode" />

        <!-- TAB: 설정집 -->
        <SettingsTab v-else-if="drive.currentNovel && currentSidebarTab === 'settings'" :is-deleting-id="isDeletingId"
          :active-file="activeFile" @delete-file="confirmDelete" @sync-action="handleSyncAction" />

        <!-- TAB: 검색 -->
        <template v-else-if="drive.currentNovel && currentSidebarTab === 'search'">
          <SearchPanel />
        </template>


        <!-- 하단 유저 바 (온라인 / 오프라인 상태 분리) -->
        <div class="sidebar-footer">
          <template v-if="auth.userProfile">
            <!-- 유저 메뉴 팝업 -->
            <div class="user-menu-popup" v-if="showUserMenu">
              <button class="user-menu-item" @click="emit('open-logs'); showUserMenu = false">
                <span>📊</span> 통계/이력
              </button>
              <button class="user-menu-item" @click="emit('open-settings'); showUserMenu = false">
                <span>⚙</span> 설정
              </button>
              <div class="user-menu-divider"></div>
              <button class="user-menu-item" @click="auth.switchProfile(); showUserMenu = false">
                <span>🔄</span> 잠금 및 계정 전환
              </button>
              <button class="user-menu-item danger" @click="handleLogout">
                <span>⏻</span> 로그아웃
              </button>
            </div>
            <div class="user-bottom" @click="showUserMenu = !showUserMenu" ref="userMenuRef">
              <img :src="auth.userProfile.picture" :alt="auth.userProfile.name" class="user-avatar" />
              <div class="user-info">
                <span class="user-name-bottom">{{ auth.userProfile.name }}</span>
                <span class="user-email">{{ auth.userProfile.email }}</span>
              </div>
              <span class="user-chevron">⋯</span>
            </div>
          </template>
          <template v-else>
            <!-- 오프라인 모드 상태바 -->
            <div class="user-bottom offline-bottom" @click="auth.login()">
              <div class="offline-icon">🚫</div>
              <div class="user-info">
                <span class="user-name-bottom" style="color:var(--text-muted)">오프라인 모드</span>
                <span class="user-email" style="color:var(--accent-soft)">동기화 켜기 (재연동)</span>
              </div>
            </div>
          </template>
        </div>
      </div>
    </template>
  </aside>

  <!-- 새 소설 모달 -->
  <div class="modal-backdrop" v-if="showNewNovelModal" @click.self="closeNewNovelModal">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">새 소설 만들기</span>
        <button class="btn-icon" @click="closeNewNovelModal">✕</button>
      </div>
      <input v-model="newNovelName" class="input" placeholder="소설 제목 (필수 입력)" @keyup.enter="handleCreateNovel" />

      <div style="margin-top: 12px; display: flex; gap: 8px;">
        <button class="btn btn-secondary" @click="selectFilesForNewNovel(false)" :disabled="drive.isLoading"
          style="flex: 1; font-size: 13px; padding: 6px;">
          📄 파일 가져오기
        </button>
        <button class="btn btn-secondary" @click="selectFilesForNewNovel(true)" :disabled="drive.isLoading"
          style="flex: 1; font-size: 13px; padding: 6px;">
          📁 폴더 가져오기
        </button>
      </div>

      <div v-if="pendingImportFiles.length > 0"
        style="margin-top: 12px; padding: 10px; background: var(--bg-secondary); border-radius: 6px; border: 1px solid var(--border);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 12px; font-weight: bold; color: var(--text-primary);">가져올 파일 ({{
            pendingImportFiles.length }}개)</span>
          <button class="btn-icon" @click="pendingImportFiles = []" style="font-size: 12px; padding: 2px;"
            title="선택 취소">✕</button>
        </div>
        <ul
          style="list-style: none; padding: 0; margin: 0; font-size: 12px; color: var(--text-secondary); max-height: 80px; overflow-y: auto;">
          <li v-for="(f, i) in pendingImportFiles.slice(0, 5)" :key="i"
            style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">📄 {{ f.name }}</li>
        </ul>
        <div v-if="pendingImportFiles.length > 5"
          style="font-size: 11px; color: var(--text-muted); margin-top: 4px; text-align: right;">
          ...외 {{ pendingImportFiles.length - 5 }}개
        </div>
      </div>

      <div class="modal-footer" style="margin-top: 20px;">
        <button class="btn btn-ghost" @click="closeNewNovelModal" :disabled="drive.isLoading">취소</button>
        <button class="btn btn-primary" @click="handleCreateNovel" :disabled="!newNovelName.trim() || drive.isLoading">
          <span v-if="drive.isLoading">생성 중...</span>
          <span v-else>만들기</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 폴더 가져오기 모달 -->
  <div class="modal-backdrop" v-if="showImportFolderModal" @click.self="showImportFolderModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">폴더 가져오기</span>
        <button class="btn-icon" @click="showImportFolderModal = false">✕</button>
      </div>

      <div style="margin-bottom: 20px; display: flex; flex-direction: column; gap: 12px;">
        <label class="radio-label">
          <input type="radio" v-model="importFolderMode" value="new" />
          <span>새 소설로 만들기</span>
        </label>
        <div v-if="importFolderMode === 'new'" style="padding-left: 24px;">
          <input v-model="importFolderNewNovelName" class="input" placeholder="새 소설 이름 입력 (미입력시 폴더명 자동사용)"
            @keyup.enter="proceedFolderImport" />
        </div>
        <label class="radio-label">
          <input type="radio" v-model="importFolderMode" value="current" :disabled="!drive.currentNovel" />
          <span>현재 소설({{ drive.currentNovel?.name || '없음' }})에 추가하기</span>
        </label>

        <div v-if="importFolderMode !== 'new'"
          style="margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--border);">
          <div style="margin-bottom: 8px; font-weight: bold; font-size: 13px;">가져오기 방식:</div>
          <label class="radio-label">
            <input type="radio" v-model="importFolderStructure" value="folder" />
            <span>폴더 생성해서 가져오기 (소설 내에 새 폴더 생성됨)</span>
          </label>
          <label class="radio-label" style="margin-top: 4px;">
            <input type="radio" v-model="importFolderStructure" value="flat" />
            <span>파일만 가져오기 (루트에 파일만 추가됨)</span>
          </label>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showImportFolderModal = false" :disabled="drive.isLoading">취소</button>
        <button class="btn btn-primary" @click="proceedFolderImport"
          :disabled="isImportFolderDisabled || drive.isLoading">
          <span v-if="drive.isLoading">처리 중...</span>
          <span v-else>폴더 선택</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 동기화 액션 모달 (Push/Pull/Conflict) -->
  <div class="modal-backdrop" v-if="syncTarget" @click.self="syncTarget = null">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">{{ syncModalTitle }}</span>
        <button class="btn-icon" @click="syncTarget = null">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7" v-html="syncModalText"></p>

      <!-- 동기화 액션 버튼 영역 -->
      <div class="modal-footer stack-footer" v-if="syncTarget.syncStatus === 'remote_newer_moved'">
        <button class="btn btn-primary" @click="doSyncAction('pull-and-move')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span><span v-else>☁️ 내용 받기 + 내 이동 유지</span>
        </button>
        <button class="btn btn-danger" @click="doSyncAction('pull-revert-move')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span><span v-else>☁️ 내용 받기 + 이동 취소 (원래 위치로)</span>
        </button>
        <button class="btn btn-ghost" @click="syncTarget = null" :disabled="isSyncing">취소</button>
      </div>
      <!-- 충돌 해결용 추가 액션 버튼들 -->
      <div class="modal-footer stack-footer" v-else-if="syncTarget.syncStatus === 'conflict'">
        <button class="btn btn-primary" @click="doSyncAction('push-force')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span><span v-else>내 로컬 채택 (내용 보존)</span>
        </button>
        <button class="btn btn-danger" @click="doSyncAction('pull-force')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span><span v-else>구글 문서로 덮어쓰기</span>
        </button>
        <button class="btn btn-secondary" @click="doSyncAction('duplicate')" :disabled="isSyncing">사본으로 따로 저장
          (안전)</button>
        <button class="btn btn-ghost" @click="syncTarget = null" :disabled="isSyncing">취소</button>
      </div>
      <!-- 일반 Push / Pull 액션 버튼 -->
      <div class="modal-footer" v-else>
        <button class="btn btn-ghost" @click="syncTarget = null" :disabled="isSyncing">취소</button>
        <button class="btn btn-primary" @click="doSyncAction('normal')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span>
          <span v-else>{{ syncTarget.syncStatus === syncStatus.local_unsynced ? '업로드(Push)' : '다운로드(Pull)' }}</span>
        </button>
      </div>
    </div>
  </div>

</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/uiStore'
import { useDriveStore, syncStatus } from '../stores/drive'
import { usePaneStore } from '../stores/pane'
import { useSyncQueueStore } from '../stores/syncQueue'
import { openLocalImportDialog } from '../utils/fileImport'
import SearchPanel from './SearchPanel.vue'
import NovelSelector from './sidebar/NovelSelector.vue'
import ChapterTab from './sidebar/ChapterTab.vue'
import SettingsTab from './sidebar/SettingsTab.vue'

const emit = defineEmits(['open-settings', 'open-logs'])
const auth = useAuthStore()
const drive = useDriveStore()
const pane = usePaneStore()
const ui = useUiStore()
const syncQueue = useSyncQueueStore()

const currentSidebarTab = ref('chapters') // 'chapters' | 'settings' | 'search'

// 얇은 사이드바 헬퍼
function openWideWithTab(tab) {
  if (tab) currentSidebarTab.value = tab
  pane.toggleSidebar()
}

function getSyncStatusCount() {
  return localUnsyncedFiles.value.length + remoteNewerFiles.value.length
}

// 로딩 중이면 조작 잠금
const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles)

const showNewNovelModal = ref(false)
const newNovelName = ref('')
const pendingImportFiles = ref([])

function openNewNovelModal() {
  newNovelName.value = ''
  pendingImportFiles.value = []
  showNewNovelModal.value = true
}

function closeNewNovelModal() {
  showNewNovelModal.value = false
  newNovelName.value = ''
  pendingImportFiles.value = []
}

// 폴더 가져오기용 ref들
const showImportFolderModal = ref(false)
const importFolderMode = ref('new') // 'new' | 'current'
const importFolderNewNovelName = ref('')
const importFolderStructure = ref('folder') // 'folder' | 'flat'
const isImportFolderDisabled = computed(() => {
  if (importFolderMode.value === 'new') {
    return false // 이름 미입력시 폴더명 자동사용하므로 disabled 풀기
  }
  return !drive.currentNovel
})

const novelSelectorRef = ref(null)
const userMenuRef = ref(null)
const showUserMenu = ref(false)
const isDeletingId = ref(null) // 삭제 중인 파일 ID

const syncTarget = ref(null)
const isSyncing = ref(false)

const isSyncingAll = ref(false)
const isPullingAll = ref(false)

const localUnsyncedFiles = computed(() =>
  drive.files.filter(f => f.syncStatus === syncStatus.local_unsynced || f.syncStatus === syncStatus.pending_move || f.syncStatus === syncStatus.pending_delete)
)

const remoteNewerFiles = computed(() =>
  drive.files.filter(f => f.syncStatus === syncStatus.remote_newer || f.syncStatus === syncStatus.conflict)
)

async function confirmSyncAll() {
  syncTarget.value = null // 🛠️ [FIX Bug 8] 개별 모달과 겹침 방지
  const ok = await ui.showConfirm({
    title: '일괄 클라우드 업로드',
    message: `현재 로컬에만 저장된 내용 <strong style="color:var(--accent)">${localUnsyncedFiles.value.length}개</strong>의 파일을<br>구글 드라이브에 모두 반영하시겠습니까?`,
    confirmLabel: '모두 업로드',
  })
  if (ok) await doSyncAllLocal()
}

async function confirmPullAll() {
  syncTarget.value = null // 🛠️ [FIX Bug 8] 개별 모달과 겹침 방지
  const ok = await ui.showConfirm({
    title: '일괄 클라우드 다운로드',
    message: `클라우드에 있는 새로운 내용 <strong style="color:var(--accent)">${remoteNewerFiles.value.length}개</strong>의 파일을<br>로컬 기기로 모두 다운로드하시겠습니까?`,
    confirmLabel: '모두 다운로드',
  })
  if (ok) await doPullAllRemote()
}

async function doSyncAllLocal() {
  if (isSyncingAll.value) return
  isSyncingAll.value = true
  ui.showLoading('전체 클라우드 업로드 중...')
  try {
    // 🛠️ [FIX Bug 6/7] 폴더를 파일보다 먼저 push하여 chapterId 참조 오류 방지
    const filesToSync = [...localUnsyncedFiles.value]
      .sort((a, b) => (a.isFolder ? -1 : 1) - (b.isFolder ? -1 : 1))
    for (const file of filesToSync) {
      await drive.pushFile(file, true) // 일괄 동기화 중에는 개별 로그 업로드 생략
    }

    // 모든 원고 파일 업로드 완료 후, 마지막에 로그 파일 딱 한 번만 통합 업로드
    if (filesToSync.length > 0) {
      const logStore = (await import('../stores/logStore')).useLogStore()
      await logStore.uploadToDrive()
    }
  } catch (error) {
    console.error('일괄 업로드 실패:', error)
    if (error.message.includes('동기화 로그인') || error.message.includes('TOKEN_EXPIRED')) {
      auth.isExpired = true
    } else {
      ui.showAlert('업로드 중 오류가 발생했습니다: ' + error.message, '업로드 오류')
    }
  } finally {
    ui.hideDialog()
    isSyncingAll.value = false
  }
}

async function doPullAllRemote() {
  if (isPullingAll.value) return
  isPullingAll.value = true
  ui.showLoading('전체 클라우드 다운로드 중...')
  try {
    const filesToPull = [...remoteNewerFiles.value]
    for (const file of filesToPull) {
      await drive.pullFile(file)
      if (pane.leftPane.currentFile?.id === file.id) await pane.leftPane.openFile(file)
      if (pane.rightPane.currentFile?.id === file.id) await pane.rightPane.openFile(file)
    }
  } catch (error) {
    console.error('일괄 다운로드 실패:', error)
    if (error.message.includes('동기화 로그인') || error.message.includes('TOKEN_EXPIRED')) {
      auth.isExpired = true
    } else {
      ui.showAlert('다운로드 중 오류가 발생했습니다: ' + error.message, '다운로드 오류')
    }
  } finally {
    ui.hideDialog()
    isPullingAll.value = false
  }
}

// 드롭다운 외부 클릭 시 닫기
function handleOutsideClick(e) {
  if (userMenuRef.value && !userMenuRef.value.closest('.sidebar-footer')?.contains(e.target)) {
    showUserMenu.value = false
  }
}
onMounted(() => document.addEventListener('mousedown', handleOutsideClick))
onUnmounted(() => document.removeEventListener('mousedown', handleOutsideClick))

const activeFile = computed(() => {
  if (pane.splitEnabled && pane.activePane === 'right') return pane.rightPane.currentFile
  return pane.leftPane.currentFile
})

const currentIdx = computed(() =>
  drive.files.findIndex(f => f.id === activeFile.value?.id)
)

function displayName(name) { return name.replace(/\.md$/, '') }



async function refreshAll() {
  console.log('[Sidebar] refreshAll()')
  try {
    await drive.listNovelsRemote()
  } catch (e) {
    if (e.message === 'TOKEN_EXPIRED') {
      auth.isExpired = true
    } else {
      console.error(e)
    }
  }
}

async function prevEpisode() {
  if (currentIdx.value > 0) await pane.openInActive(drive.files[currentIdx.value - 1])
}
async function nextEpisode() {
  if (currentIdx.value < drive.files.length - 1) await pane.openInActive(drive.files[currentIdx.value + 1])
}

async function handleCreateNovel() {
  if (!newNovelName.value.trim()) {
    ui.showAlert('소설 제목을 필수적으로 입력해주세요.', '새 소설 만들기 알림')
    return
  }

  try {
    drive.isLoading = true
    const uniqueName = getUniqueNovelName(newNovelName.value.trim())
    const novel = await drive.createNovel(uniqueName)
    const targetNovelId = novel.id

    const created = drive.novels.find(n => n.id === targetNovelId)
    if (created) await selectNovel(created)

    if (pendingImportFiles.value.length > 0) {
      console.log(`[Import] ${pendingImportFiles.value.length}개의 파일을 소설(${targetNovelId})로 가져옵니다. (루트)`)
      await drive.enqueueImportedFiles(targetNovelId, pendingImportFiles.value)
    }

    closeNewNovelModal()
  } catch (error) {
    console.error('Error creating novel:', error)
  } finally {
    drive.isLoading = false
  }
}

async function selectFilesForNewNovel(isDirectory) {
  if (isLocked.value) return

  try {
    const importResult = await openLocalImportDialog(isDirectory)
    const importedFiles = importResult?.files || []
    if (importedFiles.length > 0) {
      pendingImportFiles.value = importedFiles
    }
  } catch (err) {
    console.error('[Import] 가져오기 진행 중 에러:', err)
  }
}

// ─── 대량 가져오기 로직 ───
async function handleImportClick(isDirectory) {
  if (isLocked.value) return

  if (isDirectory) {
    showImportFolderModal.value = true
    importFolderMode.value = drive.currentNovel ? 'current' : 'new'
    importFolderNewNovelName.value = ''
    importFolderStructure.value = 'folder'
    return
  }

  // 파일 단위로 가져오기 (단일/복수 파일 선택) -> 현재 소설이 있어야만 가능
  if (!drive.currentNovel) {
    ui.showAlert('파일을 추가할 소설을 먼저 선택하거나 만들어주세요.', '알림')
    return
  }

  try {
    const importResult = await openLocalImportDialog(false)
    const importedFiles = importResult?.files || []
    if (importedFiles.length > 0) {
      console.log(`[Import] ${importedFiles.length}개의 파일을 가져옵니다.`)
      await drive.enqueueImportedFiles(drive.currentNovel.id, importedFiles)
    }
  } catch (err) {
    console.error('[Import] 대량 가져오기 중 에러:', err)
  }
}

// 중복 소설명 처리 헬퍼
function getUniqueNovelName(baseName) {
  let uniqueName = baseName
  let counter = 1
  while (drive.novels.some(n => n.name === uniqueName)) {
    uniqueName = `${baseName} (${counter})`
    counter++
  }
  return uniqueName
}

async function proceedFolderImport() {
  if (isImportFolderDisabled.value || isLocked.value) return

  try {
    // 1. 임시로 창을 닫기 (다이얼로그 띄우는 중임을 위해)
    showImportFolderModal.value = false

    // 2. 파일 폴더 선택
    const importResult = await openLocalImportDialog(true)
    const importedFiles = importResult?.files || []
    const folderName = importResult?.folderName || '새 폴더'

    if (importedFiles.length === 0) return

    drive.isLoading = true

    let targetNovelId = null
    let targetChapterId = null

    // 3. 새 소설 모드일 경우 소설 먼저 생성
    if (importFolderMode.value === 'new') {
      const finalNovelName = importFolderNewNovelName.value.trim() || folderName
      const uniqueName = getUniqueNovelName(finalNovelName)
      const novel = await drive.createNovel(uniqueName)
      targetNovelId = novel.id
      // 새 소설 선택하기
      const created = drive.novels.find(n => n.id === targetNovelId)
      if (created) await selectNovel(created)
    } else {
      targetNovelId = drive.currentNovel.id
      // 현재 소설에 하위 폴더로 가져오기를 선택한 경우
      if (importFolderStructure.value === 'folder') {
        const folderMeta = await drive.createFile(folderName, { isFolder: true })
        targetChapterId = folderMeta.id
      }
    }

    // 4. 로컬에 가져온 파일들 추가
    if (targetNovelId) {
      console.log(`[Import] ${importedFiles.length}개의 파일을 소설(${targetNovelId})로 가져옵니다.`)
      await drive.enqueueImportedFiles(targetNovelId, importedFiles, targetChapterId)
    }

  } catch (err) {
    console.error('[Import] 폴더 가져오기 진행 중 에러:', err)
  } finally {
    drive.isLoading = false
  }
}

async function confirmDelete(file) {
  const isOfflineCloudFile = !file.id.startsWith('local_') && !auth.isLoggedIn

  const isFolder = file.isFolder
  let message
  if (isOfflineCloudFile) {
    // 오프라인: 안내 메시지 포함
    if (isFolder) {
      message = `<strong style="color:var(--text-primary)">${file.name}</strong> 폴더와<br><span style="color:var(--danger)">안에 있는 모든 파일이 삭제됩니다.</span><br><span style="font-size:12px;color:var(--text-muted)">📡 현재 오프라인 상태입니다. 로컬에서 즉시 삭제되고,<br>온라인 연결 시 클라우드에서도 자동 삭제됩니다.</span>`
    } else {
      message = `<strong style="color:var(--text-primary)">${displayName(file.name)}</strong>을(를) 삭제합니다.<br><span style="font-size:12px;color:var(--text-muted)">📡 현재 오프라인 상태입니다. 로컬에서 즉시 삭제되고,<br>온라인 연결 시 클라우드에서도 자동 삭제됩니다.</span>`
    }
  } else {
    // 온라인: 기존 메시지
    if (isFolder) {
      message = `<strong style="color:var(--text-primary)">${file.name}</strong> 폴더와<br><span style="color:var(--danger)">안에 있는 모든 파일이 삭제됩니다.</span><br>정말 삭제하시겠습니까?`
    } else {
      message = `<strong style="color:var(--text-primary)">${displayName(file.name)}</strong>을(를)<br>삭제하면 Google Drive에서도 제거됩니다. 계속할까요?`
    }
  }

  const ok = await ui.showConfirm({
    title: isFolder ? '폴더 삭제' : '파일 삭제',
    message: message,
    confirmLabel: '삭제',
    danger: true,
  })
  if (!ok) return
  if (isDeletingId.value) return
  isDeletingId.value = file.id
  try {
    if (isFolder) {
      // 해당 폴더 내의 하위 파일들도 일괄 삭제
      const subFiles = drive.files.filter(f => f.chapterId === file.id)
      for (const sf of subFiles) {
        try {
          await drive.deleteFile(sf.id)
        } catch (e) {
          console.error('하위 파일 삭제 실패', e)
        }
        if (pane.leftPane.currentFile?.id === sf.id) {
          pane.leftPane.currentFile = null
          pane.leftPane.content = ''
        }
        if (pane.rightPane.currentFile?.id === sf.id) {
          pane.rightPane.currentFile = null
          pane.rightPane.content = ''
        }
      }
    }

    // 타겟(폴더/파일) 객체 삭제
    await drive.deleteFile(file.id)

    if (pane.leftPane.currentFile?.id === file.id) {
      pane.leftPane.currentFile = null
      pane.leftPane.content = ''
    }
    if (pane.rightPane.currentFile?.id === file.id) {
      pane.rightPane.currentFile = null
      pane.rightPane.content = ''
    }
  } catch (error) {
    console.error('삭제 오류:', error)
    ui.showAlert(error.message || '파일/폴더 삭제 중 오류가 발생했습니다.', '오류')
  } finally {
    isDeletingId.value = null
  }
}

async function confirmDeleteNovel(novel) {
  if (!novel.id.startsWith('local_') && !auth.isLoggedIn) {
    ui.showAlert('클라우드에 동기화된 소설은 로그인 상태에서만 삭제할 수 있습니다.<br>오프라인 소설만 기기에서 삭제 가능합니다.', '오프라인 삭제 불가')
    return
  }

  const ok = await ui.showConfirm({
    title: '⚠️ 소설 삭제',
    message: `<strong style="color:var(--text-primary)">${novel.name}</strong> 폴더와<br><span style="color:var(--danger)">안에 있는 모든 화 파일이 삭제됩니다.</span><br>정말 삭제하시겠습니까?`,
    confirmLabel: '완전 삭제',
    danger: true,
  })
  if (!ok) return
  if (isDeletingId.value) return
  isDeletingId.value = novel.id
  try {
    await drive.deleteNovel(novel.id)
    if (pane.leftPane.currentFile || pane.rightPane.currentFile) {
      pane.leftPane.currentFile = null
      pane.leftPane.content = ''
      pane.rightPane.currentFile = null
      pane.rightPane.content = ''
    }
    if (drive.novels.length > 0) await selectNovel(drive.novels[0])
  } catch (error) {
    console.error('소설 삭제 오류:', error)
    ui.showAlert(error.message || '소설 삭제 중 오류가 발생했습니다.', '오류')
  } finally {
    isDeletingId.value = null
  }
}

async function handleLogout() {
  const ok = await ui.showConfirm({
    title: '로그아웃',
    message: '정말 이 기기에서 계정을 <strong>영구 삭제</strong>하시겠습니까?<br><span style="font-size:12px;color:var(--danger)">주의: 모든 오프라인 로컈 데이터가 즉시 삭제됩니다!</span>',
    confirmLabel: '로그아웃',
    danger: true,
  })
  if (ok) {
    showUserMenu.value = false
    auth.logout()
  }
}

const syncModalTitle = computed(() => {
  if (!syncTarget.value) return ''
  const s = syncTarget.value.syncStatus
  if (s === syncStatus.local_unsynced || s === syncStatus.pending_move || s === syncStatus.pending_delete) return '클라우드에 업로드 (Push)'
  if (s === syncStatus.remote_newer) return '최신 내용 다운로드 (Pull)'
  if (s === syncStatus.remote_newer_moved) return '⚠️ 클라우드 최신 + 로컬 이동 충돌'
  if (s === syncStatus.conflict) return '⚠️ 충돌 해결 필요'
  return '동기화'
})

const syncModalText = computed(() => {
  if (!syncTarget.value) return ''
  const fname = `<strong style="color:var(--text-primary)">${displayName(syncTarget.value.name)}</strong>`
  const s = syncTarget.value.syncStatus
  if (s === syncStatus.local_unsynced || s === syncStatus.pending_move || s === syncStatus.pending_delete) {
    return `${fname} 파일의 로컬 변경사항을 구글 드라이브에 안전하게 반영할까요?<br><span style="font-size:12px;color:var(--text-muted)">내 로컬 내용으로 클라우드를 덮어씁니다.</span>`
  }
  if (s === syncStatus.remote_newer) {
    return `구글 드라이브에 ${fname}의 더 최신 버전이 있습니다.<br>내려받아 덮어쓰시겠습니까?<span style="font-size:12px;color:var(--warning)"><br>주의사항: 아직 저장하지 않은 현재 에디터 내용이 지워집니다!</span>`
  }
  if (s === syncStatus.remote_newer_moved) {
    return `${fname} 파일이 <strong style="color:var(--warning)">오프라인 상태에서 이동</strong>되었는데,<br>구글 드라이브에도 <strong style="color:var(--warning)">새 내용</strong>이 있습니다.<br><span style="font-size:12px;color:var(--text-muted)">어떻게 처리하시겠습니까?</span>`
  }
  return `구글 드라이브의 내용과 내 로컬 기기의 내용이 서로 다르게 수정되었습니다.<br>어떻게 해결하시겠습니까?`
})

function handleSyncAction(file) {
  if (isLocked.value) return
  syncTarget.value = file
}

async function doSyncAction(mode) {
  if (!syncTarget.value || isSyncing.value) return
  isSyncing.value = true
  const fileId = syncTarget.value.id
  try {
    if (mode === 'normal') {
      if (syncTarget.value.syncStatus === syncStatus.local_unsynced || syncTarget.value.syncStatus === syncStatus.pending_move || syncTarget.value.syncStatus === syncStatus.pending_delete) {
        await drive.pushFile(syncTarget.value)
      } else if (syncTarget.value.syncStatus === syncStatus.remote_newer || syncTarget.value.syncStatus === syncStatus.conflict) {
        await drive.pullFile(syncTarget.value)
        // 만약 열려있는 파일이라면 에디터 내용 리로드
        if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
        if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
      }
    } else if (mode === 'push-force') {
      await drive.pushFile(syncTarget.value)
    } else if (mode === 'pull-force') {
      await drive.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
    } else if (mode === 'duplicate') {
      // 사본 생성 로직
      const newFileName = displayName(syncTarget.value.name) + '_내수정본.md'
      const newFile = await drive.createFile(newFileName)

      // 현재 파일의 수정본 내용을 새 파일에 즉시 복사
      const localStore = (await import('../stores/local')).useLocalStore()
      const localData = await localStore.getFileLocal(fileId)

      newFile.content = localData.content
      await localStore.saveFileLocal(newFile)

      // 사본 업로드 시에는 로그 푸시 생략 (단순 복사이므로 로그 변화 없음)
      await drive.pushFile(newFile, true)
      console.log('[Sync] duplicate 사본 저장 완료') // Added line

      // 원본은 클라우드 것으로 풀하기
      await drive.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)

    } else if (mode === 'pull-and-move') {
      // remote_newer_moved: 클라우드 내용 받기 + 내 이동 위치 유지
      const targetFolderId = syncTarget.value.chapterId   // 내가 원하는 새 위치

      // 1) Pull → Drive 원본 내용 받기 (chapterId가 클라우드 원위치로 덮어써짐)
      await drive.pullFile(syncTarget.value)

      // 2) 내가 원했던 위치로 다시 Move
      await drive.moveFile(syncTarget.value.id, targetFolderId)

      // 에디터 새로고침
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)

    } else if (mode === 'pull-revert-move') {
      // remote_newer_moved: 클라우드 내용 받기 + 이동 취소 (원래 위치로 복원)
      // pullFile이 클라우드의 원래 parents를 가져와 chapterId를 설정하므로 그냥 pull만 호출하면 됨
      await drive.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
    }
  } catch (error) {
    console.error('동기화 실패:', error)
    if (error.message.includes('동기화 로그인') || error.message.includes('TOKEN_EXPIRED')) {
      auth.isExpired = true // 강제로 모달 노출 (불필요한 login() 연쇄 방지)
    } else {
      ui.showAlert('동기화 중 오류가 발생했습니다. ' + error.message, '동기화 오류')
    }
  } finally {
    isSyncing.value = false
    syncTarget.value = null
  }
}

async function selectNovel(novel) {
  await drive.selectNovel(novel)
  if (pane.leftPane.currentFile && !drive.files.find(f => f.id === pane.leftPane.currentFile.id)) {
    pane.leftPane.currentFile = null
    pane.leftPane.content = ''
  }
  if (pane.rightPane.currentFile && !drive.files.find(f => f.id === pane.rightPane.currentFile.id)) {
    pane.rightPane.currentFile = null
    pane.rightPane.content = ''
  }
}
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-w);
  min-width: var(--sidebar-w);
  height: 100%;
  background: var(--bg-surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  transition: width var(--transition), min-width var(--transition), opacity var(--transition);
  overflow: hidden;
  position: relative;
}

/* ─── Thin Bar (Desktop 닫힘) ─── */
.sidebar.is-thin {
  width: 50px;
  min-width: 50px;
  overflow: visible;
  /* 팝업 메뉴가 사이드바 바깥으로 뻗어나갈 수 있도록 허용 */
}

/* ─── Mobile Overlay (덮어쓰기) ─── */
.sidebar.is-mobile {
  position: fixed;
  top: 0;
  left: 0;
  height: 100%;
  z-index: 1000;
  transform: translateX(-100%);
  width: var(--sidebar-w);
  border-right: none;
  box-shadow: none;
  padding-left: var(--safe-left);
}

.sidebar.is-mobile.is-open {
  transform: translateX(0);
  box-shadow: 4px 0 15px rgba(0, 0, 0, 0.5);
}

.sidebar-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.4);
  z-index: 999;
  backdrop-filter: blur(2px);
}

.sidebar.collapsed {
  width: 0;
  min-width: 0;
  opacity: 0;
  pointer-events: none;
}

.sidebar.is-loading button {
  pointer-events: none;
  opacity: 0.6;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(16px + var(--safe-top)) 14px 16px;
  border-bottom: 1px solid var(--border-soft);
  min-height: var(--header-h);
  flex-shrink: 0;
}

.sidebar-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sidebar-icon {
  font-size: 18px;
}

.sidebar-name {
  font-weight: 600;
  font-size: 15px;
}

/* ─── 소설 선택 드롭다운 ─── */
.radio-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--text-primary);
  font-size: 14px;
}

.radio-label input[type="radio"] {
  accent-color: var(--accent);
  margin: 0;
  width: 16px;
  height: 16px;
}

.radio-label input[type="radio"]:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ─── 하단 유저 바 ─── */
.sidebar-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.user-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}

.user-name {
  font-size: 13px;
  color: var(--text-secondary);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sync-banner {
  display: flex;
  gap: 6px;
  padding: 8px 14px;
  flex-shrink: 0;
  flex-wrap: wrap;
}

.sync-banner .sync-all-btn {
  flex: 1;
}

.sync-all-btn {
  font-size: 11px;
  padding: 5px 10px;
  border-radius: 4px;
  white-space: nowrap;
}

/* ─── 하단 유저 바 ─── */
.sidebar-footer {
  position: relative;
  border-top: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.user-bottom {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  cursor: pointer;
  transition: background var(--transition);
}

.user-bottom:hover {
  background: var(--bg-hover);
}

.user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  flex-shrink: 0;
}

.offline-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-hover);
  font-size: 14px;
  color: var(--text-muted);
}

.offline-bottom:hover .offline-icon {
  background: var(--accent-glow);
}

.user-info {
  flex: 1;
  overflow: hidden;
}

.user-name-bottom {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-email {
  display: block;
  font-size: 11px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-chevron {
  font-size: 16px;
  color: var(--text-muted);
}

.user-menu-popup {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 8px;
  right: 8px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow);
  z-index: 200;
  animation: slideUp 0.15s ease;
  overflow: hidden;
}

.user-menu-popup-thin {
  bottom: 0px;
  left: 58px;
  right: auto;
  width: 180px;
  transform-origin: bottom left;
}

.user-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 14px;
  background: transparent;
  border: none;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
  text-align: left;
}

.user-menu-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.user-menu-item.danger:hover {
  background: rgba(224, 85, 85, 0.1);
  color: var(--danger);
}

.user-menu-divider {
  height: 1px;
  background: var(--border-soft);
  margin: 2px 0;
}

.error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 12px;
  background: rgba(224, 85, 85, 0.15);
  border-bottom: 1px solid rgba(224, 85, 85, 0.3);
  color: var(--danger);
  font-size: 11px;
  line-height: 1.4;
  flex-shrink: 0;
}

.stack-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stack-footer .btn {
  width: 100%;
}

/* ─── 탭 네비게이션 ─── */
.sidebar-tabs {
  display: flex;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.sidebar-tab {
  flex: 1;
  background: transparent;
  border: none;
  padding: 10px 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  transition: all var(--transition);
  border-bottom: 2px solid transparent;
}

.sidebar-tab:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}

.sidebar-tab.active {
  color: var(--accent);
  border-bottom-color: var(--accent);
  background: var(--bg-hover);
}

/* ─── 퀵 메모 패널 ─── */
.quick-memo-input {
  width: 100%;
  height: 80px;
  resize: none;
  background: var(--bg-base);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 8px;
  font-size: 12px;
  color: var(--text-primary);
  font-family: var(--font-family-prose);
  outline: none;
  transition: border-color var(--transition);
}

.quick-memo-input:focus {
  border-color: var(--accent);
}

/* ─── Thin Sidebar (Phase 3) ─── */
.sidebar-thin-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  align-items: center;
  padding: calc(10px + var(--safe-top)) 0 10px;
  box-sizing: border-box;
}

.thin-top,
.thin-middle,
.thin-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.thin-middle {
  flex: 1;
  gap: 12px;
  margin-top: 24px;
}

.thin-bottom {
  gap: 16px;
  margin-bottom: 8px;
}

.thin-action-btn,
.thin-tab-btn {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  border: none;
  font-size: 16px;
  transition: all 0.2s ease;
}

.thin-action-btn:hover,
.thin-tab-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.thin-tab-btn.active {
  color: var(--accent);
  background: var(--accent-glow);
}

.thin-avatar-btn {
  position: relative;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.thin-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid transparent;
  transition: border-color 0.2s;
}

.thin-avatar-btn:hover .thin-avatar {
  border-color: var(--accent);
}

.thin-sync-indicator {
  position: absolute;
  bottom: -2px;
  right: -2px;
  width: 10px;
  height: 10px;
  background: #fbc02d;
  border: 2px solid var(--bg-surface);
  border-radius: 50%;
}

.sidebar-wide-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}
</style>
