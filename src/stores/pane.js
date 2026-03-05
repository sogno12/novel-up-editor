import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useEditorPane } from '../composables/useEditorPane'
import { useSettingsStore } from './settings'
import { useUiStore } from './uiStore'

export const usePaneStore = defineStore('pane', () => {
    const isMobile = ref(window.innerWidth <= 768)
    const isSidebarOpen = ref(!isMobile.value)

    function makeDefaults() {
        const settings = useSettingsStore()
        return {
            fontFamily: settings.fontFamily,
            fontSize: settings.fontSize,
            editorAlign: settings.editorAlign,
            editorWidth: settings.editorWidth,
            lineHeight: settings.lineHeight,
            editorPadding: settings.editorPadding,
            paragraphSpacing: settings.paragraphSpacing
        }
    }

    // useEditorPane()이 이미 reactive() 객체를 반환 — 이중 감싸기 불필요
    const leftPane = useEditorPane(makeDefaults())
    const rightPane = useEditorPane(makeDefaults())

    const splitEnabled = ref(false)
    const activePane = ref('left') // 'left' | 'right'

    function setActivePane(side) {
        activePane.value = side
    }

    function toggleSplit() {
        if (!splitEnabled.value && window.innerWidth <= 768) {
            const ui = useUiStore()
            ui.showAlert('모바일 화면에서는 분할창을 사용할 수 없습니다.')
            return
        }

        splitEnabled.value = !splitEnabled.value
        if (splitEnabled.value) {
            const defaults = makeDefaults()
            rightPane.fontFamily = defaults.fontFamily
            rightPane.fontSize = defaults.fontSize
            rightPane.lineHeight = defaults.lineHeight
            rightPane.editorPadding = defaults.editorPadding
            rightPane.paragraphSpacing = defaults.paragraphSpacing
            activePane.value = 'right'
        } else {
            activePane.value = 'left'
            if (rightPane.isDirty && rightPane.currentFile) {
                rightPane.saveFile()
                const ui = useUiStore()
                setTimeout(() => ui.showAlert(`우측 패널이 닫혔습니다. 작성 중이던 내용은 '${rightPane.currentFile.name}'에 자동 저장되었습니다.`), 100)
            }
        }
    }

    async function openInActive(file) {
        const defaults = makeDefaults()
        if (activePane.value === 'right' && splitEnabled.value) {
            rightPane.fontFamily = defaults.fontFamily
            rightPane.fontSize = defaults.fontSize
            rightPane.editorAlign = defaults.editorAlign
            rightPane.lineHeight = defaults.lineHeight
            rightPane.editorPadding = defaults.editorPadding
            rightPane.paragraphSpacing = defaults.paragraphSpacing
            await rightPane.openFile(file)
        } else {
            leftPane.fontFamily = defaults.fontFamily
            leftPane.fontSize = defaults.fontSize
            leftPane.editorAlign = defaults.editorAlign
            leftPane.lineHeight = defaults.lineHeight
            leftPane.editorPadding = defaults.editorPadding
            leftPane.paragraphSpacing = defaults.paragraphSpacing
            await leftPane.openFile(file)
        }
    }

    // 모바일 리사이즈 감지 로직
    function handleResize() {
        const currentlyMobile = window.innerWidth <= 768
        if (currentlyMobile !== isMobile.value) {
            isMobile.value = currentlyMobile
            // 창 크기가 변경되어 모바일/데스크탑 모드가 바뀔 때 사이드바 기본 상태 재설정
            if (currentlyMobile) {
                isSidebarOpen.value = false
            } else {
                isSidebarOpen.value = true
            }
        }

        if (window.innerWidth <= 768 && splitEnabled.value) {
            // 우측 패널이 열려있는데 모바일 사이즈로 줄어든 경우
            const wasDirty = rightPane.isDirty && rightPane.currentFile
            toggleSplit()

            if (!wasDirty) {
                const ui = useUiStore()
                ui.showAlert('화면이 좁아져 우측 패널이 닫혔습니다.')
            }
        }
    }

    // Pinia store 초기화 시점에 이벤트 리스너 등록
    window.addEventListener('resize', handleResize)

    function toggleSidebar() {
        isSidebarOpen.value = !isSidebarOpen.value
    }

    // 🚨 [Auto-Lock & 안전성] 강제 잠금 시 유실 방지를 위한 전체 강제 저장
    async function saveAllDirtyFiles() {
        const promises = []
        if (leftPane.isDirty && leftPane.currentFile) promises.push(leftPane.saveFile())
        if (splitEnabled.value && rightPane.isDirty && rightPane.currentFile) promises.push(rightPane.saveFile())
        await Promise.allSettled(promises)
    }

    // 🔄 [사용자 전환] 에디터 패널 상태 완전 초기화 (switchProfile 시 호출)
    function resetPanes() {
        leftPane.reset()
        rightPane.reset()
        splitEnabled.value = false
        activePane.value = 'left'
    }

    return {
        leftPane, rightPane,
        splitEnabled, activePane, isMobile, isSidebarOpen,
        setActivePane, toggleSplit, openInActive, toggleSidebar, saveAllDirtyFiles, resetPanes
    }
})
