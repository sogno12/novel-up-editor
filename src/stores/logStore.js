import { defineStore } from 'pinia'
import { useLocalStore } from './local'

export const useLogStore = defineStore('log', {
    state: () => ({
        logs: [],
        isInitialized: false,
        novelsLogFileId: null,
        syncInProgress: false
    }),

    actions: {
        // 메모리 누수 방지용 (계정 전환 및 로그아웃 시 호출)
        resetLogs() {
            this.logs = []
            this.isInitialized = false
            this.novelsLogFileId = null
        },

        // 앱 초기화 시 로컬 저장소에서 로그를 불러옵니다.
        async initLogs() {
            try {
                const localStore = useLocalStore()
                const storedLogs = await localStore.getLogsLocal()
                if (storedLogs && storedLogs.length > 0) {
                    this.logs = storedLogs
                }
                this.isInitialized = true
            } catch (error) {
                console.error('Failed to load logs from IndexedDB:', error)
            }
        },

        // 새로운 로그 엔트리를 추가합니다.
        async addLog(logEntry) {
            this.logs.push(logEntry)
            await this.saveLogs()
        },

        // 사용자가 집중 시간(workMinutes)을 수동으로 수정할 때 호출합니다.
        async updateLogWorkMinutes(logId, newMinutes) {
            const logIndex = this.logs.findIndex(log => log.logId === logId)
            if (logIndex !== -1) {
                this.logs[logIndex].workMinutes = newMinutes
                await this.saveLogs()
            }
        },

        // 사용자가 초고/퇴고(writingType) 구분을 수정할 때 호출합니다.
        async updateLogWritingType(logId, newType) {
            const logIndex = this.logs.findIndex(log => log.logId === logId)
            if (logIndex !== -1) {
                this.logs[logIndex].writingType = newType
                await this.saveLogs()
            }
        },

        // 현재 상태를 암호화하여 로컬 DB에 저장합니다.
        async saveLogs() {
            try {
                const localStore = useLocalStore()
                await localStore.saveLogsLocal(this.logs)
                // 백그라운드 구글 업로드는 삭제됨 (명시적 push 시에만 업로드)
            } catch (error) {
                console.error('Failed to save logs to local store:', error)
            }
        },

        async updateLogFile() {
            try {
                const { useDriveApi } = await import('./drive-api')
                const driveApi = useDriveApi()
                if (!this.novelsLogFileId) {
                    this.novelsLogFileId = await driveApi.getOrCreateLogFile()
                }
                await driveApi.updateLogFile(this.novelsLogFileId, this.logs)
                console.log('📝 Logs successfully synced to Google Novels')
            } catch (error) {
                console.error('Failed to sync logs to Novels:', error)
            }
        },

        // 앱 켤 때 구글 드라이브에서 내려받기 및 병합
        async syncWithLogs() {
            if (this.syncInProgress) return
            this.syncInProgress = true
            try {
                const { useDriveApi } = await import('./drive-api')
                const driveApi = useDriveApi()
                if (!this.novelsLogFileId) {
                    this.novelsLogFileId = await driveApi.getOrCreateLogFile()
                }
                const novelsLogs = await driveApi.readLogFile(this.novelsLogFileId)
                await this.syncFromNovels(novelsLogs)
                console.log('📝 Logs successfully synced from Google Novels')
            } catch (error) {
                console.error('Novels log download failed:', error)
            } finally {
                this.syncInProgress = false
            }
        },

        // 5단계 구현을 위한: 구글 드라이브에서 내려받은 로그와 병합합니다.
        async syncFromNovels(novelsLogs) {
            if (!Array.isArray(novelsLogs)) return

            // 간단한 ID 기반 병합: 로컬에 없는 로그만 추가하거나 병합하는 로직 구성 (차후 고도화 가능)
            const existingIds = new Set(this.logs.map(l => l.logId))
            let hasNewData = false

            for (const dLog of novelsLogs) {
                if (!existingIds.has(dLog.logId)) {
                    this.logs.push(dLog)
                    hasNewData = true
                } else {
                    // 필요 시 (로컬보다 드라이브의 workMinutes가 더 최신일 경우 등) 병합 조건 추가
                }
            }

            if (hasNewData) {
                // 시간순 정렬
                this.logs.sort((a, b) => new Date(a.savedAt) - new Date(b.savedAt))
                await this.saveLogs()
            }
        }
    },

    getters: {
        // 모든 로그 반환 (필요 시 필터링 가능)
        allLogs: (state) => state.logs,

        // 특정 파일의 로그만 반환
        logsByFileId: (state) => {
            return (fileId) => state.logs.filter(log => log.fileId === fileId)
        }
    }
})
