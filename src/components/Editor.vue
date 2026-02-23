<template>
  <div class="editor-wrapper" v-if="editor.currentFile">
    <!-- Toolbar -->
    <div class="toolbar">
      <button class="btn-icon toolbar-btn" @click="editor.toggleFocusMode()" :title="editor.isFocusMode ? '사이드바 펼치기' : '포커스 모드'">
        {{ editor.isFocusMode ? '⊞' : '⊟' }}
      </button>
      <span class="toolbar-title">{{ displayName(editor.currentFile.name) }}</span>
      <div class="toolbar-spacer"></div>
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

const editor = useEditorStore()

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
