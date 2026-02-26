/**
 * useEditorPane — 독립적인 에디터 패널 상태
 * reactive() 내부 상태 사용으로 Pinia 중첩 ref 반응성 문제 방지
 */
import { reactive, watch } from 'vue'
import { useLocalStore } from '../stores/local'
import { useDriveStore } from '../stores/drive'
import { useSettingsStore } from '../stores/settings'
import { marked } from 'marked'
import TurndownService from 'turndown'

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

        try {
            const localStore = useLocalStore()
            // 오프라인 퍼스트: 로컬 DB에서 즉각 로드 (0.1초 렌더링)
            let localData = await localStore.getFileLocal(file.id)

            // 아직 본문을 한 번도 다운받지 않은 껍데기 메타데이터인 경우 (최초 동기화 직후)
            if (localData && localData.localModified === 0 && localData.syncStatus === 'remote_newer') {
                const driveStore = useDriveStore()
                try {
                    // 구글 드라이브에서 본문을 즉시 다운로드하여 덮어씁니다.
                    await driveStore.pullFile(localData)
                    // pullFile 내부에서 localData.content가 갱신됨
                } catch (e) {
                    console.warn('가벼운 로딩 실패 - 오프라인이거나 권한이 없습니다.', e)
                }
            }

            if (localData && localData.content) {
                state.content = mdToHtml(localData.content)
            } else {
                state.content = ''
            }
        } catch (e) {
            console.error('로컬 DB 읽기 실패', e)
            state.content = ''
        }

        state.isLoadingFile = false
        _startLocalAutoSave()
    }

    function updateContent(val) {
        state.content = val
        state.isDirty = true
        state.saveStatus = 'unsaved'
    }

    async function saveFile() {
        if (!state.currentFile) return
        state.saveStatus = 'saving'

        const startTime = Date.now()

        try {
            const localStore = useLocalStore()
            const md = htmlToMd(state.content)

            // 파일 상태 정의: 기존 상태 머신 전이
            let newStatus = 'local_unsynced'

            const existing = await localStore.getFileLocal(state.currentFile.id)
            if (existing && existing.syncStatus === 'remote_newer') {
                newStatus = 'conflict' // 외부 변경분을 무시하고 덮어씀 -> 충돌 상태 고정
            }

            const updatedFile = {
                id: state.currentFile.id,
                name: state.currentFile.name,
                content: md,
                localModified: Date.now(),
                syncStatus: newStatus
            }

            await localStore.saveFileLocal(updatedFile)

            // 사이드바 목록(드라이브 스토어) 즉각 반영을 위해 파일 상태 갱신
            const driveStore = useDriveStore()
            const idx = driveStore.files.findIndex(f => f.id === updatedFile.id)
            if (idx !== -1) {
                driveStore.files[idx].syncStatus = newStatus
                driveStore.files[idx].localModified = updatedFile.localModified
            }

            // 시각적 피드백을 위해 체감 로딩 시간 최소 1초 보장
            const elapsed = Date.now() - startTime
            if (elapsed < 1000) {
                await new Promise(resolve => setTimeout(resolve, 1000 - elapsed))
            }

            state.isDirty = false
            state.saveStatus = 'saved'
            state.lastSaved = new Date()
        } catch (e) {
            console.error('로컬 DB 저장 실패', e)
            state.saveStatus = 'error'
        }
    }

    // 환경 변수 설정값에 맞춰 로컬 임시 저장 주기 적용.
    function _startLocalAutoSave() {
        if (localAutoSaveTimer) clearInterval(localAutoSaveTimer)
        if (!settings.autosaveEnabled) return
        const interval = settings.autosaveMinutes * 60 * 1000

        localAutoSaveTimer = setInterval(() => {
            if (state.isDirty) saveFile()
        }, interval)
    }

    watch(() => settings.autosaveEnabled, _startLocalAutoSave)
    watch(() => settings.autosaveMinutes, _startLocalAutoSave)

    function setFont(f) { state.fontFamily = f }
    function setFontSize(s) { state.fontSize = Math.max(70, Math.min(130, s)) }
    function setEditorAlign(a) { state.editorAlign = a }

    // state에 메서드를 직접 붙여서 반환 (reactive 객체 하나로 통합)
    return Object.assign(state, {
        openFile, updateContent, saveFile,
        setFont, setFontSize, setEditorAlign
    })
}
