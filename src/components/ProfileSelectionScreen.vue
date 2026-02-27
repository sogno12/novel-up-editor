<template>
    <div class="profile-screen">
        <div class="background-glass"></div>
        <div class="content-wrapper">
            <h1 class="title">작가이신가요?</h1>
            <p class="subtitle">작가님의 작업 보관함을 선택하세요.</p>

            <div class="profiles-grid">
                <!-- 기존 등록된 프로필 목록 -->
                <div v-for="profile in profiles" :key="profile.id" class="profile-card" @click="selectProfile(profile)">
                    <div class="avatar">
                        <img v-if="profile.pictureBase64" :src="profile.pictureBase64" alt="profile" />
                        <div v-else class="avatar-placeholder">{{ profile.name.charAt(0) }}</div>
                    </div>
                    <h3 class="profile-name">{{ profile.name }}</h3>
                    <p class="profile-email">{{ profile.email }}</p>
                </div>

                <!-- 새 계정 추가 버튼 -->
                <div class="profile-card add-new" @click="addNewAccount">
                    <div class="avatar add-icon">＋</div>
                    <h3 class="profile-name">새 계정 추가</h3>
                    <p class="profile-email">Google로 로그인</p>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useLocalStore } from '../stores/local'
import { useAuthStore } from '../stores/auth'

const localStore = useLocalStore()
const authStore = useAuthStore()
const profiles = ref([])

onMounted(async () => {
    profiles.value = await localStore.getAllProfiles()
})

function selectProfile(profile) {
    // 선택한 프로필 캐싱
    authStore.userProfile = profile
    // PIN 검증 화면으로 이동
    authStore.viewState = 'pin_verify'
}

function addNewAccount() {
    // 새 구글 계정 연동 시작
    authStore.login()
}
</script>

<style scoped>
.profile-screen {
    position: relative;
    width: 100vw;
    height: 100dvh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-base);
    overflow: hidden;
}

.background-glass {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at center, var(--accent-soft) 0%, transparent 60%);
    opacity: 0.1;
    pointer-events: none;
}

.content-wrapper {
    position: relative;
    z-index: 10;
    text-align: center;
    max-width: 800px;
    width: 90%;
}

.title {
    font-size: 32px;
    font-family: 'Outfit', sans-serif;
    color: var(--text-main);
    margin-bottom: 8px;
}

.subtitle {
    color: var(--text-secondary);
    margin-bottom: 48px;
}

.profiles-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 24px;
    justify-content: center;
}

.profile-card {
    background: var(--bg-surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 32px 24px;
    width: 200px;
    cursor: pointer;
    transition: all 0.3s ease;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.profile-card:hover {
    transform: translateY(-5px);
    border-color: var(--accent);
    box-shadow: 0 10px 20px rgba(0, 0, 0, 0.2);
}

.avatar {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    overflow: hidden;
    margin-bottom: 16px;
    background: var(--bg-dark);
    border: 2px solid var(--border);
}

.avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.avatar-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 32px;
    color: var(--text-secondary);
}

.add-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 32px;
    color: var(--accent);
    border: 2px dashed var(--border);
    background: transparent;
}

.profile-card.add-new:hover .add-icon {
    border-color: var(--accent);
    color: #fff;
    background: var(--accent);
}

.profile-name {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-main);
    margin-bottom: 4px;
}

.profile-email {
    font-size: 12px;
    color: var(--text-muted);
    word-break: break-all;
}
</style>
