import { defineStore } from 'pinia'
import localforage from 'localforage'
import { ref, toRaw } from 'vue'
import { encryptData, decryptData } from '../utils/crypto'

export const useLocalStore = defineStore('local', () => {
    // 시스템 메타 DB: 프로필 목록 저장용
    const profilesDB = localforage.createInstance({ name: 'NovelUpMeta', storeName: 'profiles' })

    // 현재 활성화된 유저의 DB 인스턴스 (동적으로 할당됨)
    const filesDB = ref(null)
    const logsDB = ref(null)

    // 런타임 보안: 마스터 키 (디스크 저장 안 됨)
    const ephemeralPin = ref(null)
    const activeProfileId = ref(null)

    const isReady = ref(false)

    // === 프로필(계정) 관리 로직 ===

    // 저장된 모든 로컬 프로필 가져오기
    async function getAllProfiles() {
        const profiles = []
        await profilesDB.iterate((value) => {
            profiles.push(value)
        })
        return profiles
    }

    // 신규 프로필 등록 (최초 1회 로그인 + PIN 설정 시 호출)
    async function addProfile(profileData) {
        // profileData: { id, email, name, pictureBase64, pinHash }
        const cleanProfile = JSON.parse(JSON.stringify(toRaw(profileData)))
        await profilesDB.setItem(cleanProfile.id, cleanProfile)
    }

    // 특정 프로필 정보 가져오기
    async function getProfile(id) {
        return await profilesDB.getItem(id)
    }

    // === 세션 활성화 & 암호화 DB 마운트 ===

    // PIN 잠금 해제 성공 시 호출됨
    function mountUserDatabase(profileId, rawPin) {
        activeProfileId.value = profileId
        ephemeralPin.value = rawPin // ✅ 마스터 키를 메모리에만 적재

        // 해당 유저 전용 DB 인스턴스 생성
        filesDB.value = localforage.createInstance({ name: `NovelUp_User_${profileId}`, storeName: 'novel_files' })
        logsDB.value = localforage.createInstance({ name: `NovelUp_User_${profileId}`, storeName: 'novel_logs' })
        isReady.value = true
    }

    // 계정 전환 시 호출됨 (메모리 파기 및 DB 인스턴스 분리)
    function unmountUserDatabase() {
        activeProfileId.value = null
        ephemeralPin.value = null // ✅ 마스터 키를 증발시킴 (보안 핵심)
        filesDB.value = null
        logsDB.value = null
        isReady.value = false
    }

    // === 파일 암/복호화 로직 (filesDB 래핑) ===
    async function saveFileLocal(file) {
        if (!filesDB.value || !ephemeralPin.value) throw new Error("Database not mounted or key missing")
        const cleanFile = JSON.parse(JSON.stringify(toRaw(file)))

        // 수정 시간 등 메타데이터는 평문 유지 가능하나, 안전하게 전체 객체를 암호화
        const encryptedFileStr = encryptData(cleanFile, ephemeralPin.value)
        if (!encryptedFileStr) throw new Error("Encryption failed")

        await filesDB.value.setItem(cleanFile.id, encryptedFileStr)
    }

    async function getFileLocal(fileId) {
        if (!filesDB.value || !ephemeralPin.value) throw new Error("Database not mounted or key missing")
        const encryptedStr = await filesDB.value.getItem(fileId)
        if (!encryptedStr) return null

        const decryptedFile = decryptData(encryptedStr, ephemeralPin.value)
        if (!decryptedFile) throw new Error("Decryption failed (Wrong PIN?)")

        return decryptedFile
    }

    async function getAllFilesLocal() {
        if (!filesDB.value || !ephemeralPin.value) return []
        const files = []
        await filesDB.value.iterate((value, key) => {
            if (key !== '__NOVELS_LIST__') {
                try {
                    const decrypted = decryptData(value, ephemeralPin.value)
                    if (decrypted) files.push(decrypted)
                } catch (e) {
                    console.error("Failed to decrypt file:", key)
                }
            }
        })
        return files.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'))
    }

    async function saveNovelsLocal(novelsList) {
        console.log('[Local] saveNovelsLocal() novelsList', novelsList.length)
        if (!filesDB.value || !ephemeralPin.value) return
        const cleanList = JSON.parse(JSON.stringify(toRaw(novelsList)))
        const encryptedList = encryptData(cleanList, ephemeralPin.value)
        await filesDB.value.setItem('__NOVELS_LIST__', encryptedList)
    }

    async function getNovelsLocal() {
        if (!filesDB.value || !ephemeralPin.value) return []
        const encryptedList = await filesDB.value.getItem('__NOVELS_LIST__')
        console.log('[Local] getNovelsLocal() encryptedList', encryptedList ? '존재' : 'null')

        if (encryptedList) {
            const result = decryptData(encryptedList, ephemeralPin.value)
            if (result && result.length > 0) return result
        }

        // [FIX] __NOVELS_LIST__가 비었지만 파일 레코드가 존재하면 소설 목록 복구
        console.warn('[Local] __NOVELS_LIST__ 비어있음 → 파일 레코드에서 소설 목록 복구 시도')
        const allFiles = await getAllFilesLocal()
        if (allFiles.length === 0) return []

        const LOCAL_PREFIX = 'local_'
        const novelIdMap = new Map()
        for (const file of allFiles) {
            if (file.novelId && !novelIdMap.has(file.novelId)) {
                novelIdMap.set(file.novelId, {
                    id: file.novelId,
                    name: file.novelId.startsWith(LOCAL_PREFIX)
                        ? `복구된 소설 (${file.novelId.slice(0, 16)}...)`
                        : file.novelId.slice(0, 16),
                    syncStatus: file.novelId.startsWith(LOCAL_PREFIX)
                        ? 'local_unsynced'
                        : 'synced',
                    createdTime: new Date().toISOString(),
                    _recovered: true
                })
            }
        }

        if (novelIdMap.size > 0) {
            const recovered = Array.from(novelIdMap.values())
            console.warn(`[Local] ✅ 소설 ${recovered.length}개 복구 완료:`, recovered.map(n => n.name))
            await saveNovelsLocal(recovered)
            return recovered
        }

        return []
    }

    // === 로그 암/복호화 로직 (logsDB 래핑) ===
    async function saveLogsLocal(logs) {
        if (!logsDB.value || !ephemeralPin.value) return
        const cleanLogs = JSON.parse(JSON.stringify(toRaw(logs)))
        const encryptedLogs = encryptData(cleanLogs, ephemeralPin.value)
        await logsDB.value.setItem('novel_logs', encryptedLogs)
    }

    async function getLogsLocal() {
        if (!logsDB.value || !ephemeralPin.value) return []
        const encryptedLogs = await logsDB.value.getItem('novel_logs')
        if (!encryptedLogs) return []
        return decryptData(encryptedLogs, ephemeralPin.value) || []
    }

    async function deleteFileLocal(fileId) {
        if (!filesDB.value) return
        await filesDB.value.removeItem(fileId)
    }

    // 로그아웃 시 완전 삭제 (해당 유저 DB만 폭파)
    async function wipeAllData() {
        if (activeProfileId.value) {
            // 1. 현재 유저의 DB 내용 완전 삭제
            if (filesDB.value) await filesDB.value.clear()
            if (logsDB.value) await logsDB.value.clear()
            // 2. 프로필 DB에서 현재 유저 제거
            await profilesDB.removeItem(activeProfileId.value)
            // 3. 마운트 해제
            unmountUserDatabase()
        }
    }

    return {
        isReady, activeProfileId, ephemeralPin, // 노출 필요 최소화
        getAllProfiles, addProfile, getProfile,
        mountUserDatabase, unmountUserDatabase,
        saveFileLocal, getFileLocal, getAllFilesLocal, deleteFileLocal,
        saveNovelsLocal, getNovelsLocal,
        saveLogsLocal, getLogsLocal,
        wipeAllData
    }
})
