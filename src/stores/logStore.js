import { defineStore } from 'pinia'
import localforage from 'localforage'

// Configure localforage instance for logs
const logDB = localforage.createInstance({
    name: 'NovelUp',
    storeName: 'logs'
})

export const useLogStore = defineStore('log', {
    state: () => ({
        logs: [],
        isInitialized: false,
        driveLogFileId: null,
        syncInProgress: false,
        _syncTimer: null
    }),

    actions: {
        // 앱 초기화 시 로컬 저장소에서 로그를 불러옵니다.
        async initLogs() {
            try {
                const storedLogs = await logDB.getItem('novel_logs')
                if (storedLogs) {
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

        // 현재 상태를 IndexedDB에 저장합니다.
        async saveLogs() {
            try {
                await logDB.setItem('novel_logs', JSON.parse(JSON.stringify(this.logs)))
                this.triggerDebouncedSync()
            } catch (error) {
                console.error('Failed to save logs to IndexedDB:', error)
            }
        },

        // 저장 후 3분 뒤 백그라운드 업로드 (디바운싱)
        triggerDebouncedSync() {
            if (this._syncTimer) clearTimeout(this._syncTimer)
            this._syncTimer = setTimeout(() => {
                this.uploadToDrive()
            }, 3 * 60 * 1000) // 3분
        },

        async uploadToDrive() {
            try {
                const { useDriveStore } = await import('./drive')
                const drive = useDriveStore()
                if (!this.driveLogFileId) {
                    this.driveLogFileId = await drive.getOrCreateLogFile()
                }
                await drive.updateLogFile(this.driveLogFileId, this.logs)
                console.log('📝 Logs successfully synced to Google Drive')
            } catch (error) {
                console.error('Failed to sync logs to Drive:', error)
            }
        },

        // 앱 켤 때 구글 드라이브에서 내려받기 및 병합
        async syncWithDrive() {
            if (this.syncInProgress) return
            this.syncInProgress = true
            try {
                const { useDriveStore } = await import('./drive')
                const drive = useDriveStore()
                if (!this.driveLogFileId) {
                    this.driveLogFileId = await drive.getOrCreateLogFile()
                }
                const driveLogs = await drive.readLogFile(this.driveLogFileId)
                await this.syncFromDrive(driveLogs)
                console.log('📝 Logs successfully synced from Google Drive')
            } catch (error) {
                console.error('Drive log download failed:', error)
            } finally {
                this.syncInProgress = false
            }
        },

        // 5단계 구현을 위한: 구글 드라이브에서 내려받은 로그와 병합합니다.
        async syncFromDrive(driveLogs) {
            if (!Array.isArray(driveLogs)) return

            // 간단한 ID 기반 병합: 로컬에 없는 로그만 추가하거나 병합하는 로직 구성 (차후 고도화 가능)
            const existingIds = new Set(this.logs.map(l => l.logId))
            let hasNewData = false

            for (const dLog of driveLogs) {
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
