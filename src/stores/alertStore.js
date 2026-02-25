import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAlertStore = defineStore('alert', () => {
    const isVisible = ref(false)
    const message = ref('')
    const title = ref('알림')

    function showAlert(msg, msgTitle = '알림') {
        message.value = msg
        title.value = msgTitle
        isVisible.value = true
    }

    function hideAlert() {
        isVisible.value = false
        message.value = ''
    }

    return {
        isVisible,
        message,
        title,
        showAlert,
        hideAlert
    }
})
