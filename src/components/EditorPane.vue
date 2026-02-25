<template>
  <div
    class="editor-pane"
    :class="{ 'is-loading': isLocked, 'is-active': isActive }"
    @click.capture="$emit('activate')"
  >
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

      <!-- 파일명 인라인 수정 -->
      <template v-if="editingTitle">
        <input
          ref="titleInputRef"
          v-model="titleDraft"
          class="title-input"
          @keyup.enter="commitTitle"
          @keyup.esc="cancelTitle"
          @blur="commitTitle"
          :disabled="isLocked"
        />
      </template>
      <span v-else class="pane-title" @click="startEditTitle" title="클릭하여 파일명 수정">
        {{ displayName(pane.currentFile.name) }}
        <span v-if="pane.isDirty" class="dirty-dot" title="미저장">●</span>
      </span>
      <button class="btn-icon file-close-btn" @click.stop="closeFile" title="파일 닫기" :disabled="isLocked">✕</button>

      <div class="pane-toolbar-spacer"></div>

      <!-- 패널 개별 설정: 정렬 / 폰트 / 글자크기 -->
      <button class="btn-icon align-btn" @click="cycleAlign" :title="`정렬: ${alignLabel}`" :disabled="isLocked">
        {{ alignIcon }}
      </button>
      <select :value="pane.fontFamily" @change="pane.setFont($event.target.value)" class="select-font" :disabled="isLocked">
        <option value="serif">명조</option>
        <option value="sans">고딕</option>
        <option value="nanum">나눔</option>
      </select>
      <div class="font-size-control">
        <button class="btn-icon size-btn" @click="pane.setFontSize(pane.fontSize - 5)" :disabled="isLocked">A-</button>
        <span class="size-val">{{ pane.fontSize }}%</span>
        <button class="btn-icon size-btn" @click="pane.setFontSize(pane.fontSize + 5)" :disabled="isLocked">A+</button>
      </div>

      <button
        class="btn btn-primary save-btn"
        @click="pane.saveToDrive()"
        :disabled="pane.saveStatus === 'saved' || pane.saveStatus === 'saving' || isLocked"
        :class="{ 'is-saving': pane.saveStatus === 'saving' }"
      >
        <span v-if="pane.saveStatus === 'saving'" class="spin save-spin">⟳</span>
        <span v-else>💾</span>
        <span class="save-label">{{ pane.saveStatus === 'saving' ? '저장 중' : '저장' }}</span>
      </button>

      <!-- 분할 닫기 버튼 -->
      <button v-if="splitMode && closable" class="btn-icon close-btn" @click.stop="$emit('close')" title="패널 닫기">✕</button>
    </div>

    <!-- 파일 없을 때 빈 상태 -->
    <div class="pane-empty" v-if="!pane.currentFile">
      <div class="empty-icon">📄</div>
      <p class="empty-hint">사이드바에서 파일을 선택하세요<br/><span class="badge-idle-hint">← 이 패널이 활성 상태일 때</span></p>
    </div>

    <!-- Editor Area -->
    <div
      v-else
      class="pane-scroll"
      :style="{ '--pane-font': fontVar, '--pane-size-ratio': pane.fontSize }"
      @keydown.ctrl.s.prevent="pane.saveToDrive()"
      @keydown.meta.s.prevent="pane.saveToDrive()"
    >
      <div class="pane-inner" :class="`align-${pane.editorAlign}`">
        <editor-content :editor="tiptap" class="pane-content" />
      </div>
    </div>

    <!-- 패널 하단 글자수 -->
    <div class="pane-statusbar" v-if="pane.currentFile">
      <span>글자 {{ charCount.toLocaleString() }}자</span>
      <span class="status-sep">·</span>
      <span>공백 제외 {{ charCountNoSpace.toLocaleString() }}자</span>
      <template v-if="pane.saveStatus === 'saved'">
        <span class="status-sep">·</span>
        <span class="status-saved">✓ 저장됨{{ lastSavedLabel }}</span>
      </template>
      <template v-else-if="pane.saveStatus === 'unsaved'">
        <span class="status-sep">·</span>
        <span class="status-unsaved">● 미저장</span>
      </template>
      <template v-else-if="pane.saveStatus === 'error'">
        <span class="status-sep">·</span>
        <span class="status-error">⚠ 저장 실패</span>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import CharacterCount from '@tiptap/extension-character-count'
import { useDriveStore } from '../stores/drive'

const props = defineProps({
  pane: { type: Object, required: true },
  isActive: { type: Boolean, default: false },
  splitMode: { type: Boolean, default: false },
  closable: { type: Boolean, default: false },
})
const emit = defineEmits(['activate', 'close'])

const drive = useDriveStore()
const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles || props.pane.isLoadingFile)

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
  if (isLocked.value) return
  props.pane.currentFile = null
  props.pane.content = ''
}

// ─── 정렬 순환 ───
const ALIGNS = ['center', 'left', 'right']
const ALIGN_ICONS = { center: '≡', left: '🄻', right: '🄹' }
const ALIGN_LABELS = { center: '중앙', left: '좌측', right: '우측' }
const alignIcon = computed(() => ALIGN_ICONS[props.pane.editorAlign] || '≡')
const alignLabel = computed(() => ALIGN_LABELS[props.pane.editorAlign] || '중앙')
function cycleAlign() {
  const idx = ALIGNS.indexOf(props.pane.editorAlign)
  props.pane.setEditorAlign(ALIGNS[(idx + 1) % ALIGNS.length])
}

// ─── CSS 폰트 변수 ───
const FONTS = { serif: "'Noto Serif KR', serif", sans: "'Noto Sans KR', sans-serif", nanum: "'Nanum Myeongjo', serif" }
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
.editor-pane:last-child { border-right: none; }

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
  position: absolute; inset: 0; z-index: 10;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; background: rgba(0,0,0,0.15); backdrop-filter: blur(1px);
}
.loading-icon { font-size: 28px; color: var(--accent-soft); }
.loading-text { font-size: 13px; color: var(--accent-soft); font-weight: 500; }

/* 툴바 안 활성 배지 chip */
.pane-badge-chip {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 8px;
  flex-shrink: 0;
  white-space: nowrap;
}
.badge-active { background: var(--accent); color: #fff; }
.badge-idle { background: var(--bg-hover); color: var(--text-muted); }

/* 패널 툴바 */
.pane-toolbar {
  display: flex; align-items: center; gap: 8px;
  padding: 0 12px; height: 44px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-surface);
  flex-shrink: 0;
}
.pane-title {
  font-size: 13px; font-weight: 500;
  font-family: 'Noto Serif KR', serif;
  color: var(--text-primary);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  max-width: 180px; cursor: pointer;
  padding: 2px 5px; border-radius: 3px;
  transition: background var(--transition);
}
.pane-title:hover { background: var(--bg-hover); }
.dirty-dot { color: var(--warning); font-size: 8px; vertical-align: super; margin-left: 2px; }
.file-close-btn { font-size: 11px; color: var(--text-muted); padding: 4px; margin-left: 2px; flex-shrink: 0; }
.file-close-btn:hover { color: var(--danger); }
.title-input {
  font-size: 13px; font-family: 'Noto Serif KR', serif;
  color: var(--text-primary); background: var(--bg-base);
  border: 1px solid var(--accent); border-radius: 3px;
  padding: 2px 6px; outline: none; width: 160px;
}
.pane-toolbar-spacer { flex: 1; }

.align-btn { font-size: 15px; width: 26px; height: 26px; flex-shrink: 0; }
.select-font {
  padding: 3px 6px; font-size: 11px;
  border: 1px solid var(--border-soft); background: var(--bg-hover);
  color: var(--text-primary); border-radius: 3px; cursor: pointer; outline: none;
}
.select-font:disabled, .size-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.font-size-control { display: flex; align-items: center; gap: 3px; }
.size-btn { font-size: 10px; width: 22px; height: 22px; border: 1px solid var(--border-soft); }
.size-val { font-size: 11px; color: var(--text-secondary); min-width: 32px; text-align: center; }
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
.save-btn.is-saving { opacity: 0.85; }
.save-spin { font-size: 14px; }
.save-label { font-size: 12px; }
.close-btn { color: var(--text-muted); margin-left: 4px; flex-shrink: 0; }
.close-btn:hover { color: var(--danger); }

/* 빈 상태 */
.pane-empty {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 10px; color: var(--text-muted);
}
.empty-icon { font-size: 40px; opacity: 0.4; }
.empty-hint { font-size: 13px; text-align: center; line-height: 1.8; color: var(--text-secondary); }
.badge-idle-hint { font-size: 11px; color: var(--text-muted); }

/* 에디터 스크롤 */
.pane-scroll {
  flex: 1; overflow-y: auto; display: flex;
  --pane-font: 'Noto Serif KR', serif;
  --pane-size-ratio: 100;
}
.pane-inner {
  width: 100%;
  max-width: var(--editor-max-width, 720px);
  padding: 0 20px 80px;
}
.pane-inner.align-center { margin: 0 auto; }
.pane-inner.align-left   { margin-left: 0; margin-right: auto; }
.pane-inner.align-right  { margin-left: auto; margin-right: 0; }

/* 패널 고유 폰트/글자크기 적용 */
.pane-content :deep(.ProseMirror) {
  font-family: var(--pane-font);
  font-size: calc(17px * var(--pane-size-ratio) / 100);
  line-height: 2;
  outline: none;
}
.pane-content :deep(.ProseMirror p) { margin: 0.6em 0; }

/* 하단 상태바 */
.pane-statusbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-secondary);
  border-top: 1px solid var(--border-soft);
  background: var(--bg-surface);
  flex-shrink: 0;
}
.status-sep { opacity: 0.4; }
.status-saved { color: var(--success, #4caf50); }
.status-unsaved { color: var(--warning, #ff9800); }
.status-error { color: var(--danger, #f44336); }
</style>
