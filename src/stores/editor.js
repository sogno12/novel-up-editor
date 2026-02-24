import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useDriveStore } from './drive'
import { marked } from 'marked'
import TurndownService from 'turndown'

const DRAFT_KEY = 'novel_draft_'
const AUTOSAVE_ENABLED = import.meta.env.VITE_AUTOSAVE_ENABLED !== 'false'
const AUTOSAVE_MINUTES = Number(import.meta.env.VITE_AUTOSAVE_INTERVAL) || 3
const AUTOSAVE_INTERVAL = AUTOSAVE_MINUTES * 60 * 1000

marked.setOptions({ breaks: true, gfm: true })

const turndown = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
})

function mdToHtml(md) {
    if (!md) return ''
    return marked.parse(md.replace(/\r\n/g, '\n').replace(/\r/g, '\n'))
}

function htmlToMd(html) {
    if (!html) return ''
    return turndown.turndown(html)
}

export const useEditorStore = defineStore('editor', () => {
    const currentFile = ref(null)
    const content = ref('')
    const isDirty = ref(false)
    const saveStatus = ref('saved')
    const isFocusMode = ref(false)
    const isLoadingFile = ref(false)  // 파일 로드 중 표시용
    const lastSaved = ref(null)
    let autoSaveTimer = null

    function draftKey(fileId) { return DRAFT_KEY + fileId }

    async function openFile(file) {
        isLoadingFile.value = true
        currentFile.value = file
        isDirty.value = false
        saveStatus.value = 'saved'

        const draft = localStorage.getItem(draftKey(file.id))
        if (draft) {
            content.value = draft
            isDirty.value = true
            saveStatus.value = 'unsaved'
        } else {
            try {
                const drive = useDriveStore()
                const md = await drive.getFileContent(file.id)
                content.value = mdToHtml(md)
            } catch (e) {
                content.value = ''
            }
        }

        isLoadingFile.value = false
        _startAutoSave()
    }

    function updateContent(val) {
        content.value = val
        isDirty.value = true
        saveStatus.value = 'unsaved'
        saveToLocal()
    }

    function saveToLocal() {
        if (!currentFile.value) return
        localStorage.setItem(draftKey(currentFile.value.id), content.value)
    }

    async function saveToDrive() {
        if (!currentFile.value) return
        saveStatus.value = 'saving'
        try {
            const drive = useDriveStore()
            const md = htmlToMd(content.value)
            await drive.updateFile(currentFile.value.id, md)
            localStorage.removeItem(draftKey(currentFile.value.id))
            isDirty.value = false
            saveStatus.value = 'saved'
            lastSaved.value = new Date()
        } catch (e) {
            saveStatus.value = 'error'
        }
    }

    function _startAutoSave() {
        if (!AUTOSAVE_ENABLED) return
        if (autoSaveTimer) clearInterval(autoSaveTimer)
        autoSaveTimer = setInterval(() => {
            if (isDirty.value) saveToDrive()
        }, AUTOSAVE_INTERVAL)
    }

    function toggleFocusMode() {
        isFocusMode.value = !isFocusMode.value
    }

    return {
        currentFile, content, isDirty, saveStatus, isFocusMode, isLoadingFile, lastSaved,
        openFile, updateContent, saveToDrive, toggleFocusMode,
    }
})
