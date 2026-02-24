<template>
  <div class="editor-layout">
    <!-- 좌측 패널 (항상 표시) -->
    <EditorPane
      :pane="pane.leftPane"
      :is-active="!pane.splitEnabled || pane.activePane === 'left'"
      :split-mode="pane.splitEnabled"
      :closable="false"
      @activate="pane.setActivePane('left')"
    />

    <!-- 우측 패널 (분할 모드일 때만) -->
    <Transition name="pane-slide">
      <EditorPane
        v-if="pane.splitEnabled"
        :pane="pane.rightPane"
        :is-active="pane.activePane === 'right'"
        :split-mode="true"
        :closable="true"
        @activate="pane.setActivePane('right')"
        @close="pane.toggleSplit()"
      />
    </Transition>
  </div>
</template>

<script setup>
import EditorPane from './EditorPane.vue'
import { usePaneStore } from '../stores/pane'

const pane = usePaneStore()
</script>

<style scoped>
.editor-layout {
  flex: 1;
  display: flex;
  flex-direction: row;
  min-width: 0;
  overflow: hidden;
}

.pane-slide-enter-active,
.pane-slide-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.pane-slide-enter-from,
.pane-slide-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>
