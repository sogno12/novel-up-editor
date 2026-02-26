import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-shell';
import { listen } from '@tauri-apps/api/event';
import { useLocalStore } from './local'

export const useAuthStore = defineStore('auth', () => {
    const accessToken = ref(localStorage.getItem('google_access_token') || null)
    const userProfile = ref(null)
    const isLoading = ref(false)
    const tokenClient = ref(null)
    const isExpired = ref(false)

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
                localStorage.setItem('google_access_token', response.access_token)
                isLoading.value = false
                _fetchProfile()
            },
        })
    }

    const isTauri = typeof window !== 'undefined' && window.__TAURI_INTERNALS__ !== undefined;

    // 전역 인증 리스너 등록 (App.vue에서 최초 1회 호출)
    async function initAuth() {
        if (isTauri) {
            // Tauri 데스크탑 환경: 딥링크 대신 Tauri 내부 이벤트로 토큰 수신
            await listen('oauth_token', (event) => {
                console.log('🎉 구글 데스크탑 토큰 수신 성공!:', event.payload);

                // 전달받은 문자열에서 access_token 추출
                const params = new URLSearchParams(event.payload);
                const token = params.get('access_token');

                if (token) {
                    localStorage.setItem('google_access_token', token);
                    accessToken.value = token;
                    isLoading.value = false;
                    _fetchProfile(); // 프로필 정보 갱신 (선택 사항)
                }
            });
        } else {
            // 웹 환경: 구글 Identity Services(GIS) 로그인 준비
            await initGIS();
        }
    }

    // 기존 구글 로그인 함수 교체
    async function login() {
        isLoading.value = true;

        if (isTauri) {
            // === 데스크탑(Tauri) 전용 로직 ===
            // 1. Rust 임시 로컬 서버 실행
            await invoke('start_auth_server');

            // 2. 환경변수(.env)에서 가져온 값 세팅
            const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID; // 환경 변수에서 가져오기
            const redirectUri = import.meta.env.VITE_GOOGLE_REDIRECT_URI // 환경 변수에서 가져오기
            const scope = 'https://www.googleapis.com/auth/drive.file email profile'; // 구글 드라이브 파일 권한

            // 구글 로그인 페이지 URL 수동 생성 (response_type=token 이 핵심!)
            const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=token&scope=${encodeURIComponent(scope)}&prompt=consent`;

            // 3. 외부 기본 브라우저 열기
            await open(oauthUrl)
        } else {
            // === 웹(PWA) 전용 로직 ===
            // Google Identity Services(GIS)를 사용하여 로그인
            tokenClient.value.requestAccessToken();
        }
    }

    async function _fetchProfile() {
        try {
            const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: { Authorization: `Bearer ${accessToken.value}` }
            })
            if (!res.ok) {
                if (res.status === 401 || res.status === 403) {
                    console.warn('토큰이 만료되었거나 유효하지 않습니다.')
                    isExpired.value = true
                }
                throw new Error(`HTTP error! status: ${res.status}`)
            }
            userProfile.value = await res.json()
        } catch (e) {
            console.error('프로필 조회 실패', e)
        }
    }

    async function logout() {
        if (!confirm('이 기기에 저장된 모든 소설 데이터가 지워집니다. 아직 동기화되지 않은 변경사항이 있다면 소실됩니다.\n\n정말 로그아웃 하시겠습니까?')) {
            return
        }

        isLoading.value = true
        if (accessToken.value && typeof window.google !== 'undefined' && window.google.accounts) {
            window.google.accounts.oauth2.revoke(accessToken.value)
        }
        accessToken.value = null
        userProfile.value = null
        isExpired.value = false
        localStorage.removeItem('google_access_token')

        const localStore = useLocalStore()
        await localStore.wipeAllData()

        window.location.reload()
    }

    // 토큰 만료용 세션 만료 함수 (데이터 완전 초기화 수행 안 함)
    function expireSession() {
        if (accessToken.value && typeof window.google !== 'undefined' && window.google.accounts) {
            window.google.accounts.oauth2.revoke(accessToken.value)
        }
        accessToken.value = null
        userProfile.value = null
        isExpired.value = false
        localStorage.removeItem('google_access_token')
    }

    return { accessToken, userProfile, isLoggedIn, isLoading, isExpired, login, logout, expireSession, initAuth, fetchProfile: _fetchProfile }
})
