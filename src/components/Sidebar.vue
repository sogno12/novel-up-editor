<template>
  <aside class="sidebar"
    :class="{ collapsed: editor.isFocusMode, 'is-loading': drive.isLoading || drive.isLoadingFiles }">
    <!-- Header -->
    <div class="sidebar-header">
      <div class="sidebar-title">
        <span class="sidebar-icon">📚</span>
        <span class="sidebar-name">Novel Up</span>
      </div>
      <div style="display:flex;gap:2px">
        <button class="btn-icon" @click="refreshAll" :disabled="drive.isLoading || drive.isLoadingFiles" title="새로고침">
          <span :class="{ spin: drive.isLoading || drive.isLoadingFiles }">↻</span>
        </button>
        <button class="btn-icon" @click="showNewNovelModal = true" title="새 소설 만들기"
          :disabled="drive.isLoading || drive.isLoadingFiles">＋</button>
      </div>
    </div>

    <!-- 에러 배너 -->
    <div class="error-banner" v-if="drive.error">
      ⚠ {{ drive.error }}
      <button class="btn-icon" style="font-size:11px;padding:3px" @click="drive.error = null">✕</button>
    </div>

    <!-- 소설 선택 드롭다운 -->
    <div class="novel-selector" v-if="drive.novels.length > 0">
      <div class="novel-selector-row">
        <div class="novel-dropdown" @click="showNovelDropdown = !showNovelDropdown" ref="dropdownRef">
          <span class="novel-current-icon">📖</span>
          <span class="novel-current-name">{{ drive.currentNovel?.name || '소설 선택' }}</span>
          <span class="novel-arrow">{{ showNovelDropdown ? '▲' : '▼' }}</span>
        </div>
        <button class="btn-icon novel-delete-btn" v-if="drive.currentNovel"
          @click.stop="confirmDeleteNovel(drive.currentNovel)" title="이 소설 삭제">✕</button>
      </div>
      <!-- 드롭다운 목록 -->
      <div class="novel-dropdown-list" v-if="showNovelDropdown">
        <div v-for="novel in drive.novels" :key="novel.id" class="novel-option"
          :class="{ active: drive.currentNovel?.id === novel.id }" @click="selectNovel(novel)">
          <span>📄</span>
          <span>{{ novel.name }}</span>
          <span v-if="drive.currentNovel?.id === novel.id" class="novel-check">✓</span>
        </div>
      </div>
    </div>

    <!-- 소설 없을 때 -->
    <div class="sidebar-empty-novels" v-else-if="!drive.isLoading">
      <p>소설이 없습니다</p>
      <button class="btn btn-primary" style="font-size:13px;margin-top:10px" @click="showNewNovelModal = true">
        첫 소설 만들기 ＋
      </button>
    </div>

    <!-- 구분선 + 화 추가 버튼 -->
    <div class="chapter-header" v-if="drive.currentNovel">
      <span class="chapter-label">화 목록</span>
      <div class="chapter-actions">
        <button class="btn-icon" @click="showNewFileModal = true" title="새 화 추가">＋</button>
        <button class="btn-icon split-pane-btn" @click="pane.toggleSplit()"
          :title="pane.splitEnabled ? '분할창 끄기' : '분할창 켜기'" :class="{ 'split-active': pane.splitEnabled }">⊞</button>
      </div>
    </div>

    <!-- 화 목록 -->
    <div class="sidebar-files">
      <div v-if="drive.isLoadingFiles" class="sidebar-loading">
        <span class="spin">⟳</span> 불러오는 중...
      </div>
      <div v-else-if="drive.currentNovel && drive.files.length === 0" class="sidebar-empty">
        화가 없습니다.<br />
        <button class="btn btn-ghost" style="margin-top:12px;font-size:13px" @click="showNewFileModal = true">첫 화 만들기
          ＋</button>
      </div>
      <div v-for="(file, idx) in drive.files" :key="file.id" class="file-item"
        :class="{ active: activeFile?.id === file.id, 'is-renaming': renamingId === file.id }"
        @click="handleFileClick(file)">
        <span class="file-episode">{{ idx + 1 }}화</span>
        <!-- 인라인 파일명 수정 -->
        <input v-if="renamingId === file.id" :ref="el => { if (el) renameInputRef = el }" v-model="renameDraft"
          class="file-rename-input" @click.stop @keyup.enter="commitRename(file)" @keyup.esc="cancelRename"
          @blur="commitRename(file)" />
        <span v-else class="file-name">{{ displayName(file.name) }}</span>
        <button class="btn-icon file-rename" @click.stop="startRename(file)" title="파일명 수정">✎</button>
        <button class="btn-icon file-delete" @click.stop="confirmDelete(file)" :disabled="isDeletingId === file.id"
          title="삭제">
          <span v-if="isDeletingId === file.id" class="spin" style="font-size:10px">⟳</span>
          <span v-else>✕</span>
        </button>
      </div>
    </div>

    <!-- 이전/다음 편 네비게이션 -->
    <div class="sidebar-nav" v-if="activeFile && drive.files.length > 1">
      <button class="btn btn-ghost nav-btn" @click="prevEpisode" :disabled="currentIdx <= 0 || isLocked">← 이전 편</button>
      <button class="btn btn-ghost nav-btn" @click="nextEpisode"
        :disabled="currentIdx >= drive.files.length - 1 || isLocked">다음 편 →</button>
    </div>

    <!-- 하단 유저 바 -->
    <div class="sidebar-footer" v-if="auth.userProfile">
      <!-- 유저 메뉴 팝업 -->
      <div class="user-menu-popup" v-if="showUserMenu">
        <button class="user-menu-item" @click="emit('open-logs'); showUserMenu = false">
          <span>📊</span> 통계/이력
        </button>
        <button class="user-menu-item" @click="emit('open-settings'); showUserMenu = false">
          <span>⚙</span> 설정
        </button>
        <div class="user-menu-divider"></div>
        <button class="user-menu-item danger" @click="showLogoutModal = true; showUserMenu = false">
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
    </div>
  </aside>

  <!-- 새 소설 모달 -->
  <div class="modal-backdrop" v-if="showNewNovelModal" @click.self="showNewNovelModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">새 소설 만들기</span>
        <button class="btn-icon" @click="showNewNovelModal = false">✕</button>
      </div>
      <input v-model="newNovelName" class="input" placeholder="소설 제목 (예: 환생소설, 판타지물)" @keyup.enter="createNovel" />
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showNewNovelModal = false" :disabled="drive.isLoading">취소</button>
        <button class="btn btn-primary" @click="createNovel" :disabled="!newNovelName.trim() || drive.isLoading">
          <span v-if="drive.isLoading">생성 중...</span>
          <span v-else>만들기</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 새 화 모달 -->
  <div class="modal-backdrop" v-if="showNewFileModal" @click.self="showNewFileModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">새 화 추가 — {{ drive.currentNovel?.name }}</span>
        <button class="btn-icon" @click="showNewFileModal = false">✕</button>
      </div>
      <input v-model="newFileName" class="input" placeholder="파일명 (예: 001_1화, 002_2화-만남)" @keyup.enter="createFile" />
      <p style="font-size:12px;color:var(--text-muted);margin-top:8px">💡 앞에 번호를 붙이면 정렬이 편합니다: <code>001_1화</code></p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showNewFileModal = false" :disabled="isCreating">취소</button>
        <button class="btn btn-primary" @click="createFile" :disabled="!newFileName.trim() || isCreating">
          <span v-if="isCreating" class="spin">⟳</span>
          <span v-else>만들기</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 화 삭제 확인 -->
  <div class="modal-backdrop" v-if="deleteTarget" @click.self="deleteTarget = null">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">화 삭제</span>
        <button class="btn-icon" @click="deleteTarget = null">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        <strong style="color:var(--text-primary)">{{ displayName(deleteTarget.name) }}</strong>을(를)<br />
        삭제하면 Google Drive에서도 제거됩니다. 계속할까요?
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="deleteTarget = null" :disabled="!!isDeletingId">취소</button>
        <button class="btn btn-danger" @click="doDelete" :disabled="!!isDeletingId">
          <span v-if="isDeletingId" class="spin">⟳</span>
          <span v-else>삭제</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 소설 삭제 확인 -->
  <div class="modal-backdrop" v-if="deleteNovelTarget" @click.self="deleteNovelTarget = null">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">⚠️ 소설 삭제</span>
        <button class="btn-icon" @click="deleteNovelTarget = null">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        <strong style="color:var(--text-primary)">{{ deleteNovelTarget?.name }}</strong> 폴더와<br />
        <span style="color:var(--danger)">안에 있는 모든 화 파일이 삭제됩니다.</span><br />
        정말 삭제하시겠습니까?
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="deleteNovelTarget = null" :disabled="!!isDeletingId">취소</button>
        <button class="btn btn-danger" @click="doDeleteNovel" :disabled="!!isDeletingId">
          <span v-if="isDeletingId" class="spin">⟳</span>
          <span v-else>완전 삭제</span>
        </button>
      </div>
    </div>
  </div>



  <!-- 로그아웃 확인 -->
  <div class="modal-backdrop" v-if="showLogoutModal" @click.self="showLogoutModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">로그아웃</span>
        <button class="btn-icon" @click="showLogoutModal = false">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        로그아웃 하시겠습니까?<br />
        <span style="font-size:12px;color:var(--text-muted)">저장되지 않은 내용은 로컬에 보관됩니다.</span>
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showLogoutModal = false">취소</button>
        <button class="btn btn-danger" @click="doLogout">로그아웃</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useDriveStore } from '../stores/drive'
import { useEditorStore } from '../stores/editor'
import { usePaneStore } from '../stores/pane'

const emit = defineEmits(['open-settings', 'open-logs'])
const auth = useAuthStore()
const drive = useDriveStore()
const editor = useEditorStore()
const pane = usePaneStore()

// 로딩 중이면 조작 잠금
const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles)

const showNewNovelModal = ref(false)
const showNewFileModal = ref(false)
const showLogoutModal = ref(false)
const showNovelDropdown = ref(false)
const showUserMenu = ref(false)
const newNovelName = ref('')
const newFileName = ref('')
const deleteTarget = ref(null)
const deleteNovelTarget = ref(null)
const dropdownRef = ref(null)
const userMenuRef = ref(null)
const isCreating = ref(false)  // 새 파일/소설 생성 중 이중 클릭 방지
const isDeletingId = ref(null) // 삭제 중인 파일 ID

// 드롭다운 외부 클릭 시 닫기
function handleOutsideClick(e) {
  if (dropdownRef.value && !dropdownRef.value.contains(e.target)) {
    showNovelDropdown.value = false
  }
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

async function selectNovel(novel) {
  showNovelDropdown.value = false
  await drive.selectNovel(novel)
  pane.leftPane.currentFile = null
  pane.leftPane.content = ''
  pane.rightPane.currentFile = null
  pane.rightPane.content = ''
}

async function handleFileClick(file) {
  if (isLocked.value) return
  if (renamingId.value === file.id) return
  await pane.openInActive(file)
}

async function openFile(file) { await handleFileClick(file) }

// ─── 파일명 인라인 수정 ───
const renamingId = ref(null)
const renameDraft = ref('')
let renameInputRef = null

function startRename(file) {
  if (isLocked.value) return
  renamingId.value = file.id
  renameDraft.value = displayName(file.name)
  nextTick(() => renameInputRef?.select())
}

async function commitRename(file) {
  if (renamingId.value !== file.id) return
  renamingId.value = null
  const newName = renameDraft.value.trim()
  if (!newName || newName === displayName(file.name)) return
  await drive.renameFile(file.id, newName)
  // 현재 열린 파일이면 패널의 currentFile.name도 갱신
  const updatedName = newName.endsWith('.md') ? newName : newName + '.md'
  if (pane.leftPane.currentFile?.id === file.id) {
    pane.leftPane.currentFile = { ...pane.leftPane.currentFile, name: updatedName }
  }
  if (pane.rightPane.currentFile?.id === file.id) {
    pane.rightPane.currentFile = { ...pane.rightPane.currentFile, name: updatedName }
  }
}

function cancelRename() { renamingId.value = null }

async function refreshAll() { await drive.listNovels() }

async function prevEpisode() {
  if (currentIdx.value > 0) await openFile(drive.files[currentIdx.value - 1])
}
async function nextEpisode() {
  if (currentIdx.value < drive.files.length - 1) await openFile(drive.files[currentIdx.value + 1])
}

async function createNovel() {
  if (!newNovelName.value.trim()) return
  try {
    drive.isLoading = true
    const novel = await drive.createNovel(newNovelName.value.trim())
    newNovelName.value = ''
    showNewNovelModal.value = false
    const created = drive.novels.find(n => n.id === novel.id)
    if (created) await selectNovel(created)
  } catch (error) {
    console.error('Error creating novel:', error)
  } finally {
    drive.isLoading = false
  }
}

async function createFile() {
  if (!newFileName.value.trim() || isCreating.value) return
  isCreating.value = true
  try {
    const file = await drive.createFile(newFileName.value.trim())
    newFileName.value = ''
    showNewFileModal.value = false
    const created = drive.files.find(f => f.id === file.id)
    if (created) await openFile(created)
  } finally {
    isCreating.value = false
  }
}

function confirmDelete(file) { deleteTarget.value = file }
async function doDelete() {
  const target = deleteTarget.value
  if (!target || isDeletingId.value) return
  isDeletingId.value = target.id
  try {
    await drive.deleteFile(target.id)
    // 삭제된 파일이 현재 열린 파일이면 패널 상태 초기화
    if (pane.leftPane.currentFile?.id === target.id) {
      pane.leftPane.currentFile = null
      pane.leftPane.content = ''
    }
    if (pane.rightPane.currentFile?.id === target.id) {
      pane.rightPane.currentFile = null
      pane.rightPane.content = ''
    }
  } finally {
    isDeletingId.value = null
    deleteTarget.value = null
  }
}

function confirmDeleteNovel(novel) { deleteNovelTarget.value = novel }
async function doDeleteNovel() {
  await drive.deleteNovel(deleteNovelTarget.value.id)
  // 열린 파일 패널 상태 초기화
  pane.leftPane.currentFile = null
  pane.leftPane.content = ''
  pane.rightPane.currentFile = null
  pane.rightPane.content = ''

  deleteNovelTarget.value = null

  // 남은 소설로 자동 전환
  if (drive.novels.length > 0) await selectNovel(drive.novels[0])
}

function doLogout() {
  showLogoutModal.value = false
  auth.logout()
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

.sidebar.collapsed {
  width: 0;
  min-width: 0;
  opacity: 0;
  pointer-events: none;
}

.sidebar.is-loading .novel-selector,
.sidebar.is-loading .sidebar-files,
.sidebar.is-loading .sidebar-nav,
.sidebar.is-loading .chapter-header button {
  pointer-events: none;
  opacity: 0.6;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 14px;
  border-bottom: 1px solid var(--border-soft);
  height: var(--header-h);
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

/* ─── 소설 선택 드롭다운 ─── */
.novel-selector {
  position: relative;
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.novel-selector-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px 4px 0;
}

.novel-dropdown {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  cursor: pointer;
  transition: background var(--transition);
  border-radius: var(--radius-sm);
}

.novel-dropdown:hover {
  background: var(--bg-hover);
}

.novel-current-icon {
  font-size: 14px;
}

.novel-current-name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.novel-arrow {
  font-size: 10px;
  color: var(--text-muted);
}

.novel-delete-btn {
  color: var(--danger);
  opacity: 0.5;
  font-size: 11px;
}

.novel-delete-btn:hover {
  opacity: 1;
}

.novel-dropdown-list {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  z-index: 100;
  box-shadow: var(--shadow);
  max-height: 200px;
  overflow-y: auto;
  animation: slideUp 0.15s ease;
}

.novel-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: background var(--transition);
  color: var(--text-secondary);
}

.novel-option:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.novel-option.active {
  color: var(--accent-soft);
  font-weight: 600;
}

.novel-check {
  margin-left: auto;
  color: var(--success);
}

.sidebar-empty-novels {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

/* ─── 화 목록 헤더 ─── */
.chapter-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.chapter-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.chapter-actions {
  display: flex;
  gap: 2px;
}

.split-active {
  color: var(--accent) !important;
}

@media (max-width: 768px) {
  .split-pane-btn {
    display: none !important;
  }
}

.sidebar-files {
  font-size: calc(14px * var(--font-size-ratio) / 100);
  font-family: var(--font-family-prose);
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;
}

.sidebar-loading,
.sidebar-empty {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-muted);
  font-size: 1em;
  line-height: 1.8;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 0.3em;
  padding: 0.3em 1em;
  cursor: pointer;
  transition: background var(--transition);
  position: relative;
}

.file-item:hover {
  background: var(--bg-hover);
}

.file-item.active {
  background: var(--accent-glow);
  border-right: 2px solid var(--accent);
}

.file-episode {
  font-size: 0.85em;
  color: var(--accent-soft);
  font-weight: 600;
  min-width: 28px;
}

.file-name {
  flex: 1;
  font-size: 1em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-item.active .file-name {
  font-weight: 500;
}

.file-delete {
  opacity: 0;
  font-size: 11px;
  color: var(--danger);
  transition: opacity var(--transition);
}

.file-item:hover .file-delete {
  opacity: 0.7;
}

.file-delete:hover {
  opacity: 1 !important;
}

.file-rename {
  opacity: 0;
  font-size: 12px;
  color: var(--text-muted);
  transition: opacity var(--transition);
}

.file-item:hover .file-rename {
  opacity: 0.6;
}

.file-rename:hover {
  opacity: 1 !important;
  color: var(--accent-soft);
}

.file-rename-input {
  flex: 1;
  background: var(--bg-base);
  border: 1px solid var(--accent);
  border-radius: 3px;
  color: var(--text-primary);
  font-size: 1em;
  padding: 1px 5px;
  outline: none;
  min-width: 0;
  font-family: inherit;
}


.sidebar-nav {
  display: flex;
  padding: 10px;
  gap: 6px;
  border-top: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.nav-btn {
  flex: 1;
  justify-content: center;
  padding: 8px 4px;
  font-size: 12px;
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
</style>
