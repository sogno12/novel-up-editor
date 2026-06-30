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

  // 소설 완전 삭제 (하위 모든 폴더/파일 노드 제거 포함)
  async function deleteNovel(novelId) {
    const novelIndex = novels.value.findIndex(n => n.id === novelId)
    if (novelIndex === -1) return

    // 1. 해당 소설에 속한 모든 노드 로컬 DB에서 삭제
    const allDbNodes = await localStore.getAllNodes()
    const thisNovelNodes = allDbNodes.filter(n => n.novelId === novelId)
    for (const node of thisNovelNodes) {
      await localStore.deleteNode(node.id)
    }

    // 2. 소설 목록에서 제거 및 로컬 저장소 백업
    novels.value.splice(novelIndex, 1)
    await localStore.saveNovels(novels.value)

    // 3. 현재 삭제한 소설이 선택되어 있는 경우 타 소설로 강제 전환 처리
    if (currentNovel.value && currentNovel.value.id === novelId) {
      if (novels.value.length > 0) {
        await selectNovel(novels.value[0])
      } else {
        currentNovel.value = null
        nodes.value = []
      }
    } else {
      // 노드 메모리 목록 리프레시
      if (currentNovel.value) {
        await selectNovel(currentNovel.value)
      }
    }
  }

  // 소설 이름 변경
  async function renameNovel(novelId, newName) {
    const novel = novels.value.find(n => n.id === novelId)
    if (!novel) return
    
    novel.name = newName
    await localStore.saveNovels(novels.value)
    
    // 현재 선택된 소설 상태 갱신
    if (currentNovel.value && currentNovel.value.id === novelId) {
      currentNovel.value = { ...novel }
    }
  }

  // 2. 작가 임의의 하위 폴더 또는 파일 생성 (본문 데이터 주입 지원)
  async function createNode(name, parentId, isFolder, isSetting, content = '') {
    if (!currentNovel.value) return

    const node = {
      id: (isFolder ? 'folder_' : 'file_') + Date.now(),
      novelId: currentNovel.value.id,
      parentId: parentId,
      name: isFolder ? name : (name.endsWith('.md') ? name : name + '.md'), 
      isFolder,
      isSetting,
      content: isFolder ? undefined : content,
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

  // 6. 노드 위치 이동 (DND 트리 재정렬 및 일괄 이동 지원)
  async function moveNode(nodeId, newParentId) {
    if (nodeId === newParentId) return false

    const node = nodes.value.find(n => n.id === nodeId)
    const newParent = nodes.value.find(n => n.id === newParentId)
    if (!node || !newParent) return false

    // 1. Chapters ↔ Settings 교차 이동 차단 (동일 타입의 폴더로만 이동 가능)
    if (node.isSetting !== newParent.isSetting) {
      alert('⚠️ 원고는 원고 폴더로, 설정 정보는 설정 폴더로만 이동할 수 있습니다.')
      return false
    }

    // 2. 순환 참조(자기 자신이나 자신의 하위 폴더로 이동) 방지 검증
    let currentParent = newParent
    while (currentParent) {
      if (currentParent.id === nodeId) {
        alert('⚠️ 자기 자신이나 하위 폴더로는 이동할 수 없습니다.')
        return false
      }
      if (currentParent.parentId === currentNovel.value.id) break
      currentParent = nodes.value.find(n => n.id === currentParent.parentId)
    }

    // 3. 부모 ID 변경 및 상태 마킹
    node.parentId = newParentId
    node.localModified = Date.now()
    node.syncStatus = 'local_unsynced'

    // 4. DB 및 메모리 갱신
    await localStore.saveNode(node)
    
    // 메모리 갱신 (반응성 확보를 위해 복제 대입)
    const idx = nodes.value.findIndex(n => n.id === nodeId)
    if (idx !== -1) {
      nodes.value.splice(idx, 1, { ...node })
    }
    
    return true
  }

  async function selectNovel(novel) {
    currentNovel.value = novel
    const allNodes = await localStore.getAllNodes()
    nodes.value = allNodes.filter(n => n.novelId === novel.id)
  }

  return {
    novels, currentNovel, nodes,
    loadNovels, createNovel, renameNovel, deleteNovel, createNode, deleteNode, renameNode, calculateGitPath, selectNovel, moveNode
  }
})
