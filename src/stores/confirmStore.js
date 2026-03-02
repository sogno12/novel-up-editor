import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * Promise 기반 공통 Confirm 다이얼로그 스토어.
 * 사용법:
 *   const confirmed = await confirm.show({ title: '삭제', message: '정말 삭제?', danger: true })
 *   if (confirmed) { ... }
 */
export const useConfirmStore = defineStore('confirm', () => {
    const isVisible = ref(false)
    const title = ref('')
    const message = ref('')       // HTML 문자열 허용
    const confirmLabel = ref('확인')
    const danger = ref(false)     // true 시 확인 버튼이 btn-danger
    const isLoading = ref(false)  // 외부에서 로딩 상태를 주입할 때 사용

    let _resolve = null

    /**
     * @param {object} opts
     * @param {string} opts.title
     * @param {string} opts.message  HTML 사용 가능
     * @param {string} [opts.confirmLabel='확인']
     * @param {boolean} [opts.danger=false]
     * @returns {Promise<boolean>}
     */
    function show({ title: t, message: m, confirmLabel: cl = '확인', danger: d = false }) {
        title.value = t
        message.value = m
        confirmLabel.value = cl
        danger.value = d
        isLoading.value = false
        isVisible.value = true
        return new Promise((resolve) => {
            _resolve = resolve
        })
    }

    function confirm() {
        _resolve?.(true)
        _resolve = null
        isVisible.value = false
    }

    function cancel() {
        _resolve?.(false)
        _resolve = null
        isVisible.value = false
    }

    return {
        isVisible,
        title,
        message,
        confirmLabel,
        danger,
        isLoading,
        show,
        confirm,
        cancel,
    }
})
