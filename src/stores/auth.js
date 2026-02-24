import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useAuthStore = defineStore('auth', () => {
    const accessToken = ref(null)
    const userProfile = ref(null)
    const isLoading = ref(false)
    const tokenClient = ref(null)

    const isLoggedIn = computed(() => !!accessToken.value)

    const SCOPES = 'https://www.googleapis.com/auth/drive openid profile email'

    function initGIS() {
        return new Promise((resolve) => {
            if (typeof google === 'undefined') {
                const script = document.createElement('script')
                script.src = 'https://accounts.google.com/gsi/client'
                script.onload = () => { _setupClient(); resolve() }
                document.head.appendChild(script)
            } else {
                _setupClient()
                resolve()
            }
        })
    }

    function _setupClient() {
        tokenClient.value = google.accounts.oauth2.initTokenClient({
            client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
            scope: SCOPES,
            callback: (response) => {
                if (response.error) { console.error(response); return }
                accessToken.value = response.access_token
                isLoading.value = false
                _fetchProfile()
            },
        })
    }

    // 기존 구글 로그인 함수 교체
    async function login() {
        isLoading.value = true;

        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID; // 환경 변수에서 가져오기
        const redirectUri = 'http://localhost:39024'; // 완벽하게 고정하신 포트!
        const scope = 'https://www.googleapis.com/auth/drive.file'; // 구글 드라이브 파일 권한

        // 구글 로그인 페이지 URL 수동 생성 (response_type=token 이 핵심!)
        const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=token&scope=${encodeURIComponent(scope)}&prompt=consent`;

        // 팝업이 아니라, Tauri 창 전체를 구글 로그인 화면으로 넘겨버립니다.

    }

    async function _fetchProfile() {
        try {
            const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: { Authorization: `Bearer ${accessToken.value}` }
            })
            userProfile.value = await res.json()
        } catch (e) { console.error('프로필 조회 실패', e) }
    }

    function logout() {
        if (accessToken.value) {
            google.accounts.oauth2.revoke(accessToken.value)
        }
        accessToken.value = null
        userProfile.value = null
    }

    return { accessToken, userProfile, isLoggedIn, isLoading, login, logout, initGIS }
})
