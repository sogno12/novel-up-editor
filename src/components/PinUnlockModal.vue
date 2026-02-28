<template>
    <div class="pin-screen">
        <div class="pin-card">
            <div class="user-info" v-if="authStore.userProfile">
                <img class="avatar" :src="authStore.userProfile.pictureBase64" alt="Avatar" />
                <h2>{{ authStore.userProfile.name }}</h2>
            </div>

            <div class="instruction">
                <p v-if="!error">보관함 PIN 번호를 입력하세요.</p>
                <p v-else class="error-msg">PIN 번호가 틀렸습니다. 다시 시도하세요.</p>
            </div>

            <div class="pin-display" :class="{ 'shake': error }">
                <div v-for="index in 4" :key="index" class="pin-dot"
                    :class="{ 'filled': currentPin.length >= index, 'error': error }"></div>
            </div>

            <div class="keypad">
                <button v-for="n in [1, 2, 3, 4, 5, 6, 7, 8, 9]" :key="n" @click="pressKey(n)">{{ n }}</button>
                <button class="action" @click="goBack">취소</button>
                <button @click="pressKey(0)">0</button>
                <button class="action" @click="deleteKey">⌫</button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useLocalStore } from '../stores/local'
import { useSyncQueueStore } from '../stores/syncQueue'
import { hashPin } from '../utils/crypto'

const authStore = useAuthStore()
const localStore = useLocalStore()
const syncQueueStore = useSyncQueueStore()

const currentPin = ref('')
const error = ref(false)

function pressKey(num) {
    if (currentPin.value.length < 4) {
        error.value = false
        currentPin.value += String(num)

        if (currentPin.value.length === 4) {
            setTimeout(() => processUnlock(), 100)
        }
    }
}

function deleteKey() {
    currentPin.value = currentPin.value.slice(0, -1)
    error.value = false
}

function goBack() {
    authStore.viewState = 'profiles'
}

function processUnlock() {
    const profile = authStore.userProfile
    const inputHash = hashPin(currentPin.value)

    if (profile.pinHash === inputHash) {
        // 성공 시: 마스터 키 메모리 적재 및 DB 마운트
        localStore.mountUserDatabase(profile.id, currentPin.value)

        // SessionStorage에 인증 정보 임시 백업 (새로고침(F5) 시 로그인 유지 목적)
        sessionStorage.setItem('active_profile_id', profile.id)
        sessionStorage.setItem('active_profile_pin', btoa(currentPin.value)) // 단순 인코딩

        // 🚨 [보안/예외 처리] ephemeralPin이 적재되어 복호화 준비가 완료된 직후에만 큐 실행
        syncQueueStore.hydrateQueue()

        authStore.viewState = 'editor'
    } else {
        // 실패
        error.value = true
        currentPin.value = ''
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
    width: 80px;
    height: 80px;
    border-radius: 50%;
    border: 2px solid transparent;
    margin-bottom: 12px;
}

.user-info h2 {
    font-size: 20px;
    color: var(--text-main);
}

.instruction {
    margin-bottom: 32px;
    font-size: 14px;
    color: var(--text-secondary);
    height: 20px;
}

.error-msg {
    color: #ef4444;
    font-weight: 500;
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

.pin-dot.error {
    border-color: #ef4444;
    background: #ef4444;
}

.keypad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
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

.keypad button.action {
    font-size: 16px;
    background: transparent;
    border: none;
    color: var(--text-secondary);
}

/* 진동 애니메이션 */
.shake {
    animation: shake 0.4s cubic-bezier(.36, .07, .19, .97) both;
}

@keyframes shake {

    10%,
    90% {
        transform: translate3d(-1px, 0, 0);
    }

    20%,
    80% {
        transform: translate3d(2px, 0, 0);
    }

    30%,
    50%,
    70% {
        transform: translate3d(-4px, 0, 0);
    }

    40%,
    60% {
        transform: translate3d(4px, 0, 0);
    }
}
</style>
