/**
 * useEditorPane — 독립적인 에디터 패널 상태
 * reactive() 내부 상태 사용으로 Pinia 중첩 ref 반응성 문제 방지
 *
 * [변경] content를 MD 원문 그대로 보관. HTML 변환 없음.
 */
import { reactive, watch } from 'vue'
import { useLocalStore } from '../stores/local'
import { useNovelsStore, syncStatus } from '../stores/novels'
import { useSettingsStore } from '../stores/settings'

export function useEditorPane(defaults = {}) {

    // 모든 상태를 reactive() 하나로 관리 — 중첩 ref 문제 없음
    const state = reactive({
        currentFile: null,
        content: '',        // MD 원문 그대로 보관
        isDirty: false,
        saveStatus: 'saved',
        isLoadingFile: false,
        lastSaved: null,
        fontFamily: defaults.fontFamily || 'serif',
        fontSize: defaults.fontSize || 100,
        editorAlign: defaults.editorAlign || 'center',
        editorWidth: defaults.editorWidth || '720px',
        lineHeight: defaults.lineHeight || 2.0,
        editorPadding: defaults.editorPadding || 20,
        paragraphSpacing: defaults.paragraphSpacing || 100,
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
            // 오프라인 퍼스트: 로컬 DB에서 즉각 로드
            let localData = await localStore.getFileLocal(file.id)

            // 아직 본문을 한 번도 다운받지 않은 껍데기 메타데이터인 경우 (최초 동기화 직후)
            if (localData && localData.localModified === 0 && localData.syncStatus === 'remote_newer') {
                const novelsStore = useNovelsStore()
                try {
                    // 로컬 DB에 저장된 메타데이터를 기반으로 파일 다운로드
                    await novelsStore.pullFile(localData)
                    // 로컬 DB에 저장된 메타데이터를 기반으로 파일 로컬 저장
                    await localStore.saveFileLocal(localData)
                } catch (e) {
                    console.warn('가벼운 로딩 실패 - 오프라인이거나 권한이 없습니다.', e)
                }
            }

            // [변경] MD 원문 그대로 content에 저장
            if (localData && localData.content) {
                state.content = localData.content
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

            // [변경] content가 이미 MD 원문이므로 변환 없이 그대로 저장
            const md = state.content

            // 파일 상태 정의: 기존 상태 머신 전이
            let newStatus = syncStatus.local_unsynced

            const existing = await localStore.getFileLocal(state.currentFile.id)
            if (existing && existing.syncStatus === syncStatus.remote_newer) {
                newStatus = syncStatus.conflict // 외부 변경분을 무시하고 덮어씀 -> 충돌 상태 고정
            }

            // [FIX] 기존 레코드와 병합하여 novelId, chapterId, isSetting 등 메타데이터 보존
            const base = existing || {}
            const updatedFile = {
                ...base,                          // 기존 메타데이터 전부 보존
                id: state.currentFile.id,
                name: state.currentFile.name,
                content: md,
                localModified: Date.now(),
                syncStatus: newStatus
            }

            console.log(`[saveFile] 저장할 객체 필드:`, Object.keys(updatedFile), `| novelId=${updatedFile.novelId || '❌없음'}, isSetting=${updatedFile.isSetting || '❌없음'}`)

            await localStore.saveFileLocal(updatedFile)

            // 🔍 [진단] 저장 직후 DB에서 다시 읽어서 novelId 확인
            const verifyAfterSave = await localStore.getFileLocal(state.currentFile.id)
            if (verifyAfterSave) {
                console.log(`[saveFile] DB 재확인: novelId=${verifyAfterSave.novelId || '❌없음'}, isSetting=${verifyAfterSave.isSetting}, chapterId=${verifyAfterSave.chapterId || 'null'}`)
            }

            // 사이드바 목록(드라이브 스토어) 즉각 반영을 위해 파일 상태 갱신
            const novelsStore = useNovelsStore()
            const idx = novelsStore.files.findIndex(f => f.id === updatedFile.id)
            if (idx !== -1) {
                novelsStore.files[idx].syncStatus = newStatus
                novelsStore.files[idx].localModified = updatedFile.localModified
            }

            // 🔒 [수동 모드] 큐에 등록 (conflict 상태는 수동 해결 대상이므로 제외)
            if (newStatus === syncStatus.local_unsynced) {
                const { useSyncQueueStore } = await import('../stores/syncQueue')
                useSyncQueueStore().enqueue(state.currentFile.id)
            }

            // 시각적 피드백을 위해 최소 1초 보장
            const elapsed = Date.now() - startTime
            if (elapsed < 1000) {
                await new Promise(resolve => setTimeout(resolve, 1000 - elapsed))
            }

            state.isDirty = false
            state.saveStatus = 'saved'
            state.lastSaved = new Date()

            // [진단] 로컬 파일 트리 확인
            const novelsStoreForDump = useNovelsStore()
            await novelsStoreForDump._dumpLocalFileTree('파일저장')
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

    // 사용자 전환 시 에디터 상태 완전 초기화
    function reset() {
        if (localAutoSaveTimer) {
            clearInterval(localAutoSaveTimer)
            localAutoSaveTimer = null
        }
        state.currentFile = null
        state.content = ''
        state.isDirty = false
        state.saveStatus = 'saved'
        state.isLoadingFile = false
        state.lastSaved = null
    }

    // state에 메서드를 직접 붙여서 반환 (reactive 객체 하나로 통합)
    return Object.assign(state, {
        openFile, updateContent, saveFile,
        setFont, setFontSize, setEditorAlign, reset
    })
}
