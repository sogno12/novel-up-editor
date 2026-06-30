import { defineStore } from 'pinia'
import localforage from 'localforage'

// 로컬 저장소 인스턴스 생성 (v2 접미사 제거)
const nodeDb = localforage.createInstance({ name: 'novel_up_nodes' })
const novelDb = localforage.createInstance({ name: 'novel_up_novels' })

export const useLocalStore = defineStore('local', () => {
  // 브라우저 영구 저장소 권한 요청 (캐시 삭제 방어)
  async function requestPersistentStorage() {
    if (navigator.storage && navigator.storage.persist) {
      const isPersisted = await navigator.storage.persist()
      console.log(`[Storage] 영구 저장소 권한 획득 여부: ${isPersisted}`)
    }
  }

  async function saveNode(node) {
    return await nodeDb.setItem(node.id, JSON.parse(JSON.stringify(node)))
  }

  async function getNode(id) {
    return await nodeDb.getItem(id)
  }

  async function getAllNodes() {
    const nodes = []
    await nodeDb.iterate((value) => { nodes.push(value) })
    return nodes
  }

  async function deleteNode(id) {
    return await nodeDb.removeItem(id)
  }

  async function saveNovels(novels) {
    return await novelDb.setItem('list', JSON.parse(JSON.stringify(novels)))
  }

  async function getNovels() {
    return await novelDb.getItem('list') || []
  }

  return {
    requestPersistentStorage,
    saveNode, getNode, getAllNodes, deleteNode,
    saveNovels, getNovels
  }
})
