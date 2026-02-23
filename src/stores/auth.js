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

    async function login() {
        isLoading.value = true
        await initGIS()
        tokenClient.value.requestAccessToken({ prompt: 'consent' })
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
