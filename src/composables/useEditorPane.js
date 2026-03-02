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

// 빈 줄(엔터 여러 번) 보존을 위한 커스텀 규칙
turndown.addRule('emptyParagraphs', {
    filter: function (node) {
        return node.nodeName === 'P' && (node.innerHTML.trim() === '' || node.innerHTML === '<br>')
    },
    replacement: function () {
        return '\n\n'
    }
})

// TipTap에서 줄바꿈이 `<br>`로 넘어오는 경우도 빈 줄로 취급
turndown.addRule('lineBreaks', {
    filter: 'br',
    replacement: function (content, node, options) {
        // block 요소 안의 맨 끝 br은 무시 (보통 에디터 호환용)
        if (node.parentNode && node.parentNode.lastChild === node && node.parentNode.nodeName !== 'P') {
            return ''
        }
        return '\n'
    }
})

function mdToHtml(md) {
    if (!md) return ''
    // 마크다운 파싱 후 한 쌍의 연속된 줄바꿈이 빈 문단이 되도록 처리 보강 (Tiptap 호환성)
    const html = marked.parse(md.replace(/\r\n/g, '\n').replace(/\r/g, '\n'))
    // 에디터에서 빈 줄 높이를 잡으려면 <p></p> 대신 <p><br></p>가 유리함
    return html.replace(/<p><\/p>/g, '<p><br></p>')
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
        lastSaveType: 'manual',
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

    async function saveFile(saveType = 'manual') {
        if (!state.currentFile) return
        state.saveStatus = 'saving'
        state.lastSaveType = saveType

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

            // 🛠️ [FIX] 기존 레코드와 병합하여 novelId, chapterId, isSetting 등 메타데이터 보존
            const base = existing || {}
            const updatedFile = {
                ...base,                          // 기존 메타데이터 전부 보존
                id: state.currentFile.id,
                name: state.currentFile.name,
                content: md,
                localModified: Date.now(),
                syncStatus: newStatus
            }

            // 🔍 [진단] 저장 전 객체 필드 확인
            console.log(`[saveFile] 저장할 객체 필드:`, Object.keys(updatedFile), `| novelId=${updatedFile.novelId || '❌없음'}, isSetting=${updatedFile.isSetting || '❌없음'}`)

            await localStore.saveFileLocal(updatedFile)

            // 🔍 [진단] 저장 직후 DB에서 다시 읽어서 novelId 확인
            const verifyAfterSave = await localStore.getFileLocal(state.currentFile.id)
            if (verifyAfterSave) {
                console.log(`[saveFile] DB 재확인: novelId=${verifyAfterSave.novelId || '❌없음'}, isSetting=${verifyAfterSave.isSetting}, chapterId=${verifyAfterSave.chapterId || 'null'}`)
            }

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

            // 🔍 [진단] 저장 완료 후 파일 트리 덤프
            const driveStoreForDump = useDriveStore()
            await driveStoreForDump._dumpLocalFileTree('파일저장')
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
            if (state.isDirty) saveFile('auto')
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
