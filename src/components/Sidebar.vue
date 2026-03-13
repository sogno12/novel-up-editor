<template>
  <!-- 모바일 백드롭 -->
  <div v-if="pane.isMobile && pane.isSidebarOpen" class="sidebar-backdrop" @click="pane.toggleSidebar()"></div>

  <aside class="sidebar" :class="{
    'is-loading': novels.isLoading || novels.isLoadingFiles,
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
        <button v-if="globalUnsyncedCount > 0" class="thin-action-btn btn-icon" @click="confirmGlobalPush"
          :title="`모든 변경사항 클라우드에 반영 (${globalUnsyncedCount}건)`">
          <span style="font-size: 14px;">⬆️</span>
        </button>
        <button class="thin-action-btn btn-icon" @click="refreshAll"
          :disabled="novels.isLoading || novels.isLoadingFiles" title="드라이브로부터 받기">
          <span :class="{ spin: novels.isLoading || novels.isLoadingFiles }">☁️</span>
        </button>

        <!-- 중앙 (탭 네비게이션) -->
        <div class="thin-middle">
          <template v-if="novels.currentNovel">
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
          <!-- 얇은 사이드바 전용 다운로드(Pull) 대기 알림 -->
          <template v-if="novels.currentNovel && remoteNewerFiles.length > 0">
            <button class="thin-action-btn" title="모든 클라우드 새 내용 다운로드" @click="confirmPullAll"
              style="color: var(--accent); font-size: 11px; flex-direction: column; gap: 2px;">
              <span style="font-size: 14px;">⬇️</span>
              <span style="font-weight: bold;">{{ remoteNewerFiles.length }}</span>
            </button>
            <div style="width: 24px; height: 1px; background: var(--border-soft); margin: 4px 0;"></div>
          </template>

          <template v-if="auth.userProfile">
            <button class="thin-avatar-btn" @click="showUserMenu = !showUserMenu" ref="userMenuRefThin">
              <img :src="auth.userProfile.picture" :alt="auth.userProfile.name" class="thin-avatar" />
              <div v-if="syncQueue.isSyncing || globalUnsyncedCount > 0 || remoteNewerFiles.length > 0"
                class="thin-sync-indicator" title="동기화 진행 중 / 대기 중"></div>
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
            <span class="sidebar-name">{{ folderName }}</span>
          </div>
          <div v-if="pane.isMobile || pane.isSidebarOpen" style="display:flex;gap:2px;align-items:center;">
            <button class="btn-icon" @click="refreshAll" :disabled="novels.isLoading || novels.isLoadingFiles"
              title="드라이브로부터 받기">
              <span :class="{ spin: novels.isLoading || novels.isLoadingFiles }">☁️</span>
            </button>
            <button v-if="globalUnsyncedCount > 0" class="btn-icon push-global-btn" @click="confirmGlobalPush"
              :title="`모든 변경사항 클라우드에 반영 (${globalUnsyncedCount}건)`">
              ⬆️
            </button>
            <button class="btn-icon" @click="pane.toggleSidebar()" title="사이드바 닫기"
              style="font-size: 14px; margin-left: 4px;">
              {{ pane.isMobile ? '✕' : '❮' }}
            </button>
          </div>
        </div>

        <!-- 에러 배너 -->
        <div class="error-banner" v-if="novels.error">
          ⚠ {{ novels.error }}
          <button class="btn-icon" style="font-size:11px;padding:3px" @click="novels.error = null">✕</button>
        </div>

        <!-- 🔄 다운로드(Pull) 배너 (소설별) -->
        <div class="sync-banner" v-if="novels.currentNovel && remoteNewerFiles.length > 0">
          <button class="btn btn-primary sync-all-btn" @click="confirmPullAll" title="모든 구글 드라이브의 새 내용을 다운로드합니다"
            style="background-color: var(--accent-glow); border-color: transparent;">
            ☁️⬇️ {{ remoteNewerFiles.length }}개 다운로드 대기
          </button>
        </div>

        <!-- 소설 선택 -->
        <NovelSelector @new-novel="openNewNovelModal" @delete-novel="confirmDeleteNovel" ref="novelSelectorRef" />

        <!-- 🌟 탭 네비게이션 -->
        <div class="sidebar-tabs" v-if="novels.currentNovel">
          <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'chapters' }"
            @click="currentSidebarTab = 'chapters'">📖 목차</button>
          <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'settings' }"
            @click="currentSidebarTab = 'settings'">📚 설정집</button>
          <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'search' }"
            @click="currentSidebarTab = 'search'">🔍 검색</button>
        </div>

        <!-- TAB: 목차 -->
        <ChapterTab v-if="novels.currentNovel && currentSidebarTab === 'chapters'" :is-deleting-id="isDeletingId"
          :current-idx="currentIdx" :active-file="activeFile" @delete-file="confirmDelete"
          @sync-action="handleSyncAction" @prev="prevEpisode" @next="nextEpisode" />

        <!-- TAB: 설정집 -->
        <SettingsTab v-else-if="novels.currentNovel && currentSidebarTab === 'settings'" :is-deleting-id="isDeletingId"
          :active-file="activeFile" @delete-file="confirmDelete" @sync-action="handleSyncAction" />

        <!-- TAB: 검색 -->
        <template v-else-if="novels.currentNovel && currentSidebarTab === 'search'">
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
        <button class="btn btn-secondary" @click="selectFilesForNewNovel(false)" :disabled="novels.isLoading"
          style="flex: 1; font-size: 13px; padding: 6px;">
          📄 파일 가져오기
        </button>
        <button class="btn btn-secondary" @click="selectFilesForNewNovel(true)" :disabled="novels.isLoading"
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
        <button class="btn btn-ghost" @click="closeNewNovelModal" :disabled="novels.isLoading">취소</button>
        <button class="btn btn-primary" @click="handleCreateNovel" :disabled="!newNovelName.trim() || novels.isLoading">
          <span v-if="novels.isLoading">생성 중...</span>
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
          <input type="radio" v-model="importFolderMode" value="current" :disabled="!novels.currentNovel" />
          <span>현재 소설({{ novels.currentNovel?.name || '없음' }})에 추가하기</span>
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
        <button class="btn btn-ghost" @click="showImportFolderModal = false" :disabled="novels.isLoading">취소</button>
        <button class="btn btn-primary" @click="proceedFolderImport"
          :disabled="isImportFolderDisabled || novels.isLoading">
          <span v-if="novels.isLoading">처리 중...</span>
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
import { useNovelsStore, syncStatus } from '../stores/novels'
import { usePaneStore } from '../stores/pane'
import { useSyncQueueStore } from '../stores/syncQueue'
import { openLocalImportDialog } from '../utils/fileImport'
import SearchPanel from './SearchPanel.vue'
import NovelSelector from './sidebar/NovelSelector.vue'
import ChapterTab from './sidebar/ChapterTab.vue'
import SettingsTab from './sidebar/SettingsTab.vue'

const emit = defineEmits(['open-settings', 'open-logs'])
const auth = useAuthStore()
const novels = useNovelsStore()
const pane = usePaneStore()
const ui = useUiStore()
const syncQueue = useSyncQueueStore()
const folderName = computed(() => import.meta.env.VITE_DRIVE_FOLDER_NAME || 'NovelUp')

const currentSidebarTab = ref('chapters') // 'chapters' | 'settings' | 'search'

// 얇은 사이드바 헬퍼
function openWideWithTab(tab) {
  if (tab) currentSidebarTab.value = tab
  pane.toggleSidebar()
}

// 전체 소설 통합 unsynced 건수 (syncQueue의 큐 기반)
const globalUnsyncedCount = computed(() => syncQueue.queue.length)

// 로딩 중이면 조작 잠금
const isLocked = computed(() => novels.isLoading || novels.isLoadingFiles)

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
  return !novels.currentNovel
})

const novelSelectorRef = ref(null)
const userMenuRef = ref(null)
const showUserMenu = ref(false)
const isDeletingId = ref(null) // 삭제 중인 파일 ID

const syncTarget = ref(null)
const isSyncing = ref(false)

const isPullingAll = ref(false)

const remoteNewerFiles = computed(() =>
  novels.files.filter(f => f.syncStatus === syncStatus.remote_newer || f.syncStatus === syncStatus.conflict)
)

// 🔒 [수동 모드] 전체 소설 통합 Push 확인 모달
async function confirmGlobalPush() {
  syncTarget.value = null
  const ok = await ui.showConfirm({
    title: '전체 클라우드 업로드',
    message: `모든 소설에서 대기 중인 <strong style="color:var(--accent)">${globalUnsyncedCount.value}건</strong>의 변경사항을<br>클라우드에 반영하시겠습니까?`,
    confirmLabel: '모두 업로드',
  })
  if (ok) syncQueue.processQueue()
}

async function confirmPullAll() {
  syncTarget.value = null // [FIX Bug 8] 개별 모달과 겹침 방지
  const ok = await ui.showConfirm({
    title: '일괄 클라우드 다운로드',
    message: `클라우드에 있는 새로운 내용 <strong style="color:var(--accent)">${remoteNewerFiles.value.length}개</strong>의 파일을<br>로컬 기기로 모두 다운로드하시겠습니까?`,
    confirmLabel: '모두 다운로드',
  })
  if (ok) await doPullAllRemote()
}

// doSyncAllLocal 삭제 — 글로벌 Push는 syncQueue.processQueue()가 직접 처리

async function doPullAllRemote() {
  if (isPullingAll.value) return
  isPullingAll.value = true
  ui.showLoading('전체 클라우드 다운로드 중...')
  try {
    const filesToPull = [...remoteNewerFiles.value]
    for (const file of filesToPull) {
      await novels.pullFile(file)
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
  novels.files.findIndex(f => f.id === activeFile.value?.id)
)

function displayName(name) { return name.replace(/\.md$/, '') }

async function refreshAll() {
  console.log('[Sidebar] refreshAll()')
  await novels.listNovelsRemote()
}

async function prevEpisode() {
  if (currentIdx.value > 0) await pane.openInActive(novels.files[currentIdx.value - 1])
}
async function nextEpisode() {
  if (currentIdx.value < novels.files.length - 1) await pane.openInActive(novels.files[currentIdx.value + 1])
}

async function handleCreateNovel() {
  if (!newNovelName.value.trim()) {
    ui.showAlert('소설 제목을 필수적으로 입력해주세요.', '새 소설 만들기 알림')
    return
  }

  try {
    novels.isLoading = true
    const uniqueName = getUniqueNovelName(newNovelName.value.trim())
    const novel = await novels.createNovel(uniqueName)
    const targetNovelId = novel.id

    const created = novels.novels.find(n => n.id === targetNovelId)
    if (created) await selectNovel(created)

    if (pendingImportFiles.value.length > 0) {
      console.log(`[Import] ${pendingImportFiles.value.length}개의 파일을 소설(${targetNovelId})로 가져옵니다. (루트)`)
      await novels.enqueueImportedFiles(targetNovelId, pendingImportFiles.value)
    }

    closeNewNovelModal()
  } catch (error) {
    console.error('Error creating novel:', error)
  } finally {
    novels.isLoading = false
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
    importFolderMode.value = novels.currentNovel ? 'current' : 'new'
    importFolderNewNovelName.value = ''
    importFolderStructure.value = 'folder'
    return
  }

  // 파일 단위로 가져오기 (단일/복수 파일 선택) -> 현재 소설이 있어야만 가능
  if (!novels.currentNovel) {
    ui.showAlert('파일을 추가할 소설을 먼저 선택하거나 만들어주세요.', '알림')
    return
  }

  try {
    const importResult = await openLocalImportDialog(false)
    const importedFiles = importResult?.files || []
    if (importedFiles.length > 0) {
      console.log(`[Import] ${importedFiles.length}개의 파일을 가져옵니다.`)
      await novels.enqueueImportedFiles(novels.currentNovel.id, importedFiles)
    }
  } catch (err) {
    console.error('[Import] 대량 가져오기 중 에러:', err)
  }
}

// 중복 소설명 처리 헬퍼
function getUniqueNovelName(baseName) {
  let uniqueName = baseName
  let counter = 1
  while (novels.novels.some(n => n.name === uniqueName)) {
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

    novels.isLoading = true

    let targetNovelId = null
    let targetChapterId = null

    // 3. 새 소설 모드일 경우 소설 먼저 생성
    if (importFolderMode.value === 'new') {
      const finalNovelName = importFolderNewNovelName.value.trim() || folderName
      const uniqueName = getUniqueNovelName(finalNovelName)
      const novel = await novels.createNovel(uniqueName)
      targetNovelId = novel.id
      // 새 소설 선택하기
      const created = novels.novels.find(n => n.id === targetNovelId)
      if (created) await selectNovel(created)
    } else {
      targetNovelId = novels.currentNovel.id
      // 현재 소설에 하위 폴더로 가져오기를 선택한 경우
      if (importFolderStructure.value === 'folder') {
        const folderMeta = await novels.createFile(folderName, { isFolder: true })
        targetChapterId = folderMeta.id
      }
    }

    // 4. 로컬에 가져온 파일들 추가
    if (targetNovelId) {
      console.log(`[Import] ${importedFiles.length}개의 파일을 소설(${targetNovelId})로 가져옵니다.`)
      await novels.enqueueImportedFiles(targetNovelId, importedFiles, targetChapterId)
    }

  } catch (err) {
    console.error('[Import] 폴더 가져오기 진행 중 에러:', err)
  } finally {
    novels.isLoading = false
  }
}

async function confirmDelete(file) {
  const isLocalOnly = file.id.startsWith('local_')
  const isFolder = file.isFolder
  let message

  if (isLocalOnly) {
    // 로컬 전용 파일
    if (isFolder) {
      message = `<strong style="color:var(--text-primary)">${file.name}</strong> 폴더와<br><span style="color:var(--danger)">안에 있는 모든 파일이 완전히 삭제됩니다.</span><br><span style="font-size:12px;color:var(--text-muted)">이 작업은 즉시 실행되며, 복구할 수 없습니다.</span>`
    } else {
      message = `<strong style="color:var(--text-primary)">${displayName(file.name)}</strong>을(를) 삭제합니다.<br><span style="font-size:12px;color:var(--danger)">이 작업은 즉시 실행되며, 복구할 수 없습니다.</span>`
    }
  } else {
    // 클라우드 동기화 파일
    if (isFolder) {
      message = `<strong style="color:var(--text-primary)">${file.name}</strong> 폴더와<br><span style="color:var(--danger)">안에 있는 모든 파일이 기기 목록에서 삭제됩니다.</span><br><span style="font-size:12px;color:var(--text-muted)">이후 업로드(⬆️) 진행 시 클라우드에서도 삭제되며,<br>업로드 전까지는 드라이브에 원본이 보존됩니다.</span>`
    } else {
      message = `<strong style="color:var(--text-primary)">${displayName(file.name)}</strong>을(를) 기기 목록에서 삭제합니다.<br><span style="font-size:12px;color:var(--text-muted)">이후 업로드(⬆️) 진행 시 클라우드에서도 삭제되며,<br>업로드 전까지는 드라이브에 원본이 보존됩니다.</span>`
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
      const subFiles = novels.files.filter(f => f.chapterId === file.id)
      for (const sf of subFiles) {
        try {
          await novels.deleteFile(sf.id)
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
    await novels.deleteFile(file.id)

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
  const isLocalOnly = novel.id.startsWith('local_')
  let message

  if (isLocalOnly) {
    message = `<strong style="color:var(--text-primary)">${novel.name}</strong> 소설과<br><span style="color:var(--danger)">안에 있는 모든 화 파일이 완전히 삭제됩니다.</span><br><span style="font-size:12px;color:var(--text-muted)">이 작업은 즉시 실행되며, 복구할 수 없습니다.</span>`
  } else {
    message = `<strong style="color:var(--text-primary)">${novel.name}</strong> 소설을 기기 목록에서 삭제합니다.<br><span style="font-size:12px;color:var(--text-muted)">이후 업로드(⬆️) 진행 시 구글 드라이브에서도 폴더가 삭제되며,<br>업로드 전까지는 드라이브에 원본이 보존됩니다.</span>`
  }

  const ok = await ui.showConfirm({
    title: '⚠️ 소설 삭제',
    message: message,
    confirmLabel: isLocalOnly ? '완전 삭제' : '로컬 삭제',
    danger: true,
  })
  if (!ok) return
  if (isDeletingId.value) return
  isDeletingId.value = novel.id
  try {
    await novels.deleteNovel(novel.id)
    if (pane.leftPane.currentFile || pane.rightPane.currentFile) {
      pane.leftPane.currentFile = null
      pane.leftPane.content = ''
      pane.rightPane.currentFile = null
      pane.rightPane.content = ''
    }
    if (novels.novels.length > 0) await selectNovel(novels.novels[0])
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
    message: '정말 이 기기에서 계정 정보를 <strong>완전 삭제</strong>하시겠습니까?<br><span style="font-size:12px;color:var(--danger)">주의: 모든 오프라인 로컈 데이터가 즉시 삭제됩니다!</span>',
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
        await novels.pushFile(syncTarget.value)
      } else if (syncTarget.value.syncStatus === syncStatus.remote_newer || syncTarget.value.syncStatus === syncStatus.conflict) {
        await novels.pullFile(syncTarget.value)
        // 만약 열려있는 파일이라면 에디터 내용 리로드
        if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
        if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
      }
    } else if (mode === 'push-force') {
      await novels.pushFile(syncTarget.value)
    } else if (mode === 'pull-force') {
      await novels.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
    } else if (mode === 'duplicate') {
      // 사본 생성 로직
      const newFileName = displayName(syncTarget.value.name) + '_내수정본.md'
      const newFile = await novels.createFile(newFileName)

      // 현재 파일의 수정본 내용을 새 파일에 즉시 복사
      const localStore = (await import('../stores/local')).useLocalStore()
      const localData = await localStore.getFileLocal(fileId)

      newFile.content = localData.content
      await localStore.saveFileLocal(newFile)

      // 사본 업로드 시에는 로그 푸시 생략 (단순 복사이므로 로그 변화 없음)
      await novels.pushFile(newFile, true)
      console.log('[Sync] duplicate 사본 저장 완료') // Added line

      // 원본은 클라우드 것으로 풀하기
      await novels.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)

    } else if (mode === 'pull-and-move') {
      // remote_newer_moved: 클라우드 내용 받기 + 내 이동 위치 유지
      const targetFolderId = syncTarget.value.chapterId   // 내가 원하는 새 위치

      // 1) Pull → Drive 원본 내용 받기 (chapterId가 클라우드 원위치로 덮어써짐)
      await novels.pullFile(syncTarget.value)

      // 2) 내가 원했던 위치로 다시 Move
      await novels.moveFile(syncTarget.value.id, targetFolderId)

      // 에디터 새로고침
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)

    } else if (mode === 'pull-revert-move') {
      // remote_newer_moved: 클라우드 내용 받기 + 이동 취소 (원래 위치로 복원)
      // pullFile이 클라우드의 원래 parents를 가져와 chapterId를 설정하므로 그냥 pull만 호출하면 됨
      await novels.pullFile(syncTarget.value)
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
  await novels.selectNovel(novel)
  if (pane.leftPane.currentFile && !novels.files.find(f => f.id === pane.leftPane.currentFile.id)) {
    pane.leftPane.currentFile = null
    pane.leftPane.content = ''
  }
  if (pane.rightPane.currentFile && !novels.files.find(f => f.id === pane.rightPane.currentFile.id)) {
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

/* 글로벌 Push 버튼 */
.push-global-btn {
  position: relative;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 2px;
}
</style>
