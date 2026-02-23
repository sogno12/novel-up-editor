<template>
  <div class="editor-wrapper" v-if="editor.currentFile" :class="{ 'is-loading': drive.isLoading || drive.isLoadingFiles }">
    <!-- Toolbar -->
    <div class="toolbar">
      <button class="btn-icon toolbar-btn" @click="editor.toggleFocusMode()" :title="editor.isFocusMode ? '사이드바 펼치기' : '포커스 모드'">
        {{ editor.isFocusMode ? '⊞' : '⊟' }}
      </button>
      <span class="toolbar-title">{{ displayName(editor.currentFile.name) }}</span>
      <div class="toolbar-spacer"></div>

      <div class="editor-settings">
        <select :value="settings.fontFamily" @change="settings.setFont($event.target.value)" class="select-font">
          <option value="serif">명조</option>
          <option value="sans">고딕</option>
          <option value="nanum">나눔</option>
        </select>
        <div class="font-size-control">
          <button class="btn-icon size-btn" @click="settings.setFontSize(Math.max(70, Number(settings.fontSize) - 5))" title="글자 작게">A-</button>
          <span class="size-val">{{ settings.fontSize }}%</span>
          <button class="btn-icon size-btn" @click="settings.setFontSize(Math.min(130, Number(settings.fontSize) + 5))" title="글자 크게">A+</button>
        </div>
      </div>

      <button class="btn btn-primary save-btn" @click="editor.saveToDrive()" :disabled="!editor.isDirty">
        <span v-if="editor.saveStatus === 'saving'" class="spin">⟳</span>
        <span v-else>💾 저장</span>
      </button>
    </div>

    <!-- Editor Area -->
    <div class="editor-scroll" @keydown.ctrl.s.prevent="editor.saveToDrive()" @keydown.meta.s.prevent="editor.saveToDrive()">
      <div class="editor-inner">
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
import { watch, onBeforeUnmount } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import CharacterCount from '@tiptap/extension-character-count'
import { useEditorStore } from '../stores/editor'
import { useDriveStore } from '../stores/drive'
import { useSettingsStore } from '../stores/settings'

const editor = useEditorStore()
const drive = useDriveStore()
const settings = useSettingsStore()

const tiptap = useEditor({
  extensions: [
    StarterKit,
    CharacterCount,
  ],
  content: editor.content,
  editorProps: {
    attributes: {
      class: 'prose-editor',
      'data-placeholder': '오늘도 좋은 글을 쓰세요...',
    }
  },
  onUpdate({ editor: e }) {
    if (editor.isOpeningFile) return // Ignore updates caused by initial content setting
    editor.updateContent(e.getText() ? e.getHTML() : '')
  },
})

// 파일이 바뀌면 에디터 내용 갱신
watch(() => editor.content, (val) => {
  if (!tiptap.value) return
  const current = tiptap.value.getHTML()
  if (current !== val) {
    tiptap.value.commands.setContent(val || '', false)
  }
}, { immediate: true })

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
}
.editor-wrapper.is-loading {
  pointer-events: none;
  opacity: 0.6;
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
.toolbar-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  font-family: 'Noto Serif KR', serif;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 300px;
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
  justify-content: center;
}
.editor-inner {
  width: 100%;
  max-width: 720px;
  padding: 0px 24px 80px;
}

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
