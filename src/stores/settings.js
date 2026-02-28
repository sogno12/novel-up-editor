import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

const STORAGE_KEY = 'novel_settings'

const THEMES = {
    dark: {
        '--bg-base': '#0f0f1a',
        '--bg-surface': '#1a1a2e',
        '--bg-elevated': '#16213e',
        '--bg-hover': '#1e2a45',
        '--accent': '#7c6af4',
        '--accent-soft': '#9d8ff7',
        '--accent-glow': 'rgba(124,106,244,0.25)',
        '--text-primary': '#e8e8f0',
        '--text-secondary': '#8888aa',
        '--text-muted': '#555577',
        '--border': '#2a2a45',
        '--border-soft': '#1e1e38',
        '--success': '#4caf8a',
        '--warning': '#f0a050',
        '--danger': '#e05555',
    },
    light: {
        '--bg-base': '#f5f5f5',
        '--bg-surface': '#ffffff',
        '--bg-elevated': '#efefef',
        '--bg-hover': '#e8e8f0',
        '--accent': '#5a4fcf',
        '--accent-soft': '#7c70e8',
        '--accent-glow': 'rgba(90,79,207,0.15)',
        '--text-primary': '#1a1a2e',
        '--text-secondary': '#555577',
        '--text-muted': '#9999bb',
        '--border': '#d0d0e0',
        '--border-soft': '#e0e0ee',
        '--success': '#2e8b57',
        '--warning': '#d08030',
        '--danger': '#c04040',
    },
    sepia: {
        '--bg-base': '#1c1610',
        '--bg-surface': '#2a221a',
        '--bg-elevated': '#241e16',
        '--bg-hover': '#312820',
        '--accent': '#c8a96e',
        '--accent-soft': '#dbbf89',
        '--accent-glow': 'rgba(200,169,110,0.2)',
        '--text-primary': '#f0e6d0',
        '--text-secondary': '#b0956e',
        '--text-muted': '#7a6040',
        '--border': '#3d3020',
        '--border-soft': '#2e2418',
        '--success': '#7ab87a',
        '--warning': '#c8a050',
        '--danger': '#c06050',
    },
}

const FONTS = {
    outfit: "'Outfit', 'Noto Sans KR', sans-serif",
    serif: "'Noto Serif KR', serif",
    sans: "'Noto Sans KR', sans-serif",
    nanum: "'Nanum Myeongjo', serif",
}

export const useSettingsStore = defineStore('settings', () => {
    // 저장된 설정 로드
    const saved = (() => {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {} } catch { return {} }
    })()

    const autosaveEnabled = ref(saved.autosaveEnabled ?? (import.meta.env.VITE_AUTOSAVE_ENABLED !== 'false'))
    const autosaveMinutes = ref(saved.autosaveMinutes ?? (Number(import.meta.env.VITE_AUTOSAVE_INTERVAL) || 3))
    const autoLockTimeout = ref(saved.autoLockTimeout ?? (Number(import.meta.env.VITE_AUTOLOCK_TIMEOUT_MINUTES) || 0))

    const theme = ref(saved.theme || 'dark')
    const fontFamily = ref(saved.fontFamily || 'serif')
    const fontSize = ref(saved.fontSize || 100)
    const lineHeight = ref(saved.lineHeight || 2.0)
    const paragraphSpacing = ref(saved.paragraphSpacing || 50)
    const editorPadding = ref(saved.editorPadding !== undefined ? saved.editorPadding : 20)
    const editorWidth = ref(saved.editorWidth || '720px')
    const editorAlign = ref(saved.editorAlign || 'center')
    // 커스텀 색상 (theme === 'custom' 일 때 사용)
    const customColors = ref(saved.customColors || {
        '--bg-base': '#0f0f1a',
        '--bg-surface': '#1a1a2e',
        '--bg-elevated': '#16213e',
        '--bg-hover': '#1e2a45',
        '--accent': '#7c6af4',
        '--accent-soft': '#9d8ff7',
        '--text-primary': '#e8e8f0',
        '--text-secondary': '#8888aa',
        '--border': '#2a2a45',
    })

    function applyAll() {
        applyTheme(theme.value)
        applyFont(fontFamily.value)
        applyFontSize(fontSize.value)
        applyEditorWidth(editorWidth.value)
        applyEditorAlign(editorAlign.value)
    }

    function applyTheme(t) {
        const root = document.documentElement
        const vars = t === 'custom' ? buildCustomVars() : THEMES[t] || THEMES.dark
        for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
        // 프리셋 테마 외 값 초기화를 위해 data-theme 속성도 설정
        root.setAttribute('data-theme', t)
    }

    function buildCustomVars() {
        // 커스텀은 dark를 기반으로 사용자 지정 색상만 덮어씀
        return { ...THEMES.dark, ...customColors.value }
    }

    function applyFont(f) {
        document.documentElement.style.setProperty('--font-family-prose', FONTS[f] || FONTS.serif)
    }

    function applyFontSize(s) {
        document.documentElement.style.setProperty('--font-size-ratio', s)
    }

    function applyEditorWidth(w) {
        document.documentElement.style.setProperty('--editor-max-width', w)
    }

    function applyEditorAlign(a) {
        document.documentElement.style.setProperty('--editor-align', a)
    }

    function setLineHeight(h) {
        lineHeight.value = h
        save()
    }

    function setParagraphSpacing(p) {
        paragraphSpacing.value = p
        save()
    }

    function setEditorPadding(p) {
        editorPadding.value = p
        save()
    }

    function setTheme(t) {
        theme.value = t
        applyTheme(t)
        save()
    }

    function setCustomColor(varName, value) {
        customColors.value = { ...customColors.value, [varName]: value }
        if (theme.value === 'custom') applyTheme('custom')
        save()
    }

    function setFont(f) {
        fontFamily.value = f
        applyFont(f)
        save()
    }

    function setFontSize(s) {
        fontSize.value = s
        applyFontSize(s)
        save()
    }

    function setEditorWidth(w) {
        editorWidth.value = w
        applyEditorWidth(w)
        save()
    }

    function setEditorAlign(a) {
        editorAlign.value = a
        applyEditorAlign(a)
        save()
    }

    function setAutosaveEnabled(e) {
        autosaveEnabled.value = e
        save()
    }

    function setAutosaveMinutes(m) {
        autosaveMinutes.value = m
        save()
    }

    function setAutoLockTimeout(m) {
        autoLockTimeout.value = m
        save()
    }

    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            theme: theme.value,
            fontFamily: fontFamily.value,
            fontSize: fontSize.value,
            lineHeight: lineHeight.value,
            paragraphSpacing: paragraphSpacing.value,
            editorPadding: editorPadding.value,
            editorWidth: editorWidth.value,
            editorAlign: editorAlign.value,
            customColors: customColors.value,
            autosaveEnabled: autosaveEnabled.value,
            autosaveMinutes: autosaveMinutes.value,
            autoLockTimeout: autoLockTimeout.value,
        }))
    }

    return {
        theme, fontFamily, fontSize, lineHeight, paragraphSpacing, editorPadding, customColors, editorWidth, editorAlign, autosaveEnabled, autosaveMinutes, autoLockTimeout,
        applyAll, setTheme, setFont, setFontSize, setLineHeight, setParagraphSpacing, setEditorPadding, setCustomColor, setEditorWidth, setEditorAlign, setAutosaveEnabled, setAutosaveMinutes, setAutoLockTimeout,
        THEMES: Object.keys(THEMES),
        FONTS: Object.keys(FONTS),
    }
})
