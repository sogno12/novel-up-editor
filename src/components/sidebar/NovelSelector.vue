<template>
    <!-- 소설 있을 때: 드롭다운 -->
    <div class="novel-selector" v-if="novels.novels.length > 0" ref="dropdownRef">
        <div class="novel-selector-row">
            <template v-if="isRenamingNovel">
                <div class="rename-row" style="width: 100%; padding: 0 8px;">
                    <input :ref="el => { if (el) renameInputRef = el }" v-model="renameNovelDraft"
                        class="file-rename-input" @keyup.enter="commitRename" @keyup.esc="cancelRename" />
                    <button class="btn-icon rename-ok" @mousedown.prevent="commitRename" title="확인">✔</button>
                    <button class="btn-icon rename-cancel" @mousedown.prevent="cancelRename" title="취소">✕</button>
                </div>
            </template>
            <template v-else>
                <div class="novel-dropdown" @click="showDropdown = !showDropdown">
                    <span class="novel-current-icon">📖</span>
                    <span class="novel-current-name">{{ novels.currentNovel?.name || '소설 선택' }}</span>
                    <span class="novel-arrow">{{ showDropdown ? '▲' : '▼' }}</span>
                </div>
                <button class="btn-icon" v-if="novels.currentNovel" @click.stop="startRename" title="이름 수정">✎</button>
                <button class="btn-icon" @click="$emit('new-novel')" title="새 소설 만들기"
                    :disabled="novels.isLoading || novels.isLoadingFiles">＋</button>
                <button class="btn-icon novel-delete-btn" v-if="novels.currentNovel"
                    @click.stop="$emit('delete-novel', novels.currentNovel)" title="이 소설 삭제">✕</button>
            </template>
        </div>
        <!-- 드롭다운 목록 -->
        <div class="novel-dropdown-list" v-if="showDropdown">
            <div v-for="novel in novels.novels" :key="novel.id" class="novel-option"
                :class="{ active: novels.currentNovel?.id === novel.id }" @click="selectNovel(novel)">
                <span>📄</span>
                <span>{{ novel.name }}</span>
                <span v-if="novels.currentNovel?.id === novel.id" class="novel-check">✓</span>
            </div>
        </div>
    </div>

    <!-- 소설 없을 때 -->
    <div class="sidebar-empty-novels" v-else-if="!novels.isLoading">
        <p>소설이 없습니다</p>
        <button class="btn btn-primary" style="font-size:13px;margin-top:10px" @click="$emit('new-novel')">
            첫 소설 만들기 ＋
        </button>
    </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useNovelsStore } from '../../stores/novels'
import { usePaneStore } from '../../stores/pane'

const emit = defineEmits(['new-novel', 'delete-novel'])

const novels = useNovelsStore()
const pane = usePaneStore()

const showDropdown = ref(false)
const dropdownRef = ref(null)

const isRenamingNovel = ref(false)
const renameNovelDraft = ref('')
let renameInputRef = null

function startRename() {
    if (!novels.currentNovel || novels.isLoading || novels.isLoadingFiles) return
    isRenamingNovel.value = true
    renameNovelDraft.value = novels.currentNovel.name
    import('vue').then(({ nextTick }) => nextTick(() => renameInputRef?.select()))
}

async function commitRename() {
    if (!isRenamingNovel.value || !novels.currentNovel) return
    const newName = renameNovelDraft.value.trim()

    if (newName && newName !== novels.currentNovel.name) {
        await novels.renameNovel(novels.currentNovel.id, newName)
    }

    isRenamingNovel.value = false
}

function cancelRename() {
    isRenamingNovel.value = false
}

async function selectNovel(novel) {
    showDropdown.value = false
    await novels.selectNovel(novel)
    if (pane.leftPane.currentFile && !novels.files.find(f => f.id === pane.leftPane.currentFile.id)) {
        pane.leftPane.currentFile = null
        pane.leftPane.content = ''
    }
    if (pane.rightPane.currentFile && !novels.files.find(f => f.id === pane.rightPane.currentFile.id)) {
        pane.rightPane.currentFile = null
        pane.rightPane.content = ''
    }
}

function handleOutsideClick(e) {
    if (dropdownRef.value && !dropdownRef.value.contains(e.target)) {
        showDropdown.value = false
    }
}
onMounted(() => document.addEventListener('mousedown', handleOutsideClick))
onUnmounted(() => document.removeEventListener('mousedown', handleOutsideClick))

// 외부에서 selectNovel 접근 가능하게 expose
defineExpose({ selectNovel })
</script>

<style scoped>
@import './sidebar.css';

/* ── NovelSelector 고유 스타일 ── */

.novel-selector {
    position: relative;
    border-bottom: 1px solid var(--border-soft);
    flex-shrink: 0;
    max-width: 100%;
}

.novel-selector-row {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px 4px 0;
    max-width: 100%;
}

.novel-dropdown {
    flex: 1 1 0px;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    cursor: pointer;
    transition: background var(--transition);
    border-radius: var(--radius-sm);
}

.novel-dropdown:hover {
    background: var(--bg-hover);
}

.novel-current-icon {
    font-size: 14px;
}

.novel-current-name {
    flex: 1 1 0px;
    min-width: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent-soft);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.novel-arrow {
    font-size: 10px;
    color: var(--text-muted);
}

.novel-delete-btn {
    color: var(--danger);
    opacity: 0.5;
    font-size: 11px;
}

.novel-delete-btn:hover {
    opacity: 1;
}

.novel-dropdown-list {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    z-index: 100;
    box-shadow: var(--shadow);
    max-height: 200px;
    overflow-y: auto;
    animation: slideUp 0.15s ease;
}

.novel-option {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    font-size: 13px;
    cursor: pointer;
    transition: background var(--transition);
    color: var(--text-secondary);
}

.novel-option:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
}

.novel-option.active {
    color: var(--accent-soft);
    font-weight: 600;
}

.novel-check {
    margin-left: auto;
    color: var(--success);
}

.sidebar-empty-novels {
    flex: 1;
    padding: 24px 16px;
    text-align: center;
    color: var(--text-muted);
    font-size: 13px;
}

@keyframes slideUp {
    from {
        transform: translateY(-5px);
        opacity: 0;
    }

    to {
        transform: translateY(0);
        opacity: 1;
    }
}
</style>
