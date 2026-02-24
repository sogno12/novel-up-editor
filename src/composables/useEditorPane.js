/**
 * useEditorPane — 독립적인 에디터 패널 상태
 * reactive() 내부 상태 사용으로 Pinia 중첩 ref 반응성 문제 방지
 */
import { reactive } from 'vue'
import { useDriveStore } from '../stores/drive'
import { marked } from 'marked'
import TurndownService from 'turndown'

const DRAFT_KEY = 'novel_draft_'
const AUTOSAVE_ENABLED = import.meta.env.VITE_AUTOSAVE_ENABLED !== 'false'
const AUTOSAVE_MINUTES = Number(import.meta.env.VITE_AUTOSAVE_INTERVAL) || 3
const AUTOSAVE_INTERVAL = AUTOSAVE_MINUTES * 60 * 1000

marked.setOptions({ breaks: true, gfm: true })
const turndown = new TurndownService({ headingStyle: 'atx', hr: '---', bulletListMarker: '-' })

function mdToHtml(md) {
    if (!md) return ''
    return marked.parse(md.replace(/\r\n/g, '\n').replace(/\r/g, '\n'))
}
function htmlToMd(html) {
    if (!html) return ''
    return turndown.turndown(html)
}
function draftKey(fileId) { return DRAFT_KEY + fileId }

export function useEditorPane(defaults = {}) {
    // 모든 상태를 reactive() 하나로 관리 — 중첩 ref 문제 없음
    const state = reactive({
        currentFile: null,
        content: '',
        isDirty: false,
        saveStatus: 'saved',
        isLoadingFile: false,
        lastSaved: null,
        fontFamily: defaults.fontFamily || 'serif',
        fontSize: defaults.fontSize || 100,
        editorAlign: defaults.editorAlign || 'center',
        editorWidth: defaults.editorWidth || '720px',
    })

    let autoSaveTimer = null

    async function openFile(file) {
        state.isLoadingFile = true
        state.currentFile = file
        state.isDirty = false
        state.saveStatus = 'saved'

        const draft = localStorage.getItem(draftKey(file.id))
        if (draft) {
            state.content = draft
            state.isDirty = true
            state.saveStatus = 'unsaved'
        } else {
            try {
                const drive = useDriveStore()
                const md = await drive.getFileContent(file.id)
                state.content = mdToHtml(md)
            } catch {
                state.content = ''
            }
        }

        state.isLoadingFile = false
        _startAutoSave()
    }

    function updateContent(val) {
        state.content = val
        state.isDirty = true
        state.saveStatus = 'unsaved'
        _saveToLocal()
    }

    function _saveToLocal() {
        if (!state.currentFile) return
        localStorage.setItem(draftKey(state.currentFile.id), state.content)
    }

    async function saveToDrive() {
        if (!state.currentFile) return
        state.saveStatus = 'saving'
        const minDelay = new Promise(resolve => setTimeout(resolve, 600))
        try {
            const drive = useDriveStore()
            const md = htmlToMd(state.content)
            await Promise.all([drive.updateFile(state.currentFile.id, md), minDelay])
            localStorage.removeItem(draftKey(state.currentFile.id))
            state.isDirty = false
            state.saveStatus = 'saved'
            state.lastSaved = new Date()
        } catch {
            await minDelay
            state.saveStatus = 'error'
        }
    }

    function _startAutoSave() {
        if (!AUTOSAVE_ENABLED) return
        if (autoSaveTimer) clearInterval(autoSaveTimer)
        autoSaveTimer = setInterval(() => {
            if (state.isDirty) saveToDrive()
        }, AUTOSAVE_INTERVAL)
    }

    function setFont(f) { state.fontFamily = f }
    function setFontSize(s) { state.fontSize = Math.max(70, Math.min(130, s)) }
    function setEditorAlign(a) { state.editorAlign = a }

    // state에 메서드를 직접 붙여서 반환 (reactive 객체 하나로 통합)
    return Object.assign(state, {
        openFile, updateContent, saveToDrive,
        setFont, setFontSize, setEditorAlign,
    })
}
