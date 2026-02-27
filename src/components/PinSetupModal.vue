<template>
    <div class="pin-screen">
        <div class="pin-card">
            <div class="user-info" v-if="authStore.userProfile">
                <img class="avatar" :src="authStore.userProfile.pictureBase64 || authStore.userProfile.picture"
                    alt="Avatar" />
                <h2>{{ authStore.userProfile.name }} 님 환영합니다!</h2>
            </div>

            <div class="instruction">
                <p v-if="step === 1">오프라인 작업 보관함을 잠글 <strong>4자리 PIN</strong>을 설정하세요.</p>
                <p v-else class="highlight">확인을 위해 한 번 더 입력해주세요.</p>
            </div>

            <div class="pin-display">
                <div v-for="index in 4" :key="index" class="pin-dot" :class="{ 'filled': currentPin.length >= index }">
                </div>
            </div>

            <div class="keypad">
                <button v-for="n in [1, 2, 3, 4, 5, 6, 7, 8, 9]" :key="n" @click="pressKey(n)">{{ n }}</button>
                <button class="empty"></button>
                <button @click="pressKey(0)">0</button>
                <button class="action" @click="deleteKey">⌫</button>
            </div>

            <p class="warning-text">
                이 번호는 서버로 전송되지 않으며, 분실 시 글 데이터(로컬) 복구가 불가능합니다.
            </p>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useAlertStore } from '../stores/alertStore'
import { useLocalStore } from '../stores/local'
import { useSyncQueueStore } from '../stores/syncQueue'
import { hashPin } from '../utils/crypto'

const authStore = useAuthStore()
const alertStore = useAlertStore()
const localStore = useLocalStore()
const syncQueueStore = useSyncQueueStore()

const step = ref(1)
const firstPin = ref('')
const currentPin = ref('')

function pressKey(num) {
    if (currentPin.value.length < 4) {
        currentPin.value += String(num)

        if (currentPin.value.length === 4) {
            setTimeout(() => processSubmit(), 150) // 애니메이션 효과를 위해 살짝 지연
        }
    }
}

function deleteKey() {
    currentPin.value = currentPin.value.slice(0, -1)
}

async function processSubmit() {
    if (step.value === 1) {
        firstPin.value = currentPin.value
        currentPin.value = ''
        step.value = 2
    } else {
        if (firstPin.value === currentPin.value) {
            // PIN 일치 -> 프로필 DB에 등록 후 에디터 진입
            const profile = authStore.userProfile

            const newProfileInfo = {
                id: profile.id,
                email: profile.email,
                name: profile.name,
                pictureBase64: profile.pictureBase64,
                pinHash: hashPin(currentPin.value)
            }

            await localStore.addProfile(newProfileInfo)

            // 마스터키를 메모리에 적재하며 DB 동적 마운트 (AES 암호화 상태 준비)
            localStore.mountUserDatabase(profile.id, currentPin.value)

            // 🚨 [보안/예외 처리] ephemeralPin이 적재되어 복호화 준비가 완료된 직후에만 큐 실행
            syncQueueStore.hydrateQueue()

            authStore.viewState = 'editor'
        } else {
            // 불일치 처리
            alertStore.showAlert("핀 번호가 일치하지 않습니다. 처음부터 다시 설정해주세요.", "오류")
            firstPin.value = ''
            currentPin.value = ''
            step.value = 1
        }
    }
}
</script>

<style scoped>
.pin-screen {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-base);
    z-index: 100;
}

.pin-card {
    background: var(--bg-surface);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 40px;
    width: 360px;
    text-align: center;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
}

.user-info {
    margin-bottom: 24px;
}

.avatar {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    border: 2px solid var(--accent);
    margin-bottom: 12px;
}

.user-info h2 {
    font-size: 18px;
    color: var(--text-main);
}

.instruction {
    margin-bottom: 32px;
    color: var(--text-secondary);
    font-size: 14px;
}

.highlight {
    color: var(--accent);
    font-weight: 600;
}

.pin-display {
    display: flex;
    justify-content: center;
    gap: 16px;
    margin-bottom: 40px;
}

.pin-dot {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid var(--border);
    transition: all 0.2s ease;
}

.pin-dot.filled {
    background: var(--accent);
    border-color: var(--accent);
    transform: scale(1.2);
}

.keypad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    margin-bottom: 24px;
}

.keypad button {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    margin: 0 auto;
    background: var(--bg-base);
    border: 1px solid var(--border);
    color: var(--text-main);
    font-size: 24px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.1s;
}

.keypad button:active {
    background: var(--bg-dark);
    transform: scale(0.95);
}

.keypad button.empty {
    visibility: hidden;
}

.keypad button.action {
    font-size: 20px;
    background: transparent;
    border: none;
    color: var(--text-secondary);
}

.warning-text {
    font-size: 12px;
    color: var(--text-muted);
    line-height: 1.5;
}
</style>
