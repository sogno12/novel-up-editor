import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useDriveStore } from './drive'
import { marked } from 'marked'
import TurndownService from 'turndown'

const DRAFT_KEY = 'novel_draft_'
const AUTOSAVE_ENABLED = import.meta.env.VITE_AUTOSAVE_ENABLED !== 'false'
const AUTOSAVE_MINUTES = Number(import.meta.env.VITE_AUTOSAVE_INTERVAL) || 3
const AUTOSAVE_INTERVAL = AUTOSAVE_MINUTES * 60 * 1000

// marked 설정 - 줄바꿈을 <br>로 처리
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
    const currentFile = ref(null)  // { id, name }
    const content = ref('')
    const isDirty = ref(false)
    const saveStatus = ref('saved') // 'saved' | 'saving' | 'unsaved' | 'error'
    const isFocusMode = ref(false)
    const isOpeningFile = ref(false) // Flag to prevent initial content load from triggering isDirty
    const lastSaved = ref(null)   // Date 객체
    let autoSaveTimer = null

    function draftKey(fileId) { return DRAFT_KEY + fileId }

    async function openFile(file) {
        // 파일 전환 시 localStorage에 임시저장만 (Drive 저장 여부는 Sidebar 모달에서 결정)
        if (isDirty.value && currentFile.value) {
            await saveToLocal()
        }
        isOpeningFile.value = true // Set flag before changing content
        currentFile.value = file
        isDirty.value = false
        saveStatus.value = 'saved'
        // localStorage 임시저장 확인 (이미 HTML로 저장됨)
        const draft = localStorage.getItem(draftKey(file.id))
        if (draft) {
            content.value = draft
            isDirty.value = true
            saveStatus.value = 'unsaved'
        } else {
            // Drive에서 로드 → MD를 HTML로 변환
            try {
                const drive = useDriveStore()
                const md = await drive.getFileContent(file.id)
                content.value = mdToHtml(md)
            } catch (e) {
                content.value = ''
            }
        }

        // Reset flag after a short delay to allow Vue to update Editor.vue and fire any initial onUpdate events
        setTimeout(() => {
            isOpeningFile.value = false
        }, 50)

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
            // HTML → MD로 변환 후 Drive에 저장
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

    // 현재 파일 draft 삭제 (저장 안 하고 이동할 때)
    function discardDraft() {
        if (currentFile.value) {
            localStorage.removeItem(draftKey(currentFile.value.id))
        }
        isDirty.value = false
    }

    function toggleFocusMode() {
        isFocusMode.value = !isFocusMode.value
    }

    return {
        currentFile, content, isDirty, saveStatus, isFocusMode, isOpeningFile, lastSaved,
        openFile, updateContent, saveToDrive, toggleFocusMode, discardDraft
    }
})
