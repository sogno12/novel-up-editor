<template>
  <!-- 1. 폴더 노드인 경우 -->
  <v-list-group v-if="node.isFolder" :value="node.id">
    <template #activator="{ props }">
      <v-list-item 
        v-bind="props" 
        prepend-icon="mdi-folder" 
        :title="node.name"
        :draggable="isDeletable"
        @dragstart.stop="onDragStart($event, node)"
        @dragover.prevent.stop="onDragOver($event, node)"
        @dragleave.stop="isDragOver = false"
        @drop.prevent.stop="onDrop($event, node)"
        :class="{ 'drag-over-folder': isDragOver }"
      >
        <template #append>
          <!-- 하위 항목 추가 버튼 -->
          <v-btn icon="mdi-plus" size="x-small" variant="text" @click.stop="$emit('create-click', node)" title="하위 항목 추가" />
          <!-- 기본 폴더(Chapters, Settings)가 아닐 경우에만 삭제/이름변경 허용 -->
          <template v-if="isDeletable">
            <v-btn icon="mdi-pencil" size="x-small" variant="text" @click.stop="$emit('rename-click', node)" title="이름 변경" />
            <v-btn icon="mdi-delete" size="x-small" variant="text" color="error" @click.stop="$emit('delete-click', node)" title="삭제" />
          </template>
        </template>
      </v-list-item>
    </template>

    <!-- 자식 노드 재귀 호출 -->
    <tree-node
      v-for="child in children"
      :key="child.id"
      :node="child"
      :all-nodes="allNodes"
      @select-file="$emit('select-file', $event)"
      @select-file-secondary="$emit('select-file-secondary', $event)"
      @create-click="$emit('create-click', $event)"
      @rename-click="$emit('rename-click', $event)"
      @delete-click="$emit('delete-click', $event)"
      @move-node="$emit('move-node', $event)"
    />
  </v-list-group>

  <!-- 2. 파일 노드인 경우 -->
  <v-list-item
    v-else
    prepend-icon="mdi-file-document-outline"
    :title="node.name.replace('.md', '')"
    @click="$emit('select-file', node)"
    draggable="true"
    @dragstart.stop="onDragStart($event, node)"
  >
    <template #append>
      <v-btn v-if="!isMobile" icon="mdi-book-open-outline" size="x-small" variant="text" @click.stop="$emit('select-file-secondary', node)" title="오른쪽 창에서 열기" />
      <v-btn icon="mdi-pencil" size="x-small" variant="text" @click.stop="$emit('rename-click', node)" title="이름 변경" />
      <v-btn icon="mdi-delete" size="x-small" variant="text" color="error" @click.stop="$emit('delete-click', node)" title="삭제" />
    </template>
  </v-list-item>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps({
  node: Object,
  allNodes: Array
})

const emit = defineEmits(['select-file', 'select-file-secondary', 'create-click', 'rename-click', 'delete-click', 'move-node'])

const { xs, sm } = useDisplay()
const isMobile = computed(() => xs.value || sm.value)

const isDragOver = ref(false)

// 기본 폴더인 'Chapters'와 'Settings'는 삭제/이름변경/드래그를 제한함
const isDeletable = computed(() => {
  return props.node.name !== 'Chapters' && props.node.name !== 'Settings'
})

// 현재 폴더를 부모로 삼는 자식 노드 필터링
const children = computed(() => {
  return props.allNodes.filter(n => n.parentId === props.node.id)
})

// === 드래그 앤 드롭 트리 구현 ===
function onDragStart(e, node) {
  e.dataTransfer.setData('text/plain', node.id)
  e.dataTransfer.effectAllowed = 'move'
}

function onDragOver(e, targetNode) {
  // 타겟이 폴더이고, 드래그 중인 노드가 자신과 같지 않을 때만 드롭 수락
  if (targetNode.isFolder) {
    isDragOver.value = true
  }
}

function onDrop(e, targetFolder) {
  isDragOver.value = false
  const draggedNodeId = e.dataTransfer.getData('text/plain')
  if (draggedNodeId && draggedNodeId !== targetFolder.id) {
    emit('move-node', { nodeId: draggedNodeId, newParentId: targetFolder.id })
  }
}
</script>

<style scoped>
/* 드래그 오버 피드백 스타일 */
.drag-over-folder {
  background-color: rgba(156, 39, 176, 0.08) !important;
  border: 1px dashed var(--v-theme-primary) !important;
  border-radius: 4px;
}
</style>

