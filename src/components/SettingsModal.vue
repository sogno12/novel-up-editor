<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">⚙ 설정</span>
        <button class="btn-icon" @click="emit('close')">✕</button>
      </div>

      <!-- 화면 설정 -->
      <div class="settings-section">
        <label class="settings-label">화면 설정</label>
        
        <div class="setting-item">
          <span class="setting-name">테마</span>
          <select v-model="settings.theme" @change="settings.setTheme($event.target.value)" class="input select">
            <option value="dark">다크</option>
            <option value="light">라이트</option>
            <option value="sepia">세피아</option>
            <option value="custom">사용자 지정</option>
          </select>
        </div>

        <div v-if="settings.theme === 'custom'" class="custom-colors">
          <div class="color-item" v-for="(val, key) in settings.customColors" :key="key">
            <span>{{ key.replace('--', '') }}</span>
            <input type="color" :value="val" @input="settings.setCustomColor(key, $event.target.value)" class="color-picker" />
          </div>
        </div>

      </div>

      <!-- Drive 폴더 -->
      <div class="settings-section">
        <label class="settings-label">Google Drive 폴더명</label>
        <p class="settings-desc">소설 파일이 저장되는 루트 폴더 (.env의 VITE_DRIVE_FOLDER_NAME)</p>
        <div class="settings-value">
          <span>{{ folderName }}</span>
          <span class="folder-badge">Drive 연결됨 ✓</span>
        </div>
      </div>

      <!-- Drive 바로가기 -->
      <div class="settings-section">
        <label class="settings-label">Drive 폴더 바로가기</label>
        <a
          v-if="drive.rootFolderId"
          :href="`https://drive.google.com/drive/folders/${drive.rootFolderId}`"
          target="_blank"
          class="btn btn-ghost settings-link"
        >
          📁 Google Drive에서 열기 →
        </a>
        <span v-else class="settings-value" style="color:var(--text-muted)">Drive 미연결</span>
      </div>

      <!-- 자동저장 설정 -->
      <div class="settings-section">
        <label class="settings-label">자동 저장</label>
        <p class="settings-desc">
          현재: <strong style="color:var(--accent-soft)">{{ autosaveEnabled ? `${autosaveMinutes}분마다 자동 저장` : '자동 저장 꺼짐' }}</strong><br/>
          변경하려면 <code>.env</code> 파일 수정 후 개발 서버 재시작
        </p>
        <div class="autosave-grid">
          <div class="autosave-row">
            <span class="autosave-key">VITE_AUTOSAVE_ENABLED</span>
            <span class="autosave-val" :class="autosaveEnabled ? 'val-on' : 'val-off'">
              {{ autosaveEnabled ? 'true (켜짐)' : 'false (꺼짐)' }}
            </span>
          </div>
          <div class="autosave-row">
            <span class="autosave-key">VITE_AUTOSAVE_INTERVAL</span>
            <span class="autosave-val val-on">{{ autosaveMinutes }}분</span>
          </div>
        </div>
        <p class="settings-desc" style="margin-top:8px">
          주기 선택: <code>1</code> / <code>3</code> / <code>5</code> / <code>10</code> / <code>30</code> (분)<br/>
          즉시 저장: <kbd>Ctrl</kbd> + <kbd>S</kbd>
        </p>
      </div>

      <!-- 아이패드 -->
      <div class="settings-section">
        <label class="settings-label">아이패드에서 사용하기</label>
        <p class="settings-desc">
          1. 아이패드 Safari에서 이 앱에 접속<br/>
          2. 공유 버튼 → <strong>홈 화면에 추가</strong><br/>
          3. 아이콘 탭 → 풀스크린 앱으로 실행
        </p>
      </div>

      <div class="modal-footer">
        <button class="btn btn-ghost" @click="emit('close')">닫기</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useDriveStore } from '../stores/drive'
import { useSettingsStore } from '../stores/settings'

const drive = useDriveStore()
const settings = useSettingsStore()
const emit = defineEmits(['close'])
const folderName = computed(() => import.meta.env.VITE_DRIVE_FOLDER_NAME || 'NovelUp')
const autosaveEnabled = computed(() => import.meta.env.VITE_AUTOSAVE_ENABLED !== 'false')
const autosaveMinutes = computed(() => Number(import.meta.env.VITE_AUTOSAVE_INTERVAL) || 3)
</script>

<style scoped>
.settings-section {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-soft);
}
.settings-section:last-of-type { border-bottom: none; margin-bottom: 0; }
.settings-label { display: block; font-weight: 600; font-size: 14px; margin-bottom: 4px; }
.settings-desc { font-size: 12px; color: var(--text-secondary); line-height: 1.7; margin-bottom: 8px; }
.settings-value {
  display: flex; align-items: center; gap: 10px;
  font-size: 13px; color: var(--text-muted);
}
.folder-badge {
  padding: 2px 8px;
  background: var(--accent-glow);
  color: var(--accent-soft);
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
}
.settings-link { text-decoration: none; font-size: 13px; }

/* 자동저장 상태 표 */
.autosave-grid { display: flex; flex-direction: column; gap: 6px; margin-bottom: 4px; }
.autosave-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.autosave-key {
  font-family: monospace;
  color: var(--text-muted);
  background: var(--bg-base);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  flex-shrink: 0;
}
.autosave-val { font-weight: 600; }
.val-on { color: var(--success); }
.val-off { color: var(--danger); }

code {
  font-family: monospace;
  background: var(--bg-base);
  padding: 1px 5px;
  border-radius: 3px;
  font-size: 11px;
  color: var(--accent-soft);
}
kbd {
  display: inline-block;
  padding: 1px 6px;
  background: var(--bg-base);
  border: 1px solid var(--border);
  border-radius: 3px;
  font-size: 11px;
  font-family: monospace;
}

/* 화면 설정 스타일 */
.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  gap: 12px;
}
.setting-item:last-child { margin-bottom: 0; }
.setting-name { font-size: 13px; color: var(--text-primary); font-weight: 500; min-width: 100px; }

.select {
  padding: 6px 10px;
  height: auto;
}

.custom-colors {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 10px 0 20px;
  padding: 12px;
  background: var(--bg-base);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-soft);
}

.color-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
}

.color-picker {
  -webkit-appearance: none;
  border: none;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  padding: 0;
  background: transparent;
}
.color-picker::-webkit-color-swatch-wrapper { padding: 0; }
.color-picker::-webkit-color-swatch { border: 1px solid var(--border); border-radius: 4px; }
</style>
