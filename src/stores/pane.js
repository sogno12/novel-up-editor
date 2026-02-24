import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useEditorPane } from '../composables/useEditorPane'
import { useSettingsStore } from './settings'

export const usePaneStore = defineStore('pane', () => {
    function makeDefaults() {
        const settings = useSettingsStore()
        return {
            fontFamily: settings.fontFamily,
            fontSize: settings.fontSize,
            editorAlign: settings.editorAlign,
            editorWidth: settings.editorWidth,
        }
    }

    // useEditorPane()이 이미 reactive() 객체를 반환 — 이중 감싸기 불필요
    const leftPane = useEditorPane({})
    const rightPane = useEditorPane({})

    const splitEnabled = ref(false)
    const activePane = ref('left') // 'left' | 'right'

    function setActivePane(side) {
        activePane.value = side
    }

    function toggleSplit() {
        splitEnabled.value = !splitEnabled.value
        if (splitEnabled.value) {
            const defaults = makeDefaults()
            rightPane.fontFamily = defaults.fontFamily
            rightPane.fontSize = defaults.fontSize
            rightPane.editorAlign = defaults.editorAlign
            activePane.value = 'right'
        } else {
            activePane.value = 'left'
        }
    }

    async function openInActive(file) {
        if (activePane.value === 'right' && splitEnabled.value) {
            await rightPane.openFile(file)
        } else {
            await leftPane.openFile(file)
        }
    }

    return {
        leftPane, rightPane,
        splitEnabled, activePane,
        setActivePane, toggleSplit, openInActive,
    }
})
