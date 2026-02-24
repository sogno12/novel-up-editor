<template>
  <div class="editor-wrapper" v-if="editor.currentFile" :class="{ 'is-loading': isLocked }">
    <!-- 파일 로딩 오버레이 -->
    <div class="loading-overlay" v-if="editor.isLoadingFile">
      <span class="spin loading-icon">⟳</span>
      <span class="loading-text">불러오는 중...</span>
    </div>

    <!-- Toolbar -->
    <div class="toolbar">
      <button class="btn-icon toolbar-btn" @click="editor.toggleFocusMode()" :title="editor.isFocusMode ? '사이드바 펼치기' : '포커스 모드'">
        {{ editor.isFocusMode ? '⊞' : '⊟' }}
      </button>

      <!-- 파일명: 클릭 시 인라인 수정 -->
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
      <span
        v-else
        class="toolbar-title"
        @click="startEditTitle"
        title="클릭하여 파일명 수정"
      >{{ displayName(editor.currentFile.name) }}</span>

      <div class="toolbar-spacer"></div>

      <div class="editor-settings">
        <!-- 텍스트 정렬 버튼 -->
        <button
          class="btn-icon align-btn"
          @click="cycleAlign"
          :title="`정렬: ${alignLabel}`"
          :disabled="isLocked"
        >{{ alignIcon }}</button>

        <select :value="settings.fontFamily" @change="settings.setFont($event.target.value)" class="select-font" :disabled="isLocked">
          <option value="serif">명조</option>
          <option value="sans">고딕</option>
          <option value="nanum">나눔</option>
        </select>
        <div class="font-size-control">
          <button class="btn-icon size-btn" @click="settings.setFontSize(Math.max(70, Number(settings.fontSize) - 5))" title="글자 작게" :disabled="isLocked">A-</button>
          <span class="size-val">{{ settings.fontSize }}%</span>
          <button class="btn-icon size-btn" @click="settings.setFontSize(Math.min(130, Number(settings.fontSize) + 5))" title="글자 크게" :disabled="isLocked">A+</button>
        </div>
      </div>

      <button class="btn btn-primary save-btn" @click="editor.saveToDrive()" :disabled="!editor.isDirty || isLocked">
        <span v-if="editor.saveStatus === 'saving'" class="spin">⟳</span>
        <span v-else>💾 저장</span>
      </button>
    </div>

    <!-- Editor Area -->
    <div class="editor-scroll" @keydown.ctrl.s.prevent="editor.saveToDrive()" @keydown.meta.s.prevent="editor.saveToDrive()">
      <div class="editor-inner" :class="`align-${settings.editorAlign}`">
        <editor-content :editor="tiptap" class="editor-content" />
      </div>
    </div>
  </div>

  <!-- Empty State -->
  <div class="editor-empty" v-else>
    <div class="empty-icon">✍️</div>
    <p class="empty-title">편을 선택하거나 새로 만드세요</p>
    <p class="empty-hint">왼쪽 사이드바에서 편을 선택하세요</p>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import CharacterCount from '@tiptap/extension-character-count'
import { useEditorStore } from '../stores/editor'
import { useDriveStore } from '../stores/drive'
import { useSettingsStore } from '../stores/settings'

const editor = useEditorStore()
const drive = useDriveStore()
const settings = useSettingsStore()

const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles || editor.isLoadingFile)

// ─── 파일명 인라인 수정 ───
const editingTitle = ref(false)
const titleDraft = ref('')
const titleInputRef = ref(null)

function startEditTitle() {
  if (isLocked.value) return
  titleDraft.value = displayName(editor.currentFile.name)
  editingTitle.value = true
  nextTick(() => titleInputRef.value?.select())
}

async function commitTitle() {
  if (!editingTitle.value) return
  editingTitle.value = false
  const newName = titleDraft.value.trim()
  if (!newName || newName === displayName(editor.currentFile.name)) return
  await drive.renameFile(editor.currentFile.id, newName)
  // currentFile.name도 갱신 (local ref)
  editor.currentFile = { ...editor.currentFile, name: newName.endsWith('.md') ? newName : newName + '.md' }
}

function cancelTitle() {
  editingTitle.value = false
}

// ─── 텍스트 정렬 순환 ───
const ALIGNS = ['center', 'left', 'right']
const ALIGN_ICONS = { center: '≡', left: '🄻', right: '🄹' }
const ALIGN_LABELS = { center: '중앙', left: '좌측', right: '우측' }

const alignIcon = computed(() => ALIGN_ICONS[settings.editorAlign] || '≡')
const alignLabel = computed(() => ALIGN_LABELS[settings.editorAlign] || '중앙')

function cycleAlign() {
  const idx = ALIGNS.indexOf(settings.editorAlign)
  settings.setEditorAlign(ALIGNS[(idx + 1) % ALIGNS.length])
}

// ─── Tiptap ───
const tiptap = useEditor({
  extensions: [StarterKit, CharacterCount],
  content: editor.content,
  editorProps: {
    attributes: {
      class: 'prose-editor',
      'data-placeholder': '오늘도 좋은 글을 쓰세요...',
    }
  },
  onUpdate({ editor: e }) {
    editor.updateContent(e.getText() ? e.getHTML() : '')
  },
})

watch(isLocked, (locked) => {
  if (tiptap.value) tiptap.value.setEditable(!locked)
})

watch(() => editor.content, (val) => {
  if (!tiptap.value) return
  if (tiptap.value.getHTML() === val) return
  tiptap.value.commands.setContent(val || '', false)
})

function displayName(name) {
  return name.replace(/\.md$/, '')
}

onBeforeUnmount(() => { tiptap.value?.destroy() })
</script>

<style scoped>
.editor-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  transition: opacity var(--transition);
  position: relative;
}
.editor-wrapper.is-loading {
  pointer-events: none;
  opacity: 0.5;
}

/* 파일 전환 로딩 오버레이 */
.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(0,0,0,0.15);
  z-index: 10;
  backdrop-filter: blur(1px);
}
.loading-icon {
  font-size: 32px;
  color: var(--accent-soft);
  display: inline-block;
}
.loading-text {
  font-size: 13px;
  color: var(--accent-soft);
  font-weight: 500;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  height: var(--header-h);
  border-bottom: 1px solid var(--border);
  background: var(--bg-surface);
  flex-shrink: 0;
}
.toolbar-btn { font-size: 18px; }

/* 파일명 표시 / 수정 */
.toolbar-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  font-family: 'Noto Serif KR', serif;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 280px;
  cursor: pointer;
  padding: 3px 6px;
  border-radius: var(--radius-sm);
  transition: background var(--transition);
}
.toolbar-title:hover {
  background: var(--bg-hover);
}
.title-input {
  font-size: 15px;
  font-weight: 500;
  font-family: 'Noto Serif KR', serif;
  color: var(--text-primary);
  background: var(--bg-base);
  border: 1px solid var(--accent);
  border-radius: var(--radius-sm);
  padding: 3px 8px;
  outline: none;
  width: 240px;
}

.toolbar-spacer { flex: 1; }

.editor-settings {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-right: 12px;
  padding-right: 12px;
  border-right: 1px solid var(--border);
}

/* 정렬 버튼 */
.align-btn {
  font-size: 16px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.select-font {
  padding: 4px 8px;
  font-size: 12px;
  border: 1px solid var(--border-soft);
  background: var(--bg-hover);
  color: var(--text-primary);
  border-radius: var(--radius-sm);
  cursor: pointer;
  outline: none;
}
.select-font:hover { border-color: var(--border); }
.select-font:disabled { opacity: 0.5; cursor: not-allowed; }
.font-size-control {
  display: flex;
  align-items: center;
  gap: 4px;
}
.size-btn {
  font-size: 11px;
  padding: 4px;
  width: 24px;
  height: 24px;
  background: transparent;
  border: 1px solid var(--border-soft);
  display: flex;
  align-items: center;
  justify-content: center;
}
.size-btn:hover { background: var(--bg-hover); border-color: var(--border); }
.size-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.size-val {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 500;
  min-width: 36px;
  text-align: center;
}

.save-btn { padding: 7px 14px; font-size: 13px; }

.editor-scroll {
  flex: 1;
  overflow-y: auto;
  display: flex;
}
.editor-inner {
  width: 100%;
  max-width: var(--editor-max-width, 720px);
  padding: 0 24px 80px;
}
/* 정렬 클래스 */
.editor-inner.align-center { margin: 0 auto; }
.editor-inner.align-left   { margin-left: 0; margin-right: auto; }
.editor-inner.align-right  { margin-left: auto; margin-right: 0; }

.editor-content {
  min-height: 60dvh;
}

.editor-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--text-muted);
}
.empty-icon { font-size: 56px; opacity: 0.4; }
.empty-title { font-size: 17px; color: var(--text-secondary); font-family: 'Noto Serif KR', serif; }
.empty-hint { font-size: 13px; }
</style>
