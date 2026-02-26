import { defineStore } from 'pinia'
import localforage from 'localforage'
import { ref, toRaw } from 'vue'

export const useLocalStore = defineStore('local', () => {
    // localforage 인스턴스 2개 생성
    const filesDB = localforage.createInstance({ name: 'NovelUp', storeName: 'novel_files' })
    const logsDB = localforage.createInstance({ name: 'NovelUp', storeName: 'novel_logs' })

    const isReady = ref(false)

    // 파일 로컬 저장 (Create, Update)
    // 저장되는 스키마: { id, name, content, localModified, syncStatus }
    // syncStatus: 'synced' | 'local_unsynced' | 'remote_newer' | 'conflict'
    async function saveFileLocal(file) {
        // Vue Proxy 객체는 IndexedDB에 저장할 때 복제 에러가 날 수 있으므로 순수 객체로 변환
        const cleanFile = JSON.parse(JSON.stringify(toRaw(file)))
        await filesDB.setItem(cleanFile.id, cleanFile)
    }

    // 파일 읽기 (단건)
    async function getFileLocal(fileId) {
        return await filesDB.getItem(fileId)
    }

    // 전체 파일 목록 가져오기
    async function getAllFilesLocal() {
        const files = []
        await filesDB.iterate((value, key) => {
            if (key !== '__NOVELS_LIST__') {
                files.push(value)
            }
        })
        return files.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    }

    // 소설(폴더) 목록 로컬 저장/조회
    async function saveNovelsLocal(novelsList) {
        const cleanList = JSON.parse(JSON.stringify(toRaw(novelsList)))
        await filesDB.setItem('__NOVELS_LIST__', cleanList)
    }

    async function getNovelsLocal() {
        return (await filesDB.getItem('__NOVELS_LIST__')) || []
    }

    // 파일 삭제
    async function deleteFileLocal(fileId) {
        await filesDB.removeItem(fileId)
    }

    // 로그아웃 등의 이유로 모든 로컬 데이터 삭제 (Wipe)
    async function wipeAllData() {
        await filesDB.clear()
        await logsDB.clear()
    }

    return {
        filesDB, logsDB,
        isReady,
        saveFileLocal, getFileLocal, getAllFilesLocal, deleteFileLocal,
        saveNovelsLocal, getNovelsLocal,
        wipeAllData
    }
})
