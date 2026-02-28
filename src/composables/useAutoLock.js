import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useSettingsStore } from '../stores/settings'
import { usePaneStore } from '../stores/pane'

export function useAutoLock() {
    const authStore = useAuthStore()
    const settingsStore = useSettingsStore()
    const paneStore = usePaneStore()

    const lastActiveTime = ref(Date.now())
    let checkInterval = null
    let throttleTimer = null

    // 스로틀링된 활동 갱신 (10초마다 최대 1번만 갱신하여 렌더링 렉 방지)
    const updateActivity = () => {
        if (!throttleTimer) {
            lastActiveTime.value = Date.now()
            throttleTimer = setTimeout(() => {
                throttleTimer = null
            }, 10000)
        }
    }

    const checkIdle = async () => {
        // 자동 잠금이 비활성화(0)이거나, 이미 만료모달 등의 이유로 화면이 가려져있거나,
        // 에디터 화면이 아닐 때는 검사 생략 (메모리 관리 차원)
        if (settingsStore.autoLockTimeout <= 0 || authStore.viewState !== 'editor') {
            return
        }

        const idleMinutes = (Date.now() - lastActiveTime.value) / 1000 / 60

        if (idleMinutes >= settingsStore.autoLockTimeout) {
            console.log(`[Auto-Lock] User idle for ${idleMinutes.toFixed(2)} min. Triggering lock...`)
            console.log(`currnt: ${new Date()} | lastActiveTime: ${new Date(lastActiveTime.value)}`)
            console.log(`idleMinutes: ${idleMinutes} | settingsStore.autoLockTimeout: ${settingsStore.autoLockTimeout}`)

            // 1) 보류 중인 모든 편집 데이터 로컬 백업 완료 대기
            await paneStore.saveAllDirtyFiles()

            // 2) 잠금 발동
            authStore.switchProfile()
        }
    }

    const setupListeners = () => {
        window.addEventListener('mousemove', updateActivity, { passive: true })
        window.addEventListener('mousedown', updateActivity, { passive: true })
        window.addEventListener('keydown', updateActivity, { passive: true })
        window.addEventListener('touchstart', updateActivity, { passive: true })
        window.addEventListener('scroll', updateActivity, { passive: true })

        // 매 30초마다 검사
        checkInterval = setInterval(checkIdle, 30_000)
        lastActiveTime.value = Date.now()
    }

    const clearListeners = () => {
        window.removeEventListener('mousemove', updateActivity)
        window.removeEventListener('mousedown', updateActivity)
        window.removeEventListener('keydown', updateActivity)
        window.removeEventListener('touchstart', updateActivity)
        window.removeEventListener('scroll', updateActivity)

        if (checkInterval) {
            clearInterval(checkInterval)
            checkInterval = null
        }
        if (throttleTimer) {
            clearTimeout(throttleTimer)
            throttleTimer = null
        }
    }

    // viewState(인증 상태)가 에디터일 때만 감시를 활성화
    watch(() => authStore.viewState, (newVal) => {
        if (newVal === 'editor') {
            setupListeners()
        } else {
            clearListeners()
        }
    }, { immediate: true })

    // 컴포넌트 전체 파괴 시 누수 방지
    onUnmounted(() => {
        clearListeners()
    })

    return {
        updateActivity
    }
}
