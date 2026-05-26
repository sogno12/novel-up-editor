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

        <!-- 테마 -->
        <div class="setting-item">
          <span class="setting-name">테마</span>
          <select v-model="settings.theme" @change="settings.setTheme($event.target.value)" class="input select">
            <option value="dark">🌙 다크</option>
            <option value="light">☀️ 라이트</option>
            <option value="sepia">📜 세피아</option>
            <option value="custom">🎨 사용자 지정</option>
          </select>
        </div>

        <!-- 폰트 -->
        <div class="setting-item">
          <span class="setting-name">폰트</span>
          <select :value="settings.fontFamily" @change="settings.setFont($event.target.value)" class="input select">
            <option value="outfit">아웃핏 (Outfit)</option>
            <option value="serif">명조 (Noto Serif KR)</option>
            <option value="sans">고딕 (Noto Sans KR)</option>
            <option value="nanum">나눔명조</option>
          </select>
        </div>

        <!-- 글자 크기 -->
        <div class="setting-item">
          <span class="setting-name">글자 크기</span>
          <div class="font-size-row">
            <button class="btn-icon size-btn"
              @click="settings.setFontSize(Math.max(70, Number(settings.fontSize) - 5))">A-</button>
            <input type="range" min="70" max="130" step="5" :value="settings.fontSize"
              @input="settings.setFontSize(Number($event.target.value))" class="size-slider" />
            <button class="btn-icon size-btn"
              @click="settings.setFontSize(Math.min(130, Number(settings.fontSize) + 5))">A+</button>
            <span class="size-badge">{{ settings.fontSize }}%</span>
          </div>
        </div>

        <!-- 줄 간격 -->
        <div class="setting-item">
          <span class="setting-name">줄 간격</span>
          <div class="font-size-row" style="justify-content: flex-end;">
            <button class="btn-icon size-btn"
              @click="settings.setLineHeight(Math.max(1.0, (Number(settings.lineHeight) - 0.1)).toFixed(1))">-</button>
            <span class="size-badge" style="width: 44px; text-align: center;">{{ Number(settings.lineHeight).toFixed(1)
            }}x</span>
            <button class="btn-icon size-btn"
              @click="settings.setLineHeight(Math.min(3.0, (Number(settings.lineHeight) + 0.1)).toFixed(1))">+</button>
          </div>
        </div>

        <!-- 문단 간격 -->
        <div class="setting-item">
          <span class="setting-name">문단 간격</span>
          <div class="font-size-row" style="justify-content: flex-end;">
            <button class="btn-icon size-btn"
              @click="settings.setParagraphSpacing(Math.max(0, settings.paragraphSpacing - 10))">-</button>
            <span class="size-badge" style="width: 44px; text-align: center;">{{ settings.paragraphSpacing }}%</span>
            <button class="btn-icon size-btn"
              @click="settings.setParagraphSpacing(Math.min(300, settings.paragraphSpacing + 10))">+</button>
          </div>
        </div>

        <!-- 좌우 여백 -->
        <div class="setting-item">
          <span class="setting-name">좌우 여백</span>
          <div class="font-size-row" style="justify-content: flex-end;">
            <button class="btn-icon size-btn"
              @click="settings.setEditorPadding(Math.max(0, settings.editorPadding - 5))">-</button>
            <span class="size-badge" style="width: 44px; text-align: center;">{{ settings.editorPadding }}px</span>
            <button class="btn-icon size-btn"
              @click="settings.setEditorPadding(Math.min(150, settings.editorPadding + 5))">+</button>
          </div>
        </div>

        <!-- 에디터 너비 -->
        <div class="setting-item">
          <span class="setting-name">에디터 너비</span>
          <select v-model="settings.editorWidth" @change="settings.setEditorWidth($event.target.value)"
            class="input select">
            <option value="480px">모바일 (480px)</option>
            <option value="720px">태블릿 (720px)</option>
            <option value="960px">데스크탑 (960px)</option>
            <option value="1200px">와이드 (1200px)</option>
            <option value="100%">꽉 차게 (100%)</option>
          </select>
        </div>

        <!-- 커스텀 색상 편집기 -->
        <div v-if="settings.theme === 'custom'" class="custom-colors">
          <div class="custom-colors-header">
            <span class="custom-colors-title">색상 편집</span>
            <button class="btn btn-ghost btn-sm" @click="resetCustomColors">↺ 다크 기반 초기화</button>
          </div>
          <div class="color-grid">
            <div class="color-item" v-for="(label, key) in COLOR_LABELS" :key="key">
              <span class="color-label">{{ label }}</span>
              <div class="color-inputs">
                <input type="color" :value="settings.customColors[key] || '#000000'"
                  @input="settings.setCustomColor(key, $event.target.value)" class="color-picker" :title="key" />
                <input type="text" :value="settings.customColors[key] || '#000000'"
                  @change="onHexInput(key, $event.target.value)" class="hex-input" maxlength="7" placeholder="#000000"
                  spellcheck="false" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 자동 임시 저장 설정 -->
      <div class="settings-section">
        <label class="settings-label">자동 임시 저장 및 보안</label>
        <p class="settings-desc">
          초기값은 <code>.env</code> 파일의 설정을 따릅니다.
        </p>

        <div class="setting-item">
          <span class="setting-name">자동 임시 저장 사용</span>
          <label class="toggle">
            <input type="checkbox" :checked="settings.autosaveEnabled"
              @change="settings.setAutosaveEnabled($event.target.checked)">
            <span class="slider"></span>
          </label>
        </div>

        <div class="setting-item" :class="{ 'disabled-item': !settings.autosaveEnabled }">
          <span class="setting-name">저장 주기</span>
          <select :value="settings.autosaveMinutes" @change="settings.setAutosaveMinutes(Number($event.target.value))"
            class="input select" :disabled="!settings.autosaveEnabled">
            <option :value="1">1분마다</option>
            <option :value="3">3분마다</option>
            <option :value="5">5분마다</option>
            <option :value="10">10분마다</option>
            <option :value="30">30분마다</option>
          </select>
        </div>

        <p class="settings-desc" style="margin-top:8px">
          즉시 저장: <kbd>Ctrl</kbd> + <kbd>S</kbd>
        </p>

        <div class="setting-item"
          style="margin-top: 24px; border-top: 1px dashed var(--border-soft); padding-top: 16px;">
          <span class="setting-name" style="color: var(--warning)">자동 잠금 시간</span>
          <select :value="settings.autoLockTimeout" @change="settings.setAutoLockTimeout(Number($event.target.value))"
            class="input select">
            <option :value="0">사용 안 함</option>
            <option :value="5">5분 후</option>
            <option :value="10">10분 후</option>
            <option :value="15">15분 후</option>
            <option :value="30">30분 후</option>
            <option :value="60">1시간 후</option>
          </select>
        </div>
        <p class="settings-desc" style="margin-top:8px">
          방치 시 자동으로 보관함이 잠깁니다. (자동 로컬 임시 저장 포함)
        </p>
      </div>

      <!-- Drive 폴더 및 바로가기 -->
      <div class="settings-section">
        <label class="settings-label">Google Drive 연동</label>
        <p class="settings-desc">소설 파일이 저장되는 루트 폴더 및 웹 드라이브 바로가기</p>

        <div class="setting-item" style="justify-content: flex-start; gap: 12px; align-items: center;">
          <span
            style="font-family: 'Outfit', monospace; font-size: 15px; font-weight: 600; color: var(--accent); background: var(--bg-hover); padding: 4px 8px; border-radius: 4px; letter-spacing: 0.5px;">
            {{ folderName }}
          </span>
          <span v-if="drive.rootFolderId" style="font-size: 11px; color: var(--success); font-weight: 600;">✓ 연결됨</span>
          <span v-else style="font-size: 11px; color: var(--danger); font-weight: 600;">미연결</span>

          <a v-if="drive.rootFolderId" :href="`https://drive.google.com/drive/folders/${drive.rootFolderId}`"
            target="_blank" class="btn btn-ghost settings-link" style="padding: 4px 8px; margin-left: auto;">
            📁 웹에서 열기 →
          </a>
        </div>
      </div>

      <div class="modal-footer" style="justify-content: space-between; align-items: center;">
        <span class="app-version" @click="handleVersionClick" :class="{ 'egg-active': isEggActive }" title="버전 정보">
          v1.0.3 {{ isEggActive ? '✨' : '' }}
        </span>
        <button class="btn btn-ghost" @click="emit('close')">닫기</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { useDriveApi } from '../stores/drive-api'

const settings = useSettingsStore()
const drive = useDriveApi()
const emit = defineEmits(['close'])
const folderName = computed(() => import.meta.env.VITE_DRIVE_FOLDER_NAME || 'NovelUp')

// 커스텀 색상 편집 항목 (변수명 → 한국어 라벨)
const COLOR_LABELS = {
  '--bg-base': '배경 기본색',
  '--bg-surface': '사이드바/툴바',
  '--bg-elevated': '드롭다운 배경',
  '--bg-hover': '호버 배경',
  '--accent': '포인트 색',
  '--accent-soft': '포인트 연한 색',
  '--text-primary': '본문 글자색',
  '--text-secondary': '보조 글자색',
  '--border': '테두리 색',
}

// hex 직접 입력 처리 (#xxxxxx 검증)
function onHexInput(key, val) {
  const hex = val.trim()
  if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    settings.setCustomColor(key, hex)
  }
}

// 다크 테마 기반으로 커스텀 색상 초기화
function resetCustomColors() {
  for (const key of Object.keys(COLOR_LABELS)) {
    const darkDefaults = {
      '--bg-base': '#0f0f1a',
      '--bg-surface': '#1a1a2e',
      '--bg-elevated': '#16213e',
      '--bg-hover': '#1e2a45',
      '--accent': '#7c6af4',
      '--accent-soft': '#9d8ff7',
      '--text-primary': '#e8e8f0',
      '--text-secondary': '#8888aa',
      '--border': '#2a2a45',
    }
    settings.setCustomColor(key, darkDefaults[key])
  }
}

// ─── 설정 모달 이스터에그 (MLP) ───
const clickCount = ref(0)
const isEggActive = ref(false)

function handleVersionClick() {
  if (isEggActive.value) return
  clickCount.value++
  if (clickCount.value >= 5) {
    isEggActive.value = true
    alert("🎉 항상 Sogno와 함께 멋진 이야기를 만들어가 주셔서 감사합니다!\n당신의 모든 글쓰기를 응원하는 마음을 담아, 마법 지팡이를 드립니다.")
    document.body.classList.add('magic-cursor-egg')
  }
}
</script>

<style scoped>
.settings-section {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-soft);
}

.settings-section:last-of-type {
  border-bottom: none;
  margin-bottom: 0;
}

.settings-label {
  display: block;
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 4px;
}

.settings-desc {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.7;
  margin-bottom: 8px;
}

.settings-value {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-muted);
}

.folder-badge {
  padding: 2px 8px;
  background: var(--accent-glow);
  color: var(--accent-soft);
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
}

.settings-link {
  text-decoration: none;
  font-size: 13px;
}

/* 자동저장 상태 표 */
.autosave-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 4px;
}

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

.autosave-val {
  font-weight: 600;
}

.val-on {
  color: var(--success);
}

.val-off {
  color: var(--danger);
}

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

.setting-item:last-child {
  margin-bottom: 0;
}

.setting-name {
  font-size: 13px;
  color: var(--text-primary);
  font-weight: 500;
  min-width: 80px;
}

.select {
  padding: 6px 10px;
  height: auto;
  flex: 1;
}

/* 글자 크기 슬라이더 */
.font-size-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
}

.size-btn {
  font-size: 11px;
  padding: 4px;
  width: 24px;
  height: 24px;
  background: transparent;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.size-btn:hover {
  background: var(--bg-hover);
  border-color: var(--border);
}

.size-slider {
  flex: 1;
  appearance: none;
  -webkit-appearance: none;
  height: 4px;
  background: var(--border);
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}

.size-slider::-webkit-slider-thumb {
  appearance: none;
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  background: var(--accent);
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 6px var(--accent-glow);
}

.size-badge {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-soft);
  min-width: 38px;
  text-align: right;
  flex-shrink: 0;
}

/* 커스텀 색상 편집기 */
.custom-colors {
  margin-top: 14px;
  padding: 14px;
  background: var(--bg-base);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-soft);
}

.custom-colors-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.custom-colors-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.btn-sm {
  padding: 3px 8px;
  font-size: 11px;
}

.color-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.color-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-label {
  font-size: 12px;
  color: var(--text-secondary);
  flex: 1;
  min-width: 90px;
}

.color-inputs {
  display: flex;
  align-items: center;
  gap: 6px;
}

.color-picker {
  appearance: none;
  -webkit-appearance: none;
  border: none;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  padding: 0;
  background: transparent;
  flex-shrink: 0;
}

.color-picker::-webkit-color-swatch-wrapper {
  padding: 0;
}

.color-picker::-webkit-color-swatch {
  border: 1px solid var(--border);
  border-radius: 5px;
}

.hex-input {
  width: 82px;
  padding: 4px 7px;
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  font-family: monospace;
  font-size: 12px;
  outline: none;
  transition: border-color var(--transition);
}

.hex-input:focus {
  border-color: var(--accent);
}

/* Toggle Switch Styles */
.toggle {
  position: relative;
  display: inline-block;
  width: 40px;
  height: 20px;
  flex-shrink: 0;
}

.toggle input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: var(--border);
  transition: .4s;
  border-radius: 20px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 16px;
  width: 16px;
  left: 2px;
  bottom: 2px;
  background-color: white;
  transition: .4s;
  border-radius: 50%;
}

input:checked+.slider {
  background-color: var(--success);
}

input:checked+.slider:before {
  transform: translateX(20px);
}

.disabled-item {
  opacity: 0.5;
  pointer-events: none;
}

.app-version {
  font-size: 11px;
  color: var(--text-muted);
  font-family: monospace;
  cursor: pointer;
  user-select: none;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s;
}

.app-version:hover {
  background: var(--bg-hover);
}

.app-version.egg-active {
  color: var(--accent);
  font-weight: bold;
}
</style>

<style>
/* 전역 이스터에그 스타일 (마법 지팡이 커서) */
body.magic-cursor-egg,
body.magic-cursor-egg * {
  cursor: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><text y='20' font-size='20'>🪄</text></svg>"), auto !important;
}
</style>
