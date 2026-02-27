import { defineStore } from 'pinia'
import { ref, computed, shallowRef } from 'vue'
import { useLocalStore } from './local'
import { useDriveStore } from './drive'
import { useLogStore } from './logStore'

export const useAuthStore = defineStore('auth', () => {
    const accessToken = ref(localStorage.getItem('google_access_token') || null)
    const userProfile = ref(null) // Google 프로필 (온라인)
    const isLoading = ref(false)
    const tokenClient = shallowRef(null)
    const isExpired = ref(false)

    // 로컬 프로필 인증 상태
    const viewState = ref('booting') // 'booting', 'profiles', 'pin_verify', 'pin_setup', 'editor'

    const isLoggedIn = computed(() => !!accessToken.value)

    const SCOPES = 'https://www.googleapis.com/auth/drive.file openid profile email'

    // === 헬퍼: 온라인 프로필 이미지 Base64 변환 (오프라인 캐싱용) ===
    async function urlToBase64(url) {
        try {
            const res = await fetch(url)
            const blob = await res.blob()
            return new Promise((resolve, reject) => {
                const reader = new FileReader()
                reader.onloadend = () => resolve(reader.result)
                reader.onerror = reject
                reader.readAsDataURL(blob)
            })
        } catch (e) {
            console.error('Failed to convert image to base64', e)
            return null
        }
    }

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
            // PWA 멀티 유저 필수 방어: 항상 구글 팝업에서 계정 선택 강제 (Safari 자동 로그인 캐싱 방지)
            prompt: 'select_account',
            callback: (response) => {
                if (response.error) { console.error(response); return }
                accessToken.value = response.access_token
                localStorage.setItem('google_access_token', response.access_token)
                isLoading.value = false
                isExpired.value = false
                _fetchProfile()
            },
        })
    }

    const isTauri = typeof window !== 'undefined' && window.__TAURI_INTERNALS__ !== undefined;

    // 전역 인증 시동 (기존 initAuth 대체)
    async function initAuth() {
        const localStore = useLocalStore()
        const profiles = await localStore.getAllProfiles()

        if (isTauri) {
            const { listen } = await import('@tauri-apps/api/event');
            await listen('oauth_token', (event) => {
                console.log('🎉 구글 데스크탑 토큰 수신 성공!:', event.payload);
                const params = new URLSearchParams(event.payload);
                const token = params.get('access_token');
                if (token) {
                    localStorage.setItem('google_access_token', token);
                    accessToken.value = token;
                    isLoading.value = false;
                    isExpired.value = false;
                    _fetchProfile(); // 프로필 정보 갱신 후 PIN 설정/검증 진입
                }
            });
        } else {
            await initGIS();
        }

        // 등록된 로컬 프로필이 있으면 프로필 선택 창으로, 없으면 구글 로그인(혹은 첫 화면)으로 이동
        if (profiles.length > 0) {
            viewState.value = 'profiles'
        } else {
            viewState.value = 'profiles' // 프로필 화면에서 텅 빈 상태로 띄움 (Add New 버튼)
        }
    }

    async function login() {
        isLoading.value = true;
        if (isTauri) {
            const { invoke } = await import('@tauri-apps/api/core');
            const { open } = await import('@tauri-apps/plugin-shell');

            await invoke('start_auth_server');
            const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
            const redirectUri = import.meta.env.VITE_GOOGLE_REDIRECT_URI
            const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=token&scope=${encodeURIComponent(SCOPES)}&prompt=select_account`;
            await open(oauthUrl)
        } else {
            if (tokenClient.value) {
                tokenClient.value.requestAccessToken();
            } else {
                console.error("GIS client not ready")
                isLoading.value = false
            }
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
            const data = await res.json()
            userProfile.value = data

            // 프로필 사진을 Base64로 캐싱하여 오프라인 대비
            const base64Pic = await urlToBase64(data.picture)

            const localStore = useLocalStore()
            const existingProfile = await localStore.getProfile(data.id)

            if (!existingProfile) {
                // 신규 유저 -> PIN 설정 모달로 진입
                data.pictureBase64 = base64Pic
                userProfile.value = data // 임시 저장
                viewState.value = 'pin_setup'
            } else {
                // 이미 등록된 기기 -> 백그라운드 구글 갱신 성공으로 간주, 바로 Editor로 진입
                // (이 경우는 사용자가 프로필 선택(PIN 확인)을 이미 마치고 
                // 구글 토큰 수동 갱신(Sync)을 눌렀을 때의 콜백임)
                viewState.value = 'editor'
            }

        } catch (e) {
            console.error('프로필 조회 실패', e)
        }
    }

    // === 계정 전환 (Switch Profile) ===
    // 오프라인 데이터를 남기고 앱 잠금 화면으로 돌아가는 것
    async function switchProfile() {
        const localStore = useLocalStore()
        const driveStore = useDriveStore()
        const logStore = useLogStore()

        localStore.unmountUserDatabase() // 마스터 키 (PIN) 증발
        driveStore.resetStore() // UI 목록 누수 방지
        logStore.resetLogs() // 이전 사용자 로그 누수 방지

        // 토큰 날림 방지: 토큰도 휘발시킬지 선택. ITP 방어를 위해 세션 토큰은 비움
        accessToken.value = null
        userProfile.value = null
        isExpired.value = false
        localStorage.removeItem('google_access_token')

        viewState.value = 'profiles'
    }

    // === 완전 로그아웃 (Device Logout) ===
    // 기기에서 해당 프로필의 데이터를 영원히 날려버리는 것
    async function logout() {
        if (!confirm('경고: 이 기기에서 선택한 프로필의 모든 오프라인 마크다운 소설 내용이 영구 삭제됩니다.\n\n정말 완전히 로그아웃(데이터 삭제) 하시겠습니까?')) {
            return
        }
        isLoading.value = true

        // 구글 세션 파기
        if (accessToken.value && typeof window.google !== 'undefined' && window.google.accounts) {
            window.google.accounts.oauth2.revoke(accessToken.value)
        }
        accessToken.value = null
        userProfile.value = null
        isExpired.value = false
        localStorage.removeItem('google_access_token')

        // 해당 유저 IndexedDB 파기
        const localStore = useLocalStore()
        await localStore.wipeAllData()

        const driveStore = useDriveStore()
        driveStore.resetStore()

        const logStore = useLogStore()
        logStore.resetLogs()

        window.location.reload()
    }

    function expireSession() {
        // ITP & 오프라인 지원: 토큰 만료 처리 시 재로그인 유도
        accessToken.value = null
        isExpired.value = true
        localStorage.removeItem('google_access_token')
    }

    return {
        accessToken, userProfile, isLoggedIn, isLoading, isExpired, viewState,
        login, logout, switchProfile, expireSession, initAuth, fetchProfile: _fetchProfile
    }
})
