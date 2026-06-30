import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

export const useSettingsStore = defineStore('settings', () => {
  const theme = ref(localStorage.getItem('setting_theme') || 'dark')
  const fontFamily = ref(localStorage.getItem('setting_font') || 'serif')
  const fontSize = ref(Number(localStorage.getItem('setting_font_size')) || 115)
  const lineHeight = ref(Number(localStorage.getItem('setting_line_height')) || 2.1)
  const paragraphSpacing = ref(Number(localStorage.getItem('setting_para_spacing')) || 16)
  const padding = ref(Number(localStorage.getItem('setting_padding')) || 24)
  const editorWidth = ref(localStorage.getItem('setting_editor_width') || '720px')
  const textColor = ref(localStorage.getItem('setting_text_color') || 'default')

  // 설정 변경 시 로컬 스토리지에 자동 백업
  watch([theme, fontFamily, fontSize, lineHeight, paragraphSpacing, padding, editorWidth, textColor], () => {
    localStorage.setItem('setting_theme', theme.value)
    localStorage.setItem('setting_font', fontFamily.value)
    localStorage.setItem('setting_font_size', String(fontSize.value))
    localStorage.setItem('setting_line_height', String(lineHeight.value))
    localStorage.setItem('setting_para_spacing', String(paragraphSpacing.value))
    localStorage.setItem('setting_padding', String(padding.value))
    localStorage.setItem('setting_editor_width', editorWidth.value)
    localStorage.setItem('setting_text_color', textColor.value)
  })

  return {
    theme,
    fontFamily,
    fontSize,
    lineHeight,
    paragraphSpacing,
    padding,
    editorWidth,
    textColor
  }
})
