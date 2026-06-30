import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useLocalStore } from './local'

export const useNovelsStore = defineStore('novels', () => {
  const novels = ref([])
  const currentNovel = ref(null)
  const nodes = ref([]) 

  const localStore = useLocalStore()

  // 소설 목록 로컬에서 로드
  async function loadNovels() {
    novels.value = await localStore.getNovels()
    if (novels.value.length > 0 && !currentNovel.value) {
      await selectNovel(novels.value[0])
    }
  }

  // 1. 소설 신규 생성 (기본 폴더 자동 세팅)
  async function createNovel(name) {
    const novelId = 'novel_' + Date.now()
    const newNovel = { id: novelId, name, syncStatus: 'local_unsynced' }
    
    novels.value.push(newNovel)
    await localStore.saveNovels(novels.value)

    // 기본 폴더인 Chapters 와 Settings 자동 생성
    const chaptersFolder = {
      id: 'folder_chapters_' + Date.now(),
      novelId: novelId,
      parentId: novelId, 
      name: 'Chapters',
      isFolder: true,
      isSetting: false,
      localModified: Date.now(),
      syncStatus: 'local_unsynced'
    }

    const settingsFolder = {
      id: 'folder_settings_' + Date.now(),
      novelId: novelId,
      parentId: novelId,
      name: 'Settings',
      isFolder: true,
      isSetting: true,
      localModified: Date.now(),
      syncStatus: 'local_unsynced'
    }

    await localStore.saveNode(chaptersFolder)
    await localStore.saveNode(settingsFolder)
    
    await selectNovel(newNovel)
    return newNovel
  }

  // 2. 작가 임의의 하위 폴더 또는 파일 생성
  async function createNode(name, parentId, isFolder, isSetting) {
    if (!currentNovel.value) return

    const node = {
      id: (isFolder ? 'folder_' : 'file_') + Date.now(),
      novelId: currentNovel.value.id,
      parentId: parentId,
      name: isFolder ? name : (name.endsWith('.md') ? name : name + '.md'), 
      isFolder,
      isSetting,
      content: isFolder ? undefined : '',
      localModified: Date.now(),
      syncStatus: 'local_unsynced'
    }

    await localStore.saveNode(node)
    nodes.value.push(node)
    return node
  }

  // 3. 노드 삭제 (하위 파일/폴더 재귀 삭제)
  async function deleteNode(nodeId) {
    const nodeToDelete = nodes.value.find(n => n.id === nodeId)
    if (!nodeToDelete) return

    if (nodeToDelete.isFolder) {
      const children = nodes.value.filter(n => n.parentId === nodeId)
      for (const child of children) {
        await deleteNode(child.id)
      }
    }

    await localStore.deleteNode(nodeId)
    nodes.value = nodes.value.filter(n => n.id !== nodeId)
  }

  // 4. 노드 이름 변경
  async function renameNode(nodeId, newName) {
    const node = nodes.value.find(n => n.id === nodeId)
    if (!node) return
    
    node.name = node.isFolder ? newName : (newName.endsWith('.md') ? newName : newName + '.md')
    node.localModified = Date.now()
    node.syncStatus = 'local_unsynced'
    
    await localStore.saveNode(node)
  }

  // 5. 다단계 계층 구조로부터 파일의 전체 깃허브 저장 경로 계산 (재귀 알고리즘)
  function calculateGitPath(nodeId) {
    const pathParts = []
    let currentNode = nodes.value.find(n => n.id === nodeId)
    
    while (currentNode) {
      pathParts.unshift(currentNode.name)
      if (currentNode.parentId === currentNovel.value.id) {
        break
      }
      currentNode = nodes.value.find(n => n.id === currentNode.parentId)
    }

    return `${currentNovel.value.name}/${pathParts.join('/')}`
  }

  async function selectNovel(novel) {
    currentNovel.value = novel
    const allNodes = await localStore.getAllNodes()
    nodes.value = allNodes.filter(n => n.novelId === novel.id)
  }

  return {
    novels, currentNovel, nodes,
    loadNovels, createNovel, createNode, deleteNode, renameNode, calculateGitPath, selectNovel
  }
})
