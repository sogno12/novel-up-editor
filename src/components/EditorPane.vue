<template>
  <div class="editor-pane" :class="{ 'is-loading': isLocked, 'is-active': isActive }"
    @click.capture="$emit('activate')">
    <!-- 파일 로딩 오버레이 -->
    <div class="loading-overlay" v-if="pane.isLoadingFile">
      <span class="spin loading-icon">⟳</span>
      <span class="loading-text">불러오는 중...</span>
    </div>

    <!-- Toolbar -->
    <div class="pane-toolbar" v-if="pane.currentFile">
      <!-- 분할 모드: 활성 배지 (툰바 안의 chip) -->
      <span v-if="splitMode" class="pane-badge-chip" :class="isActive ? 'badge-active' : 'badge-idle'">
        {{ isActive ? '✏' : '○' }}
      </span>

      <!-- 모바일 헤더 햄버거 버튼 -->
      <button v-if="storePane.isMobile && !storePane.isSidebarOpen" class="btn-icon mobile-menu-btn"
        @click="storePane.toggleSidebar()" title="메뉴 열기">
        ☰
      </button>

      <!-- 파일명 인라인 수정 -->
      <template v-if="editingTitle">
        <input ref="titleInputRef" v-model="titleDraft" class="title-input" @keyup.enter="commitTitle"
          @keyup.esc="cancelTitle" @blur="commitTitle" :disabled="isLocked" />
      </template>
      <span v-else class="pane-title" @click="startEditTitle" title="클릭하여 파일명 수정">
        {{ displayName(pane.currentFile.name) }}
        <span v-if="pane.isDirty" class="dirty-dot" title="미저장">●</span>
      </span>
      <button class="btn-icon file-close-btn" @click.stop="closeFile" title="파일 닫기" :disabled="isLocked">✕</button>

      <div class="pane-toolbar-spacer"></div>

      <!-- 패널 개별 설정: 텍스트 옵션 드롭다운 -->
      <div class="text-options-wrapper" ref="textMenuWrapperRef">
        <button class="btn-icon text-options-btn" @click="showTextMenu = !showTextMenu" title="텍스트 설정"
          :disabled="isLocked">
          Aa
        </button>

        <!-- 텍스트 설정 드롭다운 팝업 -->
        <div v-if="showTextMenu" class="text-options-menu">
          <!-- 글꼴 -->
          <div class="menu-row">
            <span class="menu-label">글꼴</span>
            <select :value="pane.fontFamily" @change="pane.setFont($event.target.value)" class="select-font">
              <option value="outfit">아웃핏</option>
              <option value="serif">명조</option>
              <option value="sans">고딕</option>
              <option value="batang">바탕</option>
              <option value="nanum">나눔</option>
            </select>
          </div>

          <!-- 글자 크기 -->
          <div class="menu-row">
            <span class="menu-label">크기</span>
            <div class="control-group">
              <button class="btn-icon size-btn" @click="pane.setFontSize(Math.max(50, pane.fontSize - 5))"
                title="작게">-</button>
              <span class="size-val">{{ pane.fontSize }}%</span>
              <button class="btn-icon size-btn" @click="pane.setFontSize(Math.min(200, pane.fontSize + 5))"
                title="크게">+</button>
            </div>
          </div>

          <!-- 줄 간격 -->
          <div class="menu-row">
            <span class="menu-label">줄 간격</span>
            <div class="control-group">
              <button class="btn-icon size-btn"
                @click="pane.lineHeight = Math.max(1.0, (Number(pane.lineHeight) - 0.1)).toFixed(1)"
                title="좁게">-</button>
              <span class="size-val">{{ Number(pane.lineHeight).toFixed(1) }}x</span>
              <button class="btn-icon size-btn"
                @click="pane.lineHeight = Math.min(3.0, (Number(pane.lineHeight) + 0.1)).toFixed(1)"
                title="넓게">+</button>
            </div>
          </div>

          <!-- 문단 간격 (엔터 간격) -->
          <div class="menu-row">
            <span class="menu-label">문단 간격</span>
            <div class="control-group">
              <button class="btn-icon size-btn" @click="pane.paragraphSpacing = Math.max(0, pane.paragraphSpacing - 10)"
                title="좁게">-</button>
              <span class="size-val">{{ pane.paragraphSpacing }}%</span>
              <button class="btn-icon size-btn"
                @click="pane.paragraphSpacing = Math.min(300, pane.paragraphSpacing + 10)" title="넓게">+</button>
            </div>
          </div>

          <!-- 페이지 좌우 여백 -->
          <div class="menu-row">
            <span class="menu-label">좌우 여백</span>
            <div class="control-group">
              <button class="btn-icon size-btn" @click="pane.editorPadding = Math.max(0, pane.editorPadding - 5)"
                title="적게">-</button>
              <span class="size-val">{{ pane.editorPadding }}px</span>
              <button class="btn-icon size-btn" @click="pane.editorPadding = Math.min(100, pane.editorPadding + 5)"
                title="많게">+</button>
            </div>
          </div>

          <!-- 정렬 -->
          <div class="menu-row">
            <span class="menu-label">정렬</span>
            <div class="control-group align-group">
              <button class="btn-icon align-opt" :class="{ active: pane.editorAlign === 'left' }"
                @click="pane.setEditorAlign('left')" title="좌측">🄻</button>
              <button class="btn-icon align-opt" :class="{ active: pane.editorAlign === 'center' }"
                @click="pane.setEditorAlign('center')" title="중앙">≡</button>
              <button class="btn-icon align-opt" :class="{ active: pane.editorAlign === 'right' }"
                @click="pane.setEditorAlign('right')" title="우측">🄹</button>
            </div>
          </div>
        </div>
      </div>

      <button v-if="pane.currentFile && auth.isLoggedIn && pane.currentFile.syncStatus !== 'synced'"
        class="btn btn-secondary sync-pane-btn" @click="triggerSyncAction"
        :title="getSyncTitle(pane.currentFile.syncStatus)">
        {{ getSyncIcon(pane.currentFile.syncStatus) }}
      </button>

      <button class="btn btn-primary save-btn" @click="pane.saveFile()"
        :disabled="!pane.currentFile || pane.saveStatus === 'saving' || isLocked"
        :class="{ 'is-saving': pane.saveStatus === 'saving' }">
        <span v-if="pane.saveStatus === 'saving'" class="spin save-spin">⟳</span>
        <span v-else>💾</span>
        <span class="save-label">{{ pane.saveStatus === 'saving' ? '저장 중' : '저장' }}</span>
      </button>

      <!-- 분할 닫기 버튼 -->
      <button v-if="splitMode && closable" class="btn-icon close-btn" @click.stop="$emit('close')"
        title="패널 닫기">✕</button>
    </div>

    <!-- 파일 없을 때 빈 상태 -->
    <div class="pane-empty" v-if="!pane.currentFile">
      <button v-if="storePane.isMobile && !storePane.isSidebarOpen" class="btn-icon ghost-menu-btn"
        @click="storePane.toggleSidebar()" title="메뉴 열기">
        ☰
      </button>
      <div class="empty-icon">📄</div>
      <p class="empty-hint">사이드바에서 파일을 선택하세요<br /><span class="badge-idle-hint">← 이 패널이 활성 상태일 때</span></p>
    </div>

    <!-- Editor Area -->
    <div v-else class="pane-scroll" :style="{
      '--pane-font': fontVar,
      '--pane-size-ratio': pane.fontSize,
      '--pane-line-height': pane.lineHeight,
      '--pane-padding-x': pane.editorPadding + 'px',
      '--pane-p-margin': pane.paragraphSpacing
    }" @keydown.ctrl.s.prevent="pane.saveFile()" @keydown.meta.s.prevent="pane.saveFile()">
      <div class="pane-inner" :class="`align-${pane.editorAlign}`">
        <editor-content :editor="tiptap" class="pane-content" />
      </div>
    </div>

    <!-- 패널 하단 글자수 -->
    <div class="status-bar" v-if="pane.currentFile">
      <!-- Save status -->
      <div class="status-item" :class="'status-' + pane.saveStatus">
        <span v-if="pane.saveStatus === 'saving'" class="spin">⟳</span>
        <span class="status-dot" v-else></span>
        {{ statusLabel }}
        <span v-if="pane.saveStatus === 'saved' && pane.lastSaved" class="save-time">
          {{ formatTime(pane.lastSaved) }}
        </span>
      </div>

      <div class="status-spacer"></div>

      <!-- Draft/Revision Toggle -->
      <div class="status-item">
        <button class="mode-toggle-btn" :class="{ 'is-revise': currentSession.writingType === 'revision' }"
          @click="toggleWritingType" :title="currentSession.writingType === 'draft' ? '현재: 초고 작성 중' : '현재: 퇴고 중'">
          {{ currentSession.writingType === 'draft' ? '✏️' : '✂️' }} <span class="desktop-only"
            style="margin-left:2px;">{{
              currentSession.writingType === 'draft' ? '초고 모드' : '퇴고 모드' }}</span>
        </button>
      </div>
      <div class="status-divider">|</div>

      <!-- Character counts -->
      <div class="status-item">
        <span class="desktop-only text-muted" style="margin-right:4px;">공백 포함</span><strong>{{
          charCount.toLocaleString()
        }}</strong>자
      </div>
      <div class="status-divider">|</div>
      <div class="status-item">
        <span class="desktop-only text-muted" style="margin-right:4px;">공백 제외</span><strong>{{
          charCountNoSpace.toLocaleString() }}</strong>자
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import CharacterCount from '@tiptap/extension-character-count'
import { useAuthStore } from '../stores/auth'
import { useDriveStore } from '../stores/drive'
import { useLogStore } from '../stores/logStore'
import { useAlertStore } from '../stores/alertStore'
import { usePaneStore } from '../stores/pane'

const props = defineProps({
  pane: { type: Object, required: true },
  isActive: { type: Boolean, default: false },
  splitMode: { type: Boolean, default: false },
  closable: { type: Boolean, default: false },
})
const emit = defineEmits(['activate', 'close'])

const auth = useAuthStore()
const drive = useDriveStore()
const logStore = useLogStore()
const alertStore = useAlertStore()
const storePane = usePaneStore()
const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles || props.pane.isLoadingFile)

// 드롭다운 메뉴 밖 클릭 감지 핸들러
const showTextMenu = ref(false)
const textMenuWrapperRef = ref(null)

function handleOutsideClick(e) {
  if (showTextMenu.value && textMenuWrapperRef.value && !textMenuWrapperRef.value.contains(e.target)) {
    showTextMenu.value = false
  }
}
onMounted(() => document.addEventListener('mousedown', handleOutsideClick))
onBeforeUnmount(() => document.removeEventListener('mousedown', handleOutsideClick))

// ─── 파일명 인라인 수정 ───
const editingTitle = ref(false)
const titleDraft = ref('')
const titleInputRef = ref(null)

function startEditTitle() {
  if (isLocked.value) return
  titleDraft.value = displayName(props.pane.currentFile.name)
  editingTitle.value = true
  nextTick(() => titleInputRef.value?.select())
}
async function commitTitle() {
  if (!editingTitle.value) return
  editingTitle.value = false
  const newName = titleDraft.value.trim()
  if (!newName || newName === displayName(props.pane.currentFile.name)) return
  await drive.renameFile(props.pane.currentFile.id, newName)
  props.pane.currentFile = { ...props.pane.currentFile, name: newName.endsWith('.md') ? newName : newName + '.md' }
}
function cancelTitle() { editingTitle.value = false }

// ─── 파일 닫기 ───
function closeFile() {
  if (isLocked.value || !props.pane.currentFile) return
  console.log('closeFile')
  // 변경사항이 있거나(isDirty) 로컬 임시파일이 남아있는 경우 묻기
  if (props.pane.isDirty) {
    console.log('isDirty:', props.pane.isDirty)
    if (!confirm('저장되지 않은 변경사항이 있습니다. 저장하지 않고 닫으시겠습니까?')) {
      return
    }
  } else {
    // isDirty가 false여도 업데이트 직전의 임시 파일이 남아있을 수 있음
    const tempStr = localStorage.getItem(`novel_temp_${props.pane.currentFile.id}`)
    if (tempStr) {
      console.log('tempStr:', tempStr)
      if (!confirm('저장하지 않은 (임시본) 내용이 있을 수 있습니다. 정말 닫으시겠습니까?')) {
        return
      }
    }
  }

  // 닫기로 결정했으면 해당 파일의 Temp 저장소도 깨끗하게 비워주기
  localStorage.removeItem(`novel_temp_${props.pane.currentFile.id}`)

  props.pane.currentFile = null
  props.pane.content = ''
}

// ─── 정렬 수정 삭제됨 (드롭다운으로 이동) ───

// ─── 동기화 UI 연동 ───
function getSyncIcon(status) {
  if (status === 'local_unsynced') return '☁️⬆️'
  if (status === 'remote_newer') return '☁️⬇️'
  if (status === 'conflict') return '⚠️'
  return ''
}
function getSyncTitle(status) {
  if (status === 'local_unsynced') return '로컬 변경 사항 업로드'
  if (status === 'remote_newer') return '클라우드 새 버전 다운로드'
  if (status === 'conflict') return '동기화 충돌 발생'
  return ''
}
async function triggerSyncAction() {
  if (isLocked.value || !props.pane.currentFile) return
  // Sidebar.js 에 있는 모달을 띄우거나, 간단히 confirm 문을 띄워 여기서 직접 실행할 수도 있음.
  // Sidebar가 떠 있는 데스크탑 환경 고려:
  if (props.pane.currentFile.syncStatus === 'local_unsynced') {
    if (confirm('현재 로컬로 작성된 내용을 구글 드라이브에 안전하게 반영할까요?')) {
      await drive.pushFile(props.pane.currentFile)
    }
  } else if (props.pane.currentFile.syncStatus === 'remote_newer') {
    if (confirm('구글 드라이브에 더 최신 버전이 있습니다. 내려받아 덮어쓰시겠습니까?\n(아직 저장하지 않은 현재 에디터 내용이 지워집니다)')) {
      await drive.pullFile(props.pane.currentFile)
      await props.pane.openFile(props.pane.currentFile)
    }
  } else if (props.pane.currentFile.syncStatus === 'conflict') {
    alertStore.showAlert("충돌이 발생했습니다. 왼쪽 화 목록(사이드바)에서 해당 파일의 동기화 버튼을 눌러 해결해 주세요.", "동기화 충돌")
  }
}

// ─── CSS 폰트 변수 ───
const FONTS = { outfit: "'Outfit', 'Noto Sans KR', sans-serif", serif: "'Noto Serif KR', serif", sans: "'Noto Sans KR', sans-serif", nanum: "'Nanum Myeongjo', serif", batang: "'Batang', 'KoPub Batang', 'Noto Serif KR', serif" }
const fontVar = computed(() => FONTS[props.pane.fontFamily] || FONTS.serif)

// ─── Tiptap ───
const tiptap = useEditor({
  extensions: [StarterKit, CharacterCount],
  content: props.pane.content,
  editorProps: {
    attributes: {
      class: 'prose-editor',
      'data-placeholder': '오늘도 좋은 글을 쓰세요...',
    }
  },
  onUpdate({ editor: e }) {
    props.pane.updateContent(e.getText() ? e.getHTML() : '')
  },
})

watch(isLocked, (locked) => {
  if (tiptap.value) tiptap.value.setEditable(!locked)
})

watch(() => props.pane.content, (val) => {
  if (!tiptap.value) return
  if (tiptap.value.getHTML() === val) return
  tiptap.value.commands.setContent(val || '', false)
})

// ─── 저장 일시 포맷 ───
const lastSavedLabel = computed(() => {
  if (!props.pane.lastSaved) return ''
  const d = new Date(props.pane.lastSaved)
  const MM = String(d.getMonth() + 1).padStart(2, '0')
  const DD = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return ` (${MM}/${DD} ${hh}:${mm})`
})

// ─── 글자수 ───
const charCount = computed(() => {
  const text = (props.pane.content || '').replace(/<[^>]*>/g, '')
  return text.length
})
const charCountNoSpace = computed(() => {
  const text = (props.pane.content || '').replace(/<[^>]*>/g, '').replace(/\s/g, '')
  return text.length
})

// ─── 로그 세션 관리 ───
const currentSession = ref({
  openedAt: null,
  charsBeforeWith: 0,
  charsBeforeWithout: 0,
  writingType: 'draft'
})

function toggleWritingType() {
  currentSession.value.writingType = currentSession.value.writingType === 'draft' ? 'revision' : 'draft'
}

function initSession(content) {
  const text = (content || '').replace(/<[^>]*>/g, '')
  currentSession.value = {
    openedAt: Date.now(),
    charsBeforeWith: text.length,
    charsBeforeWithout: text.replace(/\s/g, '').length,
    writingType: currentSession.value.writingType || 'draft'
  }
}

// 파일이 불려왔을 때 세션 초기화
watch(() => props.pane.isLoadingFile, (isLoading) => {
  if (!isLoading && props.pane.currentFile) {
    initSession(props.pane.content)
  }
})

watch(() => props.pane.currentFile, (newFile, oldFile) => {
  if (newFile && (!oldFile || newFile.id !== oldFile.id) && !props.pane.isLoadingFile) {
    nextTick(() => {
      initSession(props.pane.content)
    })
  }
}, { immediate: true })

// ─── 수정 로그 기록 로직 ───
function generateAndSaveLog(fileInfo, saveType = 'manual') {
  if (!fileInfo || !currentSession.value.openedAt) return

  const savedAt = Date.now()
  const countsAfter = {
    withSpaces: charCount.value,
    withoutSpaces: charCountNoSpace.value
  }

  // 변경된 내용이 1글자도 없다면 로그 기록 무시
  if (currentSession.value.charsBeforeWith === countsAfter.withSpaces &&
    currentSession.value.charsBeforeWithout === countsAfter.withoutSpaces) {
    return
  }

  const diffMs = savedAt - currentSession.value.openedAt
  const defaultWorkMinutes = Math.round(diffMs / 1000 / 60)

  const logEntry = {
    logId: savedAt + '-' + Math.random().toString(36).substr(2, 5),
    novelId: drive.currentNovel?.id || 'unknown',
    novelName: drive.currentNovel?.name || '알 수 없는 소설',
    fileId: fileInfo.id,
    fileName: fileInfo.name,
    writingType: currentSession.value.writingType,
    openedAt: new Date(currentSession.value.openedAt).toISOString(),
    savedAt: new Date(savedAt).toISOString(),
    saveType: saveType,
    workMinutes: defaultWorkMinutes,
    charsBefore: {
      withSpaces: currentSession.value.charsBeforeWith,
      withoutSpaces: currentSession.value.charsBeforeWithout
    },
    charsAfter: {
      withSpaces: countsAfter.withSpaces,
      withoutSpaces: countsAfter.withoutSpaces
    }
  }

  logStore.addLog(logEntry)
  console.log('📝 새 로그 기록 완료:', logEntry)

  // 다음 저장을 위해 기준점(openedAt, 글자수)을 현재 상태로 리셋
  currentSession.value.openedAt = savedAt
  currentSession.value.charsBeforeWith = countsAfter.withSpaces
  currentSession.value.charsBeforeWithout = countsAfter.withoutSpaces
}

// 저장이 완료(saving -> saved)되었을 때 로그 생성
watch(() => props.pane.saveStatus, (newStatus, oldStatus) => {
  if (newStatus === 'saved' && oldStatus === 'saving') {
    generateAndSaveLog(props.pane.currentFile, props.pane.lastSaveType)
  }
})

const statusLabel = computed(() => ({
  saved: '로컬에 저장됨 ✓',
  saving: '로컬 저장 중...',
  unsaved: '미저장 변경사항',
  error: '로컬 저장 실패 ✗',
}[props.pane.saveStatus] || ''))

function formatTime(date) {
  if (!date) return ''
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function displayName(name) { return name?.replace(/\.md$/, '') || '' }
onBeforeUnmount(() => { tiptap.value?.destroy() })
</script>

<style scoped>
.editor-pane {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  position: relative;
  transition: opacity var(--transition), box-shadow 0.2s;
  border-right: 1px solid var(--border-soft);
}

.editor-pane:last-child {
  border-right: none;
}

/* 활성 패널 강조 테두리 */
.editor-pane.is-active {
  box-shadow: inset 0 0 0 2px var(--accent);
}

.editor-pane.is-loading {
  pointer-events: none;
  opacity: 0.5;
}

/* 로딩 오버레이 */
.loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(1px);
}

.loading-icon {
  font-size: 28px;
  color: var(--accent-soft);
}

.loading-text {
  font-size: 13px;
  color: var(--accent-soft);
  font-weight: 500;
}

/* 툴바 안 활성 배지 chip */
.pane-badge-chip {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 8px;
  flex-shrink: 0;
  white-space: nowrap;
}

.badge-active {
  background: var(--accent);
  color: #fff;
}

.badge-idle {
  background: var(--bg-hover);
  color: var(--text-muted);
}

/* 패널 툴바 */
.pane-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  height: 44px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-surface);
  flex-shrink: 0;
}

.mobile-menu-btn {
  font-size: 18px;
  color: var(--text-primary);
  margin-right: 4px;
}

@media (max-width: 768px) {
  .desktop-only {
    display: none !important;
  }
}

.pane-title {
  font-size: 13px;
  font-weight: 500;
  font-family: 'Noto Serif KR', serif;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 180px;
  cursor: pointer;
  padding: 2px 5px;
  border-radius: 3px;
  transition: background var(--transition);
}

.pane-title:hover {
  background: var(--bg-hover);
}

.dirty-dot {
  color: var(--warning);
  font-size: 8px;
  vertical-align: super;
  margin-left: 2px;
}

.file-close-btn {
  font-size: 11px;
  color: var(--text-muted);
  padding: 4px;
  margin-left: 2px;
  flex-shrink: 0;
}

.file-close-btn:hover {
  color: var(--danger);
}

.title-input {
  font-size: 13px;
  font-family: 'Noto Serif KR', serif;
  color: var(--text-primary);
  background: var(--bg-base);
  border: 1px solid var(--accent);
  border-radius: 3px;
  padding: 2px 6px;
  outline: none;
  width: 160px;
}

.pane-toolbar-spacer {
  flex: 1;
}

/* 텍스트 옵션 드롭다운 메뉴 */
.text-options-wrapper {
  position: relative;
}

.text-options-btn {
  font-size: 14px;
  font-weight: 600;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: 1px solid transparent;
}

.text-options-btn:hover {
  background: var(--bg-hover);
  border-color: var(--border-soft);
}

.text-options-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 4px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-lg);
  padding: 12px;
  width: 220px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 12px;
  animation: slideUp 0.15s ease-out;
}

.menu-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.menu-label {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 500;
}

.control-group {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-base);
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  padding: 2px;
}

.align-group {
  gap: 2px;
}

.align-opt {
  font-size: 14px;
  width: 24px;
  height: 24px;
  color: var(--text-muted);
}

.align-opt.active {
  background: var(--bg-surface);
  color: var(--text-primary);
  border-radius: 3px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}

.select-font {
  padding: 4px 8px;
  font-size: 12px;
  border: 1px solid var(--border-soft);
  background: var(--bg-base);
  color: var(--text-primary);
  border-radius: 4px;
  cursor: pointer;
  outline: none;
  width: 100px;
}

.size-btn {
  font-size: 12px;
  width: 22px;
  height: 22px;
  border-radius: 3px;
}

.size-btn:hover {
  background: var(--bg-surface);
}

.size-val {
  font-size: 11px;
  color: var(--text-primary);
  min-width: 32px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.save-btn {
  padding: 5px 10px;
  font-size: 12px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 64px;
  justify-content: center;
}

.save-btn.is-saving {
  opacity: 0.85;
}

.save-spin {
  font-size: 14px;
}

.save-label {
  font-size: 12px;
}

.close-btn {
  color: var(--text-muted);
  margin-left: 4px;
  flex-shrink: 0;
}

.close-btn:hover {
  color: var(--danger);
}

.sync-pane-btn {
  padding: 5px 8px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  background-color: var(--bg-hover);
  color: var(--text-primary);
  border: 1px solid var(--border);
}

.sync-pane-btn:hover {
  background-color: var(--bg-surface);
  border-color: var(--accent);
}

/* 빈 상태 */
.pane-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 40px;
  opacity: 0.4;
}

.ghost-menu-btn {
  position: absolute;
  top: 16px;
  left: 16px;
  font-size: 24px;
  color: var(--text-primary);
  background: var(--bg-hover);
  border: 1px solid var(--border-soft);
  border-radius: 8px;
  padding: 6px 10px;
  z-index: 50;
  backdrop-filter: blur(4px);
}

.ghost-menu-btn:hover {
  background: var(--bg-surface);
  border-color: var(--accent);
}

.empty-hint {
  font-size: 13px;
  text-align: center;
  line-height: 1.8;
  color: var(--text-secondary);
}

.badge-idle-hint {
  font-size: 11px;
  color: var(--text-muted);
}

/* 에디터 스크롤 */
.pane-scroll {
  flex: 1;
  overflow-y: auto;
  display: flex;
  --pane-font: 'Noto Serif KR', serif;
  --pane-size-ratio: 100;
  --pane-line-height: 2.0;
  --pane-padding-x: 20px;
  --pane-p-margin: 100;
}

.pane-inner {
  width: 100%;
  max-width: var(--editor-max-width, 720px);
  padding: 0 var(--pane-padding-x) 80px;
  transition: padding var(--transition);
}

.pane-inner.align-center {
  margin: 0 auto;
}

.pane-inner.align-left {
  margin-left: 0;
  margin-right: auto;
}

.pane-inner.align-right {
  margin-left: auto;
  margin-right: 0;
}

/* 패널 고유 폰트/글자크기 적용 */
.pane-content :deep(.ProseMirror) {
  font-family: var(--pane-font);
  font-size: calc(17px * var(--pane-size-ratio) / 100);
  line-height: var(--pane-line-height);
  outline: none;
  transition: font-size var(--transition), line-height var(--transition);
}

.pane-content :deep(.ProseMirror p) {
  margin: calc(1em * var(--pane-line-height) * var(--pane-p-margin) / 100) 0;
  transition: margin var(--transition);
}

/* 제목 등 다른 블록에도 적용을 원한다면 추가 가능 (지금은 단락 p태그 위주) */
.status-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: var(--statusbar-h);
  padding: 0 12px;
  background: var(--bg-surface);
  border-top: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.status-spacer {
  flex: 1;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 5px;
}

.status-divider {
  color: var(--border);
}

.save-time {
  font-size: 11px;
  color: var(--text-muted);
  opacity: 0.7;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.status-saved {
  color: var(--success);
}

.status-saving {
  color: var(--accent-soft);
}

.status-unsaved {
  color: var(--warning);
}

.status-error {
  color: var(--danger);
}

.mode-toggle-btn {
  background: var(--bg-hover);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 2px 8px;
  font-size: 11px;
  color: var(--text-primary);
  cursor: pointer;
  transition: all var(--transition);
  display: flex;
  align-items: center;
  gap: 4px;
}

.mode-toggle-btn:hover {
  background: var(--bg-surface);
  border-color: var(--accent);
}

.mode-toggle-btn.is-revise {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: var(--accent);
}
</style>
