import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useLocalStore } from './local'
import { useSettingsStore } from './settings'
import { marked } from 'marked'
import TurndownService from 'turndown'

const DRAFT_KEY = 'novel_draft_'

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

    const settings = useSettingsStore()

    async function openFile(file) {
        isLoadingFile.value = true
        currentFile.value = file
        isDirty.value = false
        saveStatus.value = 'saved'

        try {
            const localStore = useLocalStore()
            let localData = await localStore.getFileLocal(file.id)

            if (localData && localData.localModified === 0 && localData.syncStatus === 'remote_newer') {
                const driveStore = useDriveStore()
                try {
                    await driveStore.pullFile(localData)
                } catch (e) {
                    console.warn('가벼운 로딩 실패 - 오프라인이거나 권한이 없습니다.', e)
                }
            }

            if (localData && localData.content) {
                content.value = mdToHtml(localData.content)
            } else {
                content.value = ''
            }
        } catch (e) {
            console.error('로컬 DB 읽기 실패', e)
            content.value = ''
        }

        isLoadingFile.value = false
        _startAutoSave()
    }

    function updateContent(val) {
        content.value = val
        isDirty.value = true
        saveStatus.value = 'unsaved'
    }

    async function saveFile() {
        if (!currentFile.value) return
        saveStatus.value = 'saving'
        try {
            const localStore = useLocalStore()
            const md = htmlToMd(content.value)

            let newStatus = 'local_unsynced'
            const existing = await localStore.getFileLocal(currentFile.value.id)
            if (existing && existing.syncStatus === 'remote_newer') {
                newStatus = 'conflict'
            }

            // 🛠️ [FIX] 기존 레코드와 병합하여 novelId, chapterId, isSetting 등 메타데이터 보존
            const base = existing || {}
            const updatedFile = {
                ...base,                          // 기존 메타데이터 전부 보존
                id: currentFile.value.id,
                name: currentFile.value.name,
                content: md,
                localModified: Date.now(),
                syncStatus: newStatus
            }

            // 🔍 [진단] 저장 전 객체 필드 확인
            console.log(`[editor.saveFile] 저장할 객체 필드:`, Object.keys(updatedFile), `| novelId=${updatedFile.novelId || '❌없음'}, isSetting=${updatedFile.isSetting || '❌없음'}`)

            await localStore.saveFileLocal(updatedFile)

            // 🔍 [진단] 저장 직후 DB에서 다시 읽어서 novelId 확인
            const verifyAfterSave = await localStore.getFileLocal(currentFile.value.id)
            if (verifyAfterSave) {
                console.log(`[editor.saveFile] DB 재확인: novelId=${verifyAfterSave.novelId || '❌없음'}, isSetting=${verifyAfterSave.isSetting}, chapterId=${verifyAfterSave.chapterId || 'null'}`)
            }

            isDirty.value = false
            saveStatus.value = 'saved'
            lastSaved.value = new Date()

            // 🔍 [진단] 저장 완료 후 파일 트리 덤프
            const { useDriveStore } = await import('./drive')
            const driveStore = useDriveStore()
            await driveStore._dumpLocalFileTree('editor.파일저장')
        } catch (e) {
            saveStatus.value = 'error'
        }
    }

    function _startAutoSave() {
        if (autoSaveTimer) clearInterval(autoSaveTimer)
        if (!settings.autosaveEnabled) return
        const interval = settings.autosaveMinutes * 60 * 1000
        autoSaveTimer = setInterval(() => {
            if (isDirty.value) saveFile()
        }, interval)
    }

    watch(() => settings.autosaveEnabled, _startAutoSave)
    watch(() => settings.autosaveMinutes, _startAutoSave)

    function toggleFocusMode() {
        isFocusMode.value = !isFocusMode.value
    }

    return {
        currentFile, content, isDirty, saveStatus, isFocusMode, isLoadingFile, lastSaved,
        openFile, updateContent, saveFile, toggleFocusMode,
    }
})
