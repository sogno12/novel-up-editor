<template>
  <!-- 1. 폴더 노드인 경우 -->
  <v-list-group v-if="node.isFolder" :value="node.id">
    <template #activator="{ props }">
      <v-list-item v-bind="props" prepend-icon="mdi-folder" :title="node.name">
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
      @create-click="$emit('create-click', $event)"
      @rename-click="$emit('rename-click', $event)"
      @delete-click="$emit('delete-click', $event)"
    />
  </v-list-group>

  <!-- 2. 파일 노드인 경우 -->
  <v-list-item
    v-else
    prepend-icon="mdi-file-document-outline"
    :title="node.name.replace('.md', '')"
    @click="$emit('select-file', node)"
  >
    <template #append>
      <v-btn icon="mdi-pencil" size="x-small" variant="text" @click.stop="$emit('rename-click', node)" title="이름 변경" />
      <v-btn icon="mdi-delete" size="x-small" variant="text" color="error" @click.stop="$emit('delete-click', node)" title="삭제" />
    </template>
  </v-list-item>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  node: Object,
  allNodes: Array
})

defineEmits(['select-file', 'create-click', 'rename-click', 'delete-click'])

// 기본 폴더인 'Chapters'와 'Settings'는 삭제/이름변경을 제한함
const isDeletable = computed(() => {
  return props.node.name !== 'Chapters' && props.node.name !== 'Settings'
})

// 현재 폴더를 부모로 삼는 자식 노드 필터링
const children = computed(() => {
  return props.allNodes.filter(n => n.parentId === props.node.id)
})
</script>

