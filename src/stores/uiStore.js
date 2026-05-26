import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getRandomLoadingMessage } from '../utils/loadingMessages'

export const useUiStore = defineStore('ui', () => {
    // Shared state
    const dialogType = ref(null) // 'alert' | 'confirm' | 'loading' | null
    const isVisible = ref(false)
    const title = ref('')
    const message = ref('')

    // Confirm specific
    const confirmLabel = ref('확인')
    const danger = ref(false)
    const isConfirmLoading = ref(false) // Used when an async action happens during confirm
    let _resolve = null

    // Loading specific
    let _loadingStartTime = 0
    let _showTimeout = null
    const MIN_LOADER_TIME = 500 // 0.5s minimum show time
    const SHOW_DELAY = 150 // 0.15s delay before showing

    // --- Alert ---
    function showAlert(msg, msgTitle = '알림') {
        dialogType.value = 'alert'
        message.value = msg
        title.value = msgTitle
        isVisible.value = true
    }

    // --- Confirm ---
    function showConfirm({ title: t = '확인', message: m, confirmLabel: cl = '확인', danger: d = false }) {
        dialogType.value = 'confirm'
        title.value = t
        message.value = m
        confirmLabel.value = cl
        danger.value = d
        isConfirmLoading.value = false
        isVisible.value = true
        return new Promise((resolve) => {
            _resolve = resolve
        })
    }

    function resolveConfirm(result) {
        if (_resolve) {
            _resolve(result)
            _resolve = null
        }
        if (dialogType.value === 'confirm') hideDialog()
    }

    // --- Loading ---
    function showLoading(msg = null) {
        // Clear any existing timeouts to avoid double calls
        if (_showTimeout) clearTimeout(_showTimeout)

        if (!msg || msg === '데이터를 처리하는 중...') {
            message.value = getRandomLoadingMessage('load')
        } else if (msg.includes('동기화') || msg.includes('클라우드')) {
            message.value = getRandomLoadingMessage('sync')
        } else {
            message.value = msg
        }

        title.value = ''

        _showTimeout = setTimeout(() => {
            dialogType.value = 'loading'
            isVisible.value = true
            _loadingStartTime = Date.now()
        }, SHOW_DELAY)
    }

    function hideDialog(force = false) {
        if (_showTimeout) {
            clearTimeout(_showTimeout)
            _showTimeout = null
        }

        if (dialogType.value === 'loading' && isVisible.value && !force) {
            const elapsed = Date.now() - _loadingStartTime
            const remaining = MIN_LOADER_TIME - elapsed

            if (remaining > 0) {
                setTimeout(() => {
                    _close()
                }, remaining)
                return
            }
        }
        _close()
    }

    function _close() {
        isVisible.value = false
        // Allow out-transition to complete before resetting states
        setTimeout(() => {
            if (!isVisible.value) {
                dialogType.value = null
                message.value = ''
                title.value = ''
            }
        }, 200)
    }

    return {
        dialogType,
        isVisible,
        title,
        message,
        confirmLabel,
        danger,
        isConfirmLoading,

        showAlert,
        showConfirm,
        resolveConfirm,
        showLoading,
        hideDialog
    }
})
