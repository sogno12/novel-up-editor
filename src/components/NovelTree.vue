<template>
  <div class="novel-tree-container">
    <div v-if="!currentNovel" class="text-center pa-4 text-grey-darken-1 text-body-2">
      선택된 소설이 없습니다.
    </div>
    
    <v-list v-else density="compact" open-strategy="multiple" class="bg-transparent pa-0">
      <!-- Chapters 및 Settings 루트 노드 렌더링 -->
      <tree-node
        v-for="rootNode in rootNodes"
        :key="rootNode.id"
        :node="rootNode"
        :all-nodes="nodes"
        @select-file="onSelectFile"
        @select-file-secondary="onSelectFileSecondary"
        @create-click="onCreateClick"
        @rename-click="onRenameClick"
        @delete-click="onDeleteClick"
        @move-node="onMoveNode"
      />
    </v-list>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useNovelsStore } from '../stores/novels'
import TreeNode from './TreeNode.vue'

const props = defineProps({
  mode: {
    type: String,
    default: 'chapters' // 'chapters' 또는 'settings'
  }
})

const novelsStore = useNovelsStore()

const currentNovel = computed(() => novelsStore.currentNovel)
const nodes = computed(() => novelsStore.nodes)

// 최상위 루트 노드 (Chapters 또는 Settings의 내부 하위 자식 노드들만 반환)
const rootNodes = computed(() => {
  if (!currentNovel.value) return []
  const targetParentName = props.mode === 'chapters' ? 'Chapters' : 'Settings'
  const parentFolder = nodes.value.find(
    n => n.novelId === currentNovel.value.id && 
         n.parentId === currentNovel.value.id && 
         n.name === targetParentName
  )
  if (!parentFolder) return []
  return nodes.value.filter(n => n.parentId === parentFolder.id)
})

const emit = defineEmits(['select-file', 'select-file-secondary', 'create-node', 'rename-node', 'delete-node', 'move-node'])

function onSelectFile(file) {
  emit('select-file', file)
}

function onSelectFileSecondary(file) {
  emit('select-file-secondary', file)
}

function onMoveNode(payload) {
  emit('move-node', payload)
}

function onCreateClick(parentFolder) {
  emit('create-node', parentFolder)
}

function onRenameClick(node) {
  emit('rename-node', node)
}

function onDeleteClick(node) {
  emit('delete-node', node)
}
</script>

