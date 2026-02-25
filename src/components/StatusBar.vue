<template>
  <div class="status-bar" v-if="activePane.currentFile">
    <!-- Save status -->
    <div class="status-item" :class="'status-' + activePane.saveStatus">
      <span v-if="activePane.saveStatus === 'saving'" class="spin">⟳</span>
      <span class="status-dot" v-else></span>
      {{ statusLabel }}
      <span v-if="activePane.saveStatus === 'saved' && activePane.lastSaved" class="save-time">
        {{ formatTime(activePane.lastSaved) }}
      </span>
    </div>

    <div class="status-spacer"></div>

    <!-- Character counts -->
    <div class="status-item">
      공백 포함 <strong>{{ charCount }}</strong>자
    </div>
    <div class="status-divider">|</div>
    <div class="status-item">
      공백 제외 <strong>{{ charCountNoSpace }}</strong>자
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { usePaneStore } from '../stores/pane'

const pane = usePaneStore()

const props = defineProps({ charCount: Number, charCountNoSpace: Number })

const activePane = computed(() => {
  if (pane.splitEnabled && pane.activePane === 'right') return pane.rightPane
  return pane.leftPane
})

const statusLabel = computed(() => ({
  saved: '저장됨 ✓',
  saving: '저장 중...',
  unsaved: '미저장 변경사항',
  error: '저장 실패 ✗',
}[activePane.value.saveStatus] || ''))

function formatTime(date) {
  if (!date) return ''
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
</script>

<style scoped>
.status-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: var(--statusbar-h);
  padding: 0 16px;
  background: var(--bg-surface);
  border-top: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-muted);
  flex-shrink: 0;
}
.status-spacer { flex: 1; }
.status-item { display: flex; align-items: center; gap: 5px; }
.status-divider { color: var(--border); }
.save-time {
  font-size: 11px;
  color: var(--text-muted);
  opacity: 0.7;
}

.status-dot {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: currentColor;
}
.status-saved { color: var(--success); }
.status-saving { color: var(--accent-soft); }
.status-unsaved { color: var(--warning); }
.status-error { color: var(--danger); }
</style>
