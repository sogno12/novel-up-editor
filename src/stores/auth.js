import { defineStore } from 'pinia'
import { ref, computed, shallowRef } from 'vue'
import { useLocalStore } from './local'
import { useDriveStore } from './drive'
import { useLogStore } from './logStore'
import { useSyncQueueStore } from './syncQueue'
import { usePaneStore } from './pane'
import { hashPin } from '../utils/crypto'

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

        // 등록된 로컬 프로필이 있으면 프로필 선택 창으로, 없으면 프로필 추가 창으로 이동 (fallback)
        if (profiles.length > 0) {
            // [Phase 1: F5 새로고침 방어] SessionStorage 기반 자동 복구
            const savedProfileId = sessionStorage.getItem('active_profile_id')
            const savedPin64 = sessionStorage.getItem('active_profile_pin')

            if (savedProfileId && savedPin64) {
                try {
                    const rawPin = atob(savedPin64)
                    const targetProfile = await localStore.getProfile(savedProfileId)

                    if (targetProfile && targetProfile.pinHash === hashPin(rawPin)) {
                        console.log('[Auth] Restoring session from F5 refresh...')
                        userProfile.value = targetProfile
                        localStore.mountUserDatabase(targetProfile.id, rawPin)

                        const syncQueueStore = useSyncQueueStore()
                        // 락 해제 후 대기하던 큐 복구
                        syncQueueStore.hydrateQueue()

                        viewState.value = 'editor'

                        // 구글 토큰이 유효한 상태라면 백그라운드 프로필 갱신 (선택적)
                        if (accessToken.value && !isExpired.value) {
                            _fetchProfile().catch(() => { })
                        }
                        return
                    }
                } catch (e) {
                    console.warn('[Auth] F5 Session restore failed:', e)
                    sessionStorage.removeItem('active_profile_id')
                    sessionStorage.removeItem('active_profile_pin')
                }
            }

            // 복구 실패 또는 저장된 세션이 없을 경우 기본 메뉴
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

            // 🚨 [보안] 교차 계정 덮어쓰기 식별 (Cross-Profile Override 방어)
            // 이미 707로 로그인하여 IndexedDB를 열었는데,
            // 세션 갱신을 위해 구글 로그인 창에서 909 계정으로 잘못 선택하고 돌아왔을 경우 차단!
            if (userProfile.value && userProfile.value.id !== data.id) {
                console.error(`[보안 경고] 원래 로그인된 계정(${userProfile.value.email})이 아닌 엉뚱한 계정(${data.email})으로 연동이 시도되었습니다!`)

                // 받아왔던 잘못된 토큰을 즉각 파기
                if (typeof window.google !== 'undefined' && window.google.accounts) {
                    window.google.accounts.oauth2.revoke(accessToken.value)
                }
                accessToken.value = null
                localStorage.removeItem('google_access_token')

                // 인증 실패 처리
                isExpired.value = true

                // 모달을 통한 경고 띄우기를 위해 throw
                throw new Error(`CROSS_PROFILE_MISMATCH:${userProfile.value.email}`)
            }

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
                // 기존 기기 등록 유저 DB 정보 갱신 (선택적)
                existingProfile.picture = data.picture // URL 업데이트
                existingProfile.name = data.name

                // 이미 등록된 기기 -> 백그라운드 구글 갱신 성공으로 간주, 바로 Editor로 진입
                // (이 경우는 사용자가 프로필 선택(PIN 확인)을 이미 마치고 
                // 구글 토큰 수동 갱신(Sync)을 눌렀을 때의 콜백임)
                viewState.value = 'editor'
            }

        } catch (e) {
            console.error('프로필 조회 실패', e)
            if (e.message && e.message.startsWith('CROSS_PROFILE_MISMATCH:')) {
                const requiredEmail = e.message.split(':')[1]
                const { useUiStore } = await import('./uiStore')
                const ui = useUiStore()
                ui.showAlert(`[계정 불일치 오류]\n\n현재 데스크탑에서 작업 중인 계정(${requiredEmail})이 아닌 다른 구글 계정으로 연동을 시도하셨습니다.\n\n구글 드라이브와 소설 내용이 뒤섞이는 대참사를 방지하기 위해 연결이 차단되었습니다.\n\n반드시 기존 작업 계정(${requiredEmail})으로 로그인해주세요!`)
            }
        }
    }

    // 🚨 계정 전환/로그아웃 전 지연 동기화(Flush) 강제 실행 및 방어
    async function checkSyncQueueBeforeLogout() {
        const syncQueue = useSyncQueueStore()

        // 큐에 대기 중인 항목이 없다면 안전함
        if (syncQueue.queue.length === 0) return true

        console.warn(`[Auth] 로그아웃/전환 시도 중... 대기 중인 큐가 ${syncQueue.queue.length}개 있습니다. 강제 동기화를 시도합니다.`)

        // 타임아웃 10초 설정
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 10000))

        try {
            syncQueue.processQueue() // 업로드 트리거

            // 큐가 완전히 비워질 때까지 Polling으로 대기 (최대 10초)
            const waitForQueue = new Promise((resolve) => {
                const interval = setInterval(() => {
                    if (syncQueue.queue.length === 0 && !syncQueue.isSyncing) {
                        clearInterval(interval)
                        resolve(true)
                    }
                }, 500)
            })

            await Promise.race([waitForQueue, timeout])
            return true // 성공적으로 모두 올라감

        } catch (e) {
            console.error('[Auth] 강제 동기화 실패 또는 시간 초과:', e)
            return false // 실패 (오프라인이거나 구글 서버 응답 없음)
        }
    }

    // === 계정 전환 (Switch Profile) ===
    // 오프라인 데이터를 남기고 앱 잠금 화면으로 돌아가는 것
    async function switchProfile() {

        // 🚨 생명주기 방어: 큐 Flush
        const isSynced = await checkSyncQueueBeforeLogout()
        if (!isSynced) {
            const force = confirm('현재 오프라인이거나 서버 지연으로 인해 클라우드에 100% 저장되지 않은 설정/메모가 남아있습니다.\n\n이 기기(로컬)에는 안전하게 저장되어 있지만, 다른 기기에서는 볼 수 없습니다.\n그래도 계정을 전환하시겠습니까?')
            if (!force) return
        }

        const localStore = useLocalStore()
        const driveStore = useDriveStore()
        const logStore = useLogStore()
        const paneStore = usePaneStore()

        localStore.unmountUserDatabase() // 마스터 키 (PIN) 증발
        driveStore.resetStore() // UI 목록 누수 방지
        logStore.resetLogs() // 이전 사용자 로그 누수 방지
        paneStore.resetPanes() // 🔄 이전 사용자 에디터 완전 초기화

        // 토큰 날림 방지: 토큰도 휘발시킬지 선택. ITP 방어를 위해 세션 토큰은 비움
        accessToken.value = null
        userProfile.value = null
        isExpired.value = false
        localStorage.removeItem('google_access_token')

        // F5 새로고침용 세션 정보 완전히 제거
        sessionStorage.removeItem('active_profile_id')
        sessionStorage.removeItem('active_profile_pin')

        viewState.value = 'profiles'
    }

    // === 완전 로그아웃 (Device Logout) ===
    // 기기에서 해당 프로필의 데이터를 영원히 날려버리는 것
    async function logout() {
        // 🚨 생명주기 방어: 큐 Flush
        const isSynced = await checkSyncQueueBeforeLogout()
        if (!isSynced) {
            const force = confirm('🚨 [데이터 유실 경고]\n\n현재 오프라인 상태이거나 통신 지연으로 인해 클라우드에 동기화되지 않은 퀵 메모나 설정 데이터가 아직 남아있습니다.\n\n여기서 로그아웃을 강행하면 동기화되지 않은 해당 데이터는 복구 불가능하게 "영구 삭제"됩니다.\n\n정말 데이터 유실을 감수하고 완전히 로그아웃 하시겠습니까?')
            if (!force) return
        } else {
            if (!confirm('경고: 이 기기에서 선택한 프로필의 모든 오프라인 마크다운 소설 내용이 영구 삭제됩니다.\n\n정말 완전히 로그아웃(데이터 삭제) 하시겠습니까?')) {
                return
            }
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
        sessionStorage.removeItem('active_profile_id')
        sessionStorage.removeItem('active_profile_pin')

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
