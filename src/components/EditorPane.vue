<template>
  <div class="editor-pane" :class="{ 'is-loading': isLocked, 'is-active': isActive }"
    @click.capture="$emit('activate')">
    <!-- 파일 로딩 오버레이 -->
    <div class="loading-overlay" v-if="pane.isLoadingFile">
      <span class="spin loading-icon">⟳</span>
      <span class="loading-text">{{ loadingMessage }}</span>
    </div>

    <!-- 대량 삭제 위로 토스트 이스터에그 -->
    <Transition name="toast-fade">
      <div v-if="showDeletionToast" class="floating-toast">
        🗑️ 삭제도 중요한 글쓰기 과정이죠! 더 멋진 문장을 위한 여백이 생겼네요.
      </div>
    </Transition>

    <!-- 작가의 벽 방지 (유령) -->
    <Transition name="ghost-fade">
      <div v-if="showWritersBlockGhost" class="writers-block-ghost">
        <div class="ghost-speech">조급해하지 마세요. 위대한 이야기는 숙성되는 중이니까요!</div>
        <span class="ghost-icon">👻</span>
      </div>
    </Transition>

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

      <!-- 편집 / 읽기 모드 토글 -->
      <button class="btn-icon preview-toggle-btn" @click="togglePreview" :title="isPreview ? '편집 모드로' : '읽기 모드로'"
        :disabled="isLocked">
        {{ isPreview ? '✏️' : '📖' }}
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
        <!-- 에디터 내용 끝 부분에 바로 이어지는 다음 편 이동 배너 (공간 최적화 - 항상 하단 고정) -->
        <div class="next-episode-banner-inline" v-if="currentFileIdx >= 0">
          <template v-if="nextFile">
            <div class="next-banner-label">
              다음 편 →
              <strong>
                <span v-if="nextFileFolderName" class="banner-folder-name">{{ nextFileFolderName }} /</span>
                {{ displayName(nextFile.name) }}
              </strong>
            </div>
            <div class="next-banner-actions">
              <button v-if="pane.isDirty" class="next-btn save" @click="goToNextEpisode(true)">💾 저장 후 이동</button>
              <button class="next-btn move" @click="goToNextEpisode(false)">이동</button>
            </div>
          </template>
          <template v-else>
            <div class="next-banner-label text-muted">
              마지막 화입니다.
            </div>
            <div class="next-banner-actions">
              <button v-if="pane.isDirty" class="next-btn save" @click="pane.saveFile()">💾 변경사항 저장</button>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- 스크롤 플로팅 버튼 (에디터 팜에 절대 위치) -->
    <div class="scroll-float-btns" v-if="pane.currentFile">
      <button class="scroll-float-btn" @click="scrollToTop" :disabled="!showScrollTop" title="맨 위로">↑</button>
      <button class="scroll-float-btn" @click="scrollToBottom" :disabled="!showScrollBottom" title="맨 아래로">↓</button>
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

      <!-- Night Owl -->
      <template v-if="isNightOwl">
        <div class="status-item night-owl-item" :title="nightOwlMsg">
          🦉☕
        </div>
        <div class="status-divider">|</div>
      </template>

      <!-- Character counts -->
      <div class="status-item">
        <span class="desktop-only text-muted" style="margin-right:4px;">공백 포함</span><strong>{{
          charCount.toLocaleString()
        }}</strong>자
      </div>
      <div class="status-divider">|</div>
      <div class="status-item" style="position: relative;">
        <span class="desktop-only text-muted" style="margin-right:4px;">공백 제외</span><strong>{{
          charCountNoSpace.toLocaleString() }}</strong>자

        <!-- Confetti Animation -->
        <Transition name="confetti-pop">
          <div v-if="showConfetti" class="confetti-popup">
            <span class="confetti-icon">🎉</span> {{ confettiMsg }}
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { marked } from 'marked'
import { useAuthStore } from '../stores/auth'
import { useNovelsStore, syncStatus } from '../stores/novels'
import { useLogStore } from '../stores/logStore'
import { useUiStore } from '../stores/uiStore'
import { usePaneStore } from '../stores/pane'
import { useSettingsStore } from '../stores/settings'
import { getRandomLoadingMessage } from '../utils/loadingMessages'

marked.setOptions({ breaks: true, gfm: true })

const props = defineProps({
  pane: { type: Object, required: true },
  isActive: { type: Boolean, default: false },
  splitMode: { type: Boolean, default: false },
  closable: { type: Boolean, default: false },
})
const emit = defineEmits(['activate', 'close'])

const auth = useAuthStore()
const novels = useNovelsStore()
const logStore = useLogStore()
const ui = useUiStore()
const storePane = usePaneStore()
const settings = useSettingsStore()

const isLocked = computed(() => novels.isLoading || novels.isLoadingFiles || props.pane.isLoadingFile)

// ─── 올빼미 심야 집필 이스터에그 (MLP) ───
const nightOwlMsg = ref("이 늦은 시간까지 깨어계시다니... 오늘의 영감은 특별하겠네요! 🦉☕")
const isNightOwl = computed(() => {
  const hour = new Date().getHours() // 0~23
  const isLateNight = hour >= 0 && hour < 5 // 0시부터 4시 59분까지
  const isDarkTheme = settings.theme === 'dark' || settings.theme === 'custom'
  return isLateNight && isDarkTheme
})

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

// 드라이브 파일들을 ChapterTab에서 보여주는 순서(가시적 폴더 내 파일들 -> 루트 파일들)대로 정렬된 1차원 배열로 펼침
const orderedFiles = computed(() => {
  if (!novels.files) return []
  const result = []

  // 1. 폴더(설정 제외) 순회하며 내부 파일들 추가
  const folders = novels.files.filter(f => f.isFolder && f.name !== '_Settings' && !f.isSetting)
  for (const folder of folders) {
    const filesInFolder = novels.files.filter(f => !f.isFolder && f.chapterId === folder.id && !f.isSetting)
    result.push(...filesInFolder)
  }

  // 2. 루트 파일들 (어느 폴더에도 속하지 않은 파일) 추가
  const rootFiles = novels.files.filter(f => !f.isFolder && !f.chapterId && !f.isSetting)
  result.push(...rootFiles)

  return result
})

const currentFileIdx = computed(() =>
  orderedFiles.value.findIndex(f => f.id === props.pane.currentFile?.id)
)

const nextFile = computed(() => {
  const idx = currentFileIdx.value
  if (idx < 0 || idx >= orderedFiles.value.length - 1) return null
  return orderedFiles.value[idx + 1]
})

const nextFileFolderName = computed(() => {
  if (!nextFile.value || !nextFile.value.chapterId) return ''
  const folder = novels.files.find(f => f.isFolder && f.id === nextFile.value.chapterId)
  return folder ? folder.name : ''
})

function onScroll() {
  const el = scrollRef.value
  if (!el) return
  const { scrollTop, scrollHeight, clientHeight } = el
  showScrollTop.value = scrollTop > 80
  showScrollBottom.value = scrollTop < scrollHeight - clientHeight - 80
}

async function goToNextEpisode(save = false) {
  if (!nextFile.value) return
  if (save && props.pane.isDirty) {
    await props.pane.saveFile()
  }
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
const loadingMessage = ref(getRandomLoadingMessage('load'))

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
    if (!isPreview.value) {
      // 미리보기에서 에디터로 돌아갈 때
      // resizeTextarea가 프레임을 소모하여 레이아웃을 다시 잡으므로,
      // 그 작업이 완전히 끝난 후 스크롤을 복원하기 위해 rAF를 중첩 활용
      resizeTextarea()
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const newEl = scrollRef.value
          if (newEl) {
            const newMax = Math.max(0, newEl.scrollHeight - newEl.clientHeight)
            newEl.scrollTop = ratio * newMax
          }
        })
      })
    } else {
      // 에디터에서 미리보기로 넘어갈 때는 단순 복원
      requestAnimationFrame(() => {
        const newEl = scrollRef.value
        if (newEl) {
          const newMax = Math.max(0, newEl.scrollHeight - newEl.clientHeight)
          newEl.scrollTop = ratio * newMax
        }
      })
    }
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
watch(() => props.pane.content, (newVal, oldVal) => {
  if (textareaRef.value && textareaRef.value.value !== newVal) {
    textareaRef.value.value = newVal
  }
  if (!isPreview.value) nextTick(resizeTextarea)

  // 대량 삭제 위로 토스트 (100자 이상 연속/드래그 후 삭제)
  if (!props.pane.isLoadingFile && oldVal && newVal) {
    const diff = oldVal.length - newVal.length
    if (diff > 100) {
      showDeletionToast.value = true
      setTimeout(() => { showDeletionToast.value = false }, 3500)
    }
  }
})

const showDeletionToast = ref(false)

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
  await novels.renameFile(props.pane.currentFile.id, newName)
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
      await novels.pushFile(props.pane.currentFile)
    }
  } else if (props.pane.currentFile.syncStatus === syncStatus.remote_newer) {
    if (confirm('구글 드라이브에 더 최신 버전이 있습니다. 내려받아 덮어쓰시겠습니까?\n(아직 저장하지 않은 현재 에디터 내용이 지워집니다)')) {
      await novels.pullFile(props.pane.currentFile)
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

// ─── 미니 폭죽 이스터에그 (MLP) ───
const showConfetti = ref(false)
const confettiMsg = ref('')

watch(charCountNoSpace, (newCount, oldCount) => {
  // 5000자 단위 달성 시 축하! (처음 돌파 시)
  const milestone = 5000
  if (newCount > oldCount && newCount > 0 && Math.floor(newCount / milestone) > Math.floor(oldCount / milestone)) {
    confettiMsg.value = `${(Math.floor(newCount / milestone) * milestone).toLocaleString()}자 돌파! 대단해요!`
    showConfetti.value = true
    setTimeout(() => { showConfetti.value = false }, 4000)
  }
})

// ─── 작가의 벽(Writer's Block) 방지 이스터에그 (MLP) ───
const showWritersBlockGhost = ref(false)
let writersBlockTimer = null

watch(() => props.pane.content, () => {
  showWritersBlockGhost.value = false
  if (writersBlockTimer) clearTimeout(writersBlockTimer)

  if (charCountNoSpace.value < 20 && !props.pane.isLoadingFile && props.pane.currentFile) {
    writersBlockTimer = setTimeout(() => {
      showWritersBlockGhost.value = true
    }, 60000) // 1분 동안 수정사항 없으면 응원 유령 등장
  }
})

onBeforeUnmount(() => {
  if (writersBlockTimer) clearTimeout(writersBlockTimer)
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
  const text = content || ''
  currentSession.value = {
    openedAt: Date.now(),
    charsBeforeWith: text.length,
    charsBeforeWithout: text.replace(/\s/g, '').length,
    writingType: currentSession.value.writingType || 'draft'
  }
}

// 파일이 불려왔을 때 세션 초기화 (로딩 완료 시 스크롤 리셋)
watch(() => props.pane.isLoadingFile, (isLoading) => {
  if (isLoading) {
    loadingMessage.value = getRandomLoadingMessage('load')
    // 로딩이 시작될 때 스크롤을 즉시 맨 위로 고정하여,
    // 내용 렌더링 시 resizeTextarea()가 이전 스크롤 값을 복사해가는 문제를 원천 차단
    if (scrollRef.value) scrollRef.value.scrollTop = 0
  } else if (props.pane.currentFile) {
    nextTick(() => {
      initSession(props.pane.content)
      if (scrollRef.value) scrollRef.value.scrollTop = 0
    })
  }
})

watch(() => props.pane.currentFile, (newFile, oldFile) => {
  if (newFile && (!oldFile || newFile.id !== oldFile.id) && !props.pane.isLoadingFile) {
    // 캐시된 파일 등 isLoading 과정 없이 바로 열린 경우
    if (scrollRef.value) scrollRef.value.scrollTop = 0

    nextTick(() => {
      initSession(props.pane.content)
      if (scrollRef.value) scrollRef.value.scrollTop = 0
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
    novelId: novels.currentNovel?.id || 'unknown',
    novelName: novels.currentNovel?.name || '알 수 없는 소설',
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

<style src="./EditorPane.css" scoped></style>
