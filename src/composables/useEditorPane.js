/**
 * useEditorPane — 독립적인 에디터 패널 상태
 * reactive() 내부 상태 사용으로 Pinia 중첩 ref 반응성 문제 방지
 */
import { reactive, watch } from 'vue'
import { useDriveStore } from '../stores/drive'
import { useSettingsStore } from '../stores/settings'
import { marked } from 'marked'
import TurndownService from 'turndown'

const DRAFT_KEY = 'novel_draft_'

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
function tempKey(fileId) { return `novel_temp_${fileId}` }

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

    const settings = useSettingsStore()

    let localAutoSaveTimer = null

    async function openFile(file) {
        state.isLoadingFile = true
        state.currentFile = file
        state.isDirty = false
        state.saveStatus = 'saved'

        // 임시 저장본 확인 로직
        const tempStr = localStorage.getItem(tempKey(file.id))
        let useTemp = false

        if (tempStr) {
            try {
                const tempData = JSON.parse(tempStr)
                const dateStr = new Date(tempData.timestamp).toLocaleString()
                if (confirm(`동기화되지 않은 임시 저장본(${dateStr})이 있습니다. 복구하시겠습니까?`)) {
                    state.content = tempData.content
                    state.isDirty = true
                    state.saveStatus = 'unsaved'
                    useTemp = true
                } else {
                    // 거절 시 폐기
                    localStorage.removeItem(tempKey(file.id))
                }
            } catch (e) {
                console.error('임시 저장 데이터 파싱 실패', e)
                localStorage.removeItem(tempKey(file.id))
            }
        }

        if (!useTemp) {
            try {
                const drive = useDriveStore()
                const md = await drive.getFileContent(file.id)
                state.content = mdToHtml(md)
            } catch {
                state.content = ''
            }
        }

        state.isLoadingFile = false
        _startLocalAutoSave()
    }

    function updateContent(val) {
        state.content = val
        state.isDirty = true
        state.saveStatus = 'unsaved'
    }

    function _saveToLocalTemp() {
        if (!state.currentFile || !state.content) return
        const saveData = {
            content: state.content,
            timestamp: new Date().toISOString()
        }
        localStorage.setItem(tempKey(state.currentFile.id), JSON.stringify(saveData))
        console.log(`[${saveData.timestamp}] 로컬 자동 저장 완료 (파일: ${state.currentFile.name})`)
    }

    async function saveToDrive() {
        if (!state.currentFile) return
        state.saveStatus = 'saving'
        const minDelay = new Promise(resolve => setTimeout(resolve, 600))
        try {
            const drive = useDriveStore()
            const md = htmlToMd(state.content)
            await Promise.all([drive.updateFile(state.currentFile.id, md), minDelay])

            // 드라이브 저장 성공 시 로컬 Temp 파일 지우기
            localStorage.removeItem(tempKey(state.currentFile.id))

            state.isDirty = false
            state.saveStatus = 'saved'
            state.lastSaved = new Date()
        } catch {
            await minDelay
            state.saveStatus = 'error'
        }
    }

    // 환경 변수 설정값에 맞춰 로컬 임시 저장 주기 적용.
    function _startLocalAutoSave() {
        if (localAutoSaveTimer) clearInterval(localAutoSaveTimer)
        if (!settings.autosaveEnabled) return
        const interval = settings.autosaveMinutes * 60 * 1000

        localAutoSaveTimer = setInterval(() => {
            if (state.isDirty) _saveToLocalTemp()
        }, interval)
    }

    watch(() => settings.autosaveEnabled, _startLocalAutoSave)
    watch(() => settings.autosaveMinutes, _startLocalAutoSave)

    function setFont(f) { state.fontFamily = f }
    function setFontSize(s) { state.fontSize = Math.max(70, Math.min(130, s)) }
    function setEditorAlign(a) { state.editorAlign = a }

    // state에 메서드를 직접 붙여서 반환 (reactive 객체 하나로 통합)
    return Object.assign(state, {
        openFile, updateContent, saveToDrive,
        setFont, setFontSize, setEditorAlign,
        saveToLocalTemp: _saveToLocalTemp,
    })
}
