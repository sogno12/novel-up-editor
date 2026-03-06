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
      <!-- 분할 모드: 활성 배지 -->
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


      <!-- 편집 / 읽기 모드 토글 -->
      <button class="btn-icon preview-toggle-btn" @click="togglePreview" :title="isPreview ? '편집 모드로' : '읽기 모드로'"
        :disabled="isLocked">
        {{ isPreview ? '✏️' : '📖' }}
      </button>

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

          <!-- 문단 간격 (읽기 모드 전용) -->
          <div class="menu-row">
            <span class="menu-label">문단 간격 <small class="label-hint">읽기</small></span>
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

      <button v-if="pane.currentFile && auth.isLoggedIn && pane.currentFile.syncStatus !== syncStatus.synced"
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

      <!-- MD 복사 버튼 -->
      <button class="btn-icon copy-btn" @click="copyMarkdown" :title="copyState === 'copied' ? '복사됨!' : 'MD 전체 복사'"
        :disabled="isLocked">
        <span class="copy-btn-inner" :class="{ 'is-copied': copyState === 'copied' }">
          {{ copyState === 'copied' ? '✅' : '📋' }}
        </span>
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
    <div v-else class="pane-scroll" ref="scrollRef" :style="{
      '--pane-font': fontVar,
      '--pane-size-ratio': pane.fontSize,
      '--pane-line-height': pane.lineHeight,
      '--pane-padding-x': pane.editorPadding + 'px',
      '--pane-p-margin': pane.paragraphSpacing
    }" @keydown.ctrl.s.prevent="pane.saveFile()" @keydown.meta.s.prevent="pane.saveFile()" @scroll.passive="onScroll">
      <div class="pane-inner" :class="`align-${pane.editorAlign}`">

        <!-- 읽기 모드: marked HTML 렌더링 -->
        <div v-if="isPreview" class="preview-content pane-content" v-html="renderedHtml">
        </div>

        <!-- 편집 모드: MD 텍스트 textarea -->
        <textarea v-else ref="textareaRef" class="md-textarea pane-content" :value="pane.content" :disabled="isLocked"
          placeholder="읽고 싶은 책이 있는데 아직 쓰여지지 않았다면, 당신이 써야 한다..." @input="onInput" spellcheck="false"></textarea>
      </div>
    </div>

    <!-- 스크롤 플로팅 버튼 (에디터 팜에 절대 위치) -->
    <div class="scroll-float-btns" v-if="pane.currentFile">
      <button class="scroll-float-btn" @click="scrollToTop" :disabled="!showScrollTop" title="맨 위로">↑</button>
      <button class="scroll-float-btn" @click="scrollToBottom" :disabled="!showScrollBottom" title="맨 아래로">↓</button>
    </div>

    <!-- 다음 편 이동 배너 -->
    <Transition name="next-banner">
      <div v-if="showNextBanner && nextFile" class="next-episode-banner">
        <div class="next-banner-label">다음 편 → <strong>{{ displayName(nextFile.name) }}</strong></div>
        <div class="next-banner-actions">
          <button v-if="pane.isDirty" class="next-btn save" @click="goToNextEpisode(true)">💾 저장 후 이동</button>
          <button class="next-btn move" @click="goToNextEpisode(false)">이동</button>
          <button class="next-btn cancel" @click="showNextBanner = false">취소</button>
        </div>
      </div>
    </Transition>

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
import { marked } from 'marked'
import { useAuthStore } from '../stores/auth'
import { useDriveStore, syncStatus } from '../stores/drive'
import { useLogStore } from '../stores/logStore'
import { useUiStore } from '../stores/uiStore'
import { usePaneStore } from '../stores/pane'

marked.setOptions({ breaks: true, gfm: true })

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
const ui = useUiStore()
const storePane = usePaneStore()
const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles || props.pane.isLoadingFile)

// ─── 드롭다운 메뉴 밖 클릭 감지 ───
const showTextMenu = ref(false)
const textMenuWrapperRef = ref(null)

function handleOutsideClick(e) {
  if (showTextMenu.value && textMenuWrapperRef.value && !textMenuWrapperRef.value.contains(e.target)) {
    showTextMenu.value = false
  }
}
onMounted(() => document.addEventListener('mousedown', handleOutsideClick))
onBeforeUnmount(() => document.removeEventListener('mousedown', handleOutsideClick))

// ─── 스크롤 플로팅 버튼 ───
const showScrollTop = ref(false)
const showScrollBottom = ref(false)

// ─── 다음 편 이동 ───
const showNextBanner = ref(false)
let nextBannerTimer = null

const currentFileIdx = computed(() =>
  drive.files.findIndex(f => f.id === props.pane.currentFile?.id)
)
const nextFile = computed(() => {
  const idx = currentFileIdx.value
  if (idx < 0 || idx >= drive.files.length - 1) return null
  return drive.files[idx + 1]
})

function onScroll() {
  const el = scrollRef.value
  if (!el) return
  const { scrollTop, scrollHeight, clientHeight } = el
  showScrollTop.value = scrollTop > 80
  showScrollBottom.value = scrollTop < scrollHeight - clientHeight - 80

  // 바닥 도달 감지 → 다음 편 배너 표시
  const atBottom = scrollHeight - scrollTop - clientHeight < 30
  if (atBottom && nextFile.value) {
    if (!showNextBanner.value) {
      showNextBanner.value = true
    }
    // 타이머 리셋: 바닥에서 벗어나면 4초 뒤 자동 숨김
    clearTimeout(nextBannerTimer)
  } else if (showNextBanner.value) {
    clearTimeout(nextBannerTimer)
    nextBannerTimer = setTimeout(() => { showNextBanner.value = false }, 4000)
  }
}

async function goToNextEpisode(save = false) {
  if (!nextFile.value) return
  if (save && pane.isDirty) {
    await props.pane.saveFile()
  }
  showNextBanner.value = false
  await storePane.openInActive(nextFile.value)
}

function scrollToTop() {
  scrollRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

function scrollToBottom() {
  const el = scrollRef.value
  if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
}

// ─── 편집 / 읽기 모드 ───
const isPreview = ref(false)
const scrollRef = ref(null)
const textareaRef = ref(null)

const renderedHtml = computed(() => {
  if (!props.pane.content) return ''
  // \n\n(빈 줄, 엔터 두번)마다 non-breaking space 빈 단락을 삽입하여
  // 읽기모드에서 텍스트 편집기와 동일하게 빈 줄 하나로 표시
  const processed = props.pane.content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n\n/g, '\n\n\u00A0\n\n')
  return marked.parse(processed)
})

function togglePreview() {
  const el = scrollRef.value
  const maxScroll = el ? Math.max(1, el.scrollHeight - el.clientHeight) : 1
  const ratio = el ? el.scrollTop / maxScroll : 0

  isPreview.value = !isPreview.value

  nextTick(() => {
    if (!isPreview.value) resizeTextarea()
    // rAF: 브라우저가 레이아웃을 완료한 뒤 % 기반으로 스크롤 복원
    requestAnimationFrame(() => {
      const newEl = scrollRef.value
      if (newEl) {
        const newMax = Math.max(0, newEl.scrollHeight - newEl.clientHeight)
        newEl.scrollTop = ratio * newMax
      }
    })
  })
}

// ─── textarea 입력 처리 ───
function onInput(e) {
  props.pane.updateContent(e.target.value)
  resizeTextarea()
}

// textarea를 내용 높이만큼 자동으로 늘림 → 스크롤은 부모 .pane-scroll이 담당
// iOS: height 리셋 시 textarea가 순간 줄어들며 부모 scrollTop이 0으로 튕기는 것을 방지
function resizeTextarea() {
  const ta = textareaRef.value
  const scrollEl = scrollRef.value
  if (!ta) return

  // 스크롤 위치를 rAF 요청 전에 캡처 (가장 정확)
  const savedTop = scrollEl ? scrollEl.scrollTop : 0

  // 브라우저가 다음 화면을 그리기 직전에 모든 레이아웃 변경을 한 프레임에 묶음
  requestAnimationFrame(() => {
    ta.style.overflow = 'hidden'
    ta.style.height = '0px'
    ta.style.height = ta.scrollHeight + 'px'
    ta.style.overflow = ''
    if (scrollEl) scrollEl.scrollTop = savedTop
  })
}

// 외부에서 content가 바뀔 때(파일 열기 등) textarea 동기화 + 리사이즈
watch(() => props.pane.content, (val) => {
  if (textareaRef.value && textareaRef.value.value !== val) {
    textareaRef.value.value = val
  }
  if (!isPreview.value) nextTick(resizeTextarea)
})

// 편집모드로 전환 시 리사이즈
watch(isPreview, (preview) => {
  if (!preview) nextTick(resizeTextarea)
})

// ─── MD 복사 버튼 ───
const copyState = ref('idle') // 'idle' | 'copied'

async function copyMarkdown() {
  if (!props.pane.content) return
  try {
    await navigator.clipboard.writeText(props.pane.content)
    copyState.value = 'copied'
    setTimeout(() => { copyState.value = 'idle' }, 2000)
  } catch (e) {
    ui.showAlert('클립보드 복사에 실패했습니다.', '복사 실패')
  }
}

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
  if (props.pane.isDirty) {
    if (!confirm('저장되지 않은 변경사항이 있습니다. 저장하지 않고 닫으시겠습니까?')) return
  } else {
    const tempStr = localStorage.getItem(`novel_temp_${props.pane.currentFile.id}`)
    if (tempStr) {
      if (!confirm('저장하지 않은 (임시본) 내용이 있을 수 있습니다. 정말 닫으시겠습니까?')) return
    }
  }
  localStorage.removeItem(`novel_temp_${props.pane.currentFile.id}`)
  props.pane.currentFile = null
  props.pane.content = ''
}

// ─── 동기화 UI 연동 ───
function getSyncIcon(status) {
  if (status === syncStatus.local_unsynced) return '☁️⬆️'
  if (status === syncStatus.remote_newer) return '☁️⬇️'
  if (status === syncStatus.conflict) return '⚠️'
  return ''
}
function getSyncTitle(status) {
  if (status === syncStatus.local_unsynced) return '로컬 변경 사항 업로드'
  if (status === syncStatus.remote_newer) return '클라우드 새 버전 다운로드'
  if (status === syncStatus.conflict) return '동기화 충돌 발생'
  return ''
}
async function triggerSyncAction() {
  if (isLocked.value || !props.pane.currentFile) return
  if (props.pane.currentFile.syncStatus === syncStatus.local_unsynced) {
    if (confirm('현재 로컬로 작성된 내용을 구글 드라이브에 안전하게 반영할까요?')) {
      await drive.pushFile(props.pane.currentFile)
    }
  } else if (props.pane.currentFile.syncStatus === syncStatus.remote_newer) {
    if (confirm('구글 드라이브에 더 최신 버전이 있습니다. 내려받아 덮어쓰시겠습니까?\n(아직 저장하지 않은 현재 에디터 내용이 지워집니다)')) {
      await drive.pullFile(props.pane.currentFile)
      await props.pane.openFile(props.pane.currentFile)
    }
  } else if (props.pane.currentFile.syncStatus === syncStatus.conflict) {
    ui.showAlert("충돌이 발생했습니다. 왼쪽 화 목록(사이드바)에서 해당 파일의 동기화 버튼을 눌러 해결해 주세요.", "동기화 충돌")
  }
}

// ─── CSS 폰트 변수 ───
const FONTS = {
  outfit: "'Outfit', 'Noto Sans KR', sans-serif",
  serif: "'Noto Serif KR', serif",
  sans: "'Noto Sans KR', sans-serif",
  nanum: "'Nanum Myeongjo', serif",
  batang: "'Batang', 'KoPub Batang', 'Noto Serif KR', serif"
}
const fontVar = computed(() => FONTS[props.pane.fontFamily] || FONTS.serif)

// ─── 글자수 (MD 원문 그대로 카운트) ───
const charCount = computed(() => (props.pane.content || '').length)
const charCountNoSpace = computed(() => (props.pane.content || '').replace(/\s/g, '').length)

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
  const text = content || ''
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
      // 다른 파일 선택 시 스크롤을 맨 위로 리셋
      if (scrollRef.value) scrollRef.value.scrollTop = 0
      showNextBanner.value = false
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
  unsaved: '미저장 변경사항', // pane.isDirty === true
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
  gap: 6px;
  padding: var(--safe-top) 10px 0;
  min-height: 44px;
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

/* 복사 버튼 */
.copy-btn {
  font-size: 15px;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: 1px solid transparent;
  transition: all var(--transition);
}

.copy-btn:hover {
  background: var(--bg-hover);
  border-color: var(--border-soft);
}

.copy-btn-inner {
  display: inline-block;
  transition: transform 0.15s ease;
}

.copy-btn-inner.is-copied {
  transform: scale(1.2);
}

/* 미리보기 토글 버튼 */
.preview-toggle-btn {
  font-size: 15px;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: 1px solid transparent;
  transition: all var(--transition);
}

.preview-toggle-btn:hover {
  background: var(--bg-hover);
  border-color: var(--border-soft);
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
  width: 232px;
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
  display: flex;
  align-items: center;
  gap: 4px;
}

.label-hint {
  font-size: 10px;
  color: var(--text-muted);
  background: var(--bg-hover);
  border-radius: 3px;
  padding: 1px 4px;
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
  padding-bottom: var(--safe-bottom);
}

.empty-icon {
  font-size: 40px;
  opacity: 0.4;
}

.ghost-menu-btn {
  position: absolute;
  top: calc(16px + var(--safe-top));
  left: calc(16px + var(--safe-left));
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

/* 스크롤 플로팅 버튼: .editor-pane(position:relative) 기준 절대 위치 */
.scroll-float-btns {
  position: absolute;
  right: 20px;
  bottom: calc(var(--statusbar-h, 28px) + 16px);
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 20;
  pointer-events: none;
}

.scroll-float-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: var(--shadow-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 1;
  transform: scale(1);
  transition: opacity 0.2s ease, background 0.15s, color 0.15s;
}

.scroll-float-btn:disabled {
  opacity: 0.25;
  cursor: default;
  box-shadow: none;
}

.scroll-float-btn:not(:disabled):hover {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}

/* 다음 편 이동 배너 */
.next-episode-banner {
  position: absolute;
  bottom: calc(var(--statusbar-h, 28px) + 12px + var(--safe-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 18px;
  background: var(--bg-elevated);
  backdrop-filter: blur(12px);
  border: 1px solid var(--border);
  border-radius: 14px;
  z-index: 25;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
  white-space: nowrap;
  max-width: 92%;
}

.next-banner-label {
  font-size: 13px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
}

.next-banner-label strong {
  color: var(--text-primary);
}

.next-banner-actions {
  display: flex;
  gap: 6px;
}

.next-btn {
  padding: 6px 12px;
  border: none;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s ease;
}

.next-btn.save {
  background: var(--accent);
  color: #fff;
  box-shadow: 0 2px 8px var(--accent-glow);
}

.next-btn.save:active {
  transform: scale(0.96);
}

.next-btn.move {
  background: var(--bg-hover);
  color: var(--text-primary);
  border: 1px solid var(--border);
}

.next-btn.move:active {
  background: var(--bg-surface);
}

.next-btn.cancel {
  background: transparent;
  color: var(--text-muted);
}

.next-btn.cancel:active {
  color: var(--text-primary);
}

.next-banner-enter-active,
.next-banner-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.next-banner-enter-from,
.next-banner-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(10px);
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
  padding: 24px var(--pane-padding-x) calc(80px + var(--safe-bottom));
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

/* pane-content 공통: 텍스트 스타일만 */
.pane-content {
  font-family: var(--pane-font);
  font-size: calc(17px * var(--pane-size-ratio) / 100);
  line-height: var(--pane-line-height);
  color: var(--text-primary);
}

/* MD textarea 편집기 */
.md-textarea {
  width: 100%;
  /* 내용에 따라 자동으로 높이가 늘어남 → 스크롤은 부모 .pane-scroll이 담당 */
  height: auto;
  min-height: 60vh;
  overflow: hidden;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  padding: 0;
  word-break: break-word;
  white-space: pre-wrap;
  caret-color: var(--accent);
  transition: font-size var(--transition), line-height var(--transition);
}

.md-textarea::placeholder {
  color: var(--text-muted);
  opacity: 0.6;
}

.md-textarea:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 읽기모드 HTML 렌더링 */
.preview-content {
  min-height: 60vh;
}

.preview-content :deep(h1),
.preview-content :deep(h2),
.preview-content :deep(h3),
.preview-content :deep(h4) {
  font-family: var(--pane-font);
  font-weight: 700;
  margin: 1.2em 0 0.4em;
  color: var(--text-primary);
}

.preview-content :deep(h1) {
  font-size: 1.6em;
}

.preview-content :deep(h2) {
  font-size: 1.35em;
}

.preview-content :deep(h3) {
  font-size: 1.15em;
}

.preview-content :deep(p) {
  /* 기본 margin 제거: \n\n마다 &nbsp; 빈 단락이 삽입되어 자연스러운 빈 줄로 표현됨 */
  margin: 0;
  line-height: var(--pane-line-height);
}



.preview-content :deep(strong) {
  font-weight: 700;
}

.preview-content :deep(em) {
  font-style: italic;
}

.preview-content :deep(hr) {
  border: none;
  border-top: 1px solid var(--border);
  margin: 1.5em 0;
}

.preview-content :deep(blockquote) {
  border-left: 3px solid var(--accent-soft);
  padding-left: 1em;
  color: var(--text-secondary);
  margin: 1em 0;
}

.preview-content :deep(code) {
  background: var(--bg-hover);
  padding: 0.1em 0.4em;
  border-radius: 3px;
  font-size: 0.9em;
  font-family: monospace;
}

.preview-content :deep(pre) {
  background: var(--bg-hover);
  padding: 1em;
  border-radius: var(--radius);
  overflow-x: auto;
}

.preview-content :deep(ul),
.preview-content :deep(ol) {
  padding-left: 1.5em;
  margin: 0.5em 0;
}

/* 패널 고유 폰트/글자크기 적용 */
.status-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: content-box;
  height: var(--statusbar-h);
  padding: 0 12px;
  padding-bottom: var(--safe-bottom);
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
