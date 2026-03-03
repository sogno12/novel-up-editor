<template>
    <!-- 화 목록 헤더 -->
    <div class="chapter-header">
        <span class="chapter-label">화 목록</span>
        <div class="chapter-actions">
            <button class="btn-icon" @click="showNewFileModal = true" title="새 화/폴더 추가">＋</button>
            <button class="btn-icon split-pane-btn" @click="pane.toggleSplit()"
                :title="pane.splitEnabled ? '분할창 끄기' : '분할창 켜기'"
                :class="{ 'split-active': pane.splitEnabled }">⊞</button>
        </div>
    </div>

    <!-- 화 목록 본문 -->
    <div class="sidebar-files">
        <div v-if="drive.isLoadingFiles" class="sidebar-loading">
            <span class="spin">⟳</span> 불러오는 중...
        </div>
        <div v-else-if="drive.files.length === 0" class="sidebar-empty">
            화가 없습니다.<br />
            <button class="btn btn-ghost" style="margin-top:12px;font-size:13px" @click="showNewFileModal = true">첫 화
                만들기
                ＋</button>
        </div>

        <!-- 동기화 진행 상황 -->
        <div v-if="syncQueue.isSyncing" class="sidebar-loading"
            style="font-size: 11px; padding: 8px; color: var(--accent);">
            <span class="spin">⟳</span> 백그라운드 구글 업로드 중... ({{ syncQueue.queue.length }}개 남음)
        </div>

        <!-- 1-Depth 폴더 구조 -->
        <template v-for="folder in visibleFolders" :key="folder.id">
            <!-- 폴더 헤더: 드롭 타겟 -->
            <div class="folder-header" @click="toggleFolder(folder.id)"
                :class="{ active: openFolders[folder.id], 'drag-over': dragOverFolderId === folder.id }"
                @dragover.prevent="onFolderDragOver($event, folder.id)"
                @dragleave="onFolderDragLeave($event, folder.id)" @drop.prevent="onDropToFolder($event, folder.id)">
                <span class="folder-icon">{{ openFolders[folder.id] ? '📂' : '📁' }}</span>
                <span class="folder-name">{{ folder.name }} [D:{{ folder.syncStatus }}]</span>
                <span class="folder-count">({{ getFilesByFolder(folder.id).length }})</span>
                <button class="btn-icon file-delete" @click.stop="$emit('delete-file', folder)"
                    :disabled="isDeletingId === folder.id" title="폴더 삭제">
                    <span v-if="isDeletingId === folder.id" class="spin" style="font-size:10px">⟳</span>
                    <span v-else>✕</span>
                </button>
                <span class="folder-chevron">{{ openFolders[folder.id] ? '▼' : '▶' }}</span>
            </div>

            <div v-if="openFolders[folder.id]" class="folder-content">
                <div v-if="getFilesByFolder(folder.id).length === 0" class="folder-empty">비어있음</div>
                <div v-for="file in getFilesByFolder(folder.id)" :key="file.id" class="file-item file-indented"
                    :class="{ active: activeFile?.id === file.id, 'is-renaming': renamingId === file.id }"
                    draggable="true" @dragstart="onFileDragStart($event, file, renamingId, isLocked)"
                    @dragend="onDragEnd" @click="handleFileClick(file)">
                    <!-- 수정 모드: 이름 + 폴더 위치 동시 편집 -->
                    <template v-if="renamingId === file.id">
                        <div class="rename-row" @click.stop>
                            <input :ref="el => { if (el) renameInputRef = el }" v-model="renameDraft"
                                class="file-rename-input" @keyup.enter="commitRename(file)" @keyup.esc="cancelRename" />
                            <select v-model="renameFolderDraft" class="folder-select" @mousedown.stop>
                                <option :value="null">— 최상단 (분류없음) —</option>
                                <option v-for="f in visibleFolders" :key="f.id" :value="f.id">{{ f.name }}[D:{{
                                    f.syncStatus }}]</option>
                            </select>
                            <button class="btn-icon rename-ok" @mousedown.prevent="commitRename(file)"
                                title="확인">✔</button>
                            <button class="btn-icon rename-cancel" @mousedown.prevent="cancelRename"
                                title="취소">✕</button>
                        </div>
                    </template>
                    <span v-else class="file-name">{{ displayName(file.name) }}[D:{{ file.syncStatus }}]</span>
                    <span v-if="file.syncStatus && file.syncStatus !== syncStatus.synced" class="sync-badge"
                        :class="'status-' + file.syncStatus" @click.stop="$emit('sync-action', file)"
                        :title="getSyncTitle(file.syncStatus)">
                        {{ getSyncIcon(file.syncStatus) }}
                    </span>
                    <button v-if="renamingId !== file.id" class="btn-icon file-rename" @click.stop="startRename(file)"
                        title="수정">✎</button>
                    <button v-if="renamingId !== file.id" class="btn-icon file-delete"
                        @click.stop="$emit('delete-file', file)" :disabled="isDeletingId === file.id" title="삭제">
                        <span v-if="isDeletingId === file.id" class="spin" style="font-size:10px">⟳</span>
                        <span v-else>✕</span>
                    </button>
                </div>
            </div>
        </template>

        <!-- 루트 드롭존: 폴더에서 쿠네 Root로 이동 -->
        <div class="root-drop-zone" :class="{ 'drag-over': dragOverFolderId === '__root__', 'is-dragging': isDragging }"
            @dragover.prevent="onFolderDragOver('__root__')" @dragleave="onFolderDragLeave('__root__')"
            @drop.prevent="onDropToFolder($event, null)">
            ↓ 본문(루트)로 이동
        </div>

        <!-- Root level files -->
        <div v-for="file in uncategorizedFiles" :key="file.id" class="file-item"
            :class="{ active: activeFile?.id === file.id, 'is-renaming': renamingId === file.id }" draggable="true"
            @dragstart="onFileDragStart($event, file)" @dragend="onDragEnd" @click="handleFileClick(file)">
            <!-- 수정 모드: 이름 + 폴더 위치 동시 편집 -->
            <template v-if="renamingId === file.id">
                <div class="rename-row" @click.stop>
                    <input :ref="el => { if (el) renameInputRef = el }" v-model="renameDraft" class="file-rename-input"
                        @keyup.enter="commitRename(file)" @keyup.esc="cancelRename" />
                    <select v-model="renameFolderDraft" class="folder-select" @mousedown.stop>
                        <option :value="null">— 최상단 (분류없음) —</option>
                        <option v-for="f in visibleFolders" :key="f.id" :value="f.id">{{ f.name }}</option>
                    </select>
                    <button class="btn-icon rename-ok" @mousedown.prevent="commitRename(file)" title="확인">✔</button>
                    <button class="btn-icon rename-cancel" @mousedown.prevent="cancelRename" title="취소">✕</button>
                </div>
            </template>
            <span v-else class="file-name">{{ displayName(file.name) }} [D:{{ file.syncStatus }}]</span>
            <span v-if="file.syncStatus && file.syncStatus !== syncStatus.synced" class="sync-badge"
                :class="'status-' + file.syncStatus" @click.stop="$emit('sync-action', file)"
                :title="getSyncTitle(file.syncStatus)">
                {{ getSyncIcon(file.syncStatus) }}
            </span>
            <button v-if="renamingId !== file.id" class="btn-icon file-rename" @click.stop="startRename(file)"
                title="수정">✎</button>
            <button v-if="renamingId !== file.id" class="btn-icon file-delete" @click.stop="$emit('delete-file', file)"
                :disabled="isDeletingId === file.id" title="삭제">
                <span v-if="isDeletingId === file.id" class="spin" style="font-size:10px">⟳</span>
                <span v-else>✕</span>
            </button>
        </div>
    </div>

    <!-- 이전/다음 편 네비게이션 -->
    <div class="sidebar-nav" v-if="activeFile && drive.files.length > 1">
        <button class="btn btn-ghost nav-btn" @click="$emit('prev')" :disabled="currentIdx <= 0 || isLocked">← 이전
            편</button>
        <button class="btn btn-ghost nav-btn" @click="$emit('next')"
            :disabled="currentIdx >= drive.files.length - 1 || isLocked">다음 편 →</button>
    </div>
    <!-- 새 화/폴더 추가 모달 -->
    <div class="modal-backdrop" v-if="showNewFileModal" @click.self="showNewFileModal = false">
        <div class="modal">
            <div class="modal-header">
                <span class="modal-title">새 화/폴더 추가 — {{ drive.currentNovel?.name }}</span>
                <button class="btn-icon" @click="showNewFileModal = false">✕</button>
            </div>

            <div style="display:flex; flex-direction:column; gap: 12px; margin-bottom: 16px;">
                <!-- 종류 선택 (폴더 vs 원고) -->
                <div style="display:flex; gap: 16px;">
                    <label class="radio-label">
                        <input type="radio" v-model="newItemsType" value="file" />
                        <span>원고(📝)</span>
                    </label>
                    <label class="radio-label">
                        <input type="radio" v-model="newItemsType" value="folder" />
                        <span>새 폴더(📁)</span>
                    </label>
                </div>

                <!-- 위치 선택 (원고를 만들 때만) -->
                <div v-if="newItemsType === 'file'">
                    <select v-model="selectedFolderId" class="input" style="padding: 6px;">
                        <option :value="null">-- 분류되지 않은 원고 (최상단) --</option>
                        <option v-for="folder in visibleFolders" :key="folder.id" :value="folder.id">
                            {{ folder.name }}
                        </option>
                    </select>
                </div>

                <!-- 이름 입력 -->
                <input v-model="newFileName" class="input"
                    :placeholder="newItemsType === 'folder' ? '폴더명 (예: 1장, 프롤로그)' : '파일명 (예: 1화_만남)'"
                    @keyup.enter="createFile" />
            </div>

            <p style="font-size:12px;color:var(--text-muted);">💡 앞에 번호를 붙이면 정렬이 편합니다.</p>
            <div class="modal-footer">
                <button class="btn btn-ghost" @click="showNewFileModal = false" :disabled="isCreating">취소</button>
                <button class="btn btn-primary" @click="createFile" :disabled="!newFileName.trim() || isCreating">
                    <span v-if="isCreating" class="spin">⟳</span>
                    <span v-else>만들기</span>
                </button>
            </div>
        </div>
    </div>

</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useDriveStore, syncStatus } from '../../stores/drive'
import { usePaneStore } from '../../stores/pane'
import { useSyncQueueStore } from '../../stores/syncQueue'
import { useDragAndDrop } from '../../composables/useDragAndDrop'

const emit = defineEmits(['delete-file', 'sync-action', 'prev', 'next'])

const props = defineProps({
    isDeletingId: { default: null },
    currentIdx: { type: Number, default: -1 },
    activeFile: { default: null },
})

const auth = useAuthStore()
const drive = useDriveStore()
const pane = usePaneStore()
const syncQueue = useSyncQueueStore()

const newItemsType = ref('file') // 'file' | 'folder'
const selectedFolderId = ref(null)

const showNewFileModal = ref(false)
const newFileName = ref('')
const isCreating = ref(false)

const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles)

const openFolders = ref({})

const visibleFolders = computed(() =>
    drive.files.filter(f => f.isFolder && f.name !== '_Settings' && !f.isSetting)
)

function getFilesByFolder(folderId) {
    return drive.files.filter(f => !f.isFolder && f.chapterId === folderId && !f.isSetting)
}

const uncategorizedFiles = computed(() =>
    drive.files.filter(f => !f.isFolder && !f.chapterId && !f.isSetting)
)

function toggleFolder(folderId) {
    openFolders.value[folderId] = !openFolders.value[folderId]
}

function displayName(name) { return name.replace(/\.md$/, '') }

function getSyncIcon(status) {
    if (status === syncStatus.local_unsynced || status === syncStatus.pending_move || status === syncStatus.pending_delete) return '☁️⬆️'
    else if (status === syncStatus.remote_newer) return '☁️⬇️'
    else if (status === syncStatus.conflict || status === syncStatus.remote_newer_moved) return '⚠️'
    return ''
}
function getSyncTitle(status) {
    if (status === syncStatus.local_unsynced) return '클라우드로 업로드 대기중'
    else if (status === syncStatus.remote_newer) return '클라우드에 새 버전 있음'
    else if (status === syncStatus.conflict) return '충돌 발생! (양쪽 모두 수정됨)'
    else if (status === syncStatus.remote_newer_moved) return '클라우드 최신 + 로컬 위치 변경 충돌'
    else if (status === syncStatus.pending_move) return '클라우드로 이동 대기중'
    else if (status === syncStatus.pending_delete) return '클라우드에서 삭제 대기중'
    return '동기화됨'
}

// ─── 드래그 앤 드롭 (컴포저블 사용) ───
const { dragOverFolderId, isDragging, onFileDragStart, onDragEnd, onFolderDragOver, onFolderDragLeave, onDropToFolder } = useDragAndDrop(drive)

// ─── 파일명 + 위치 인라인 수정 ───
const renamingId = ref(null)
const renameDraft = ref('')
const renameFolderDraft = ref(null)  // 수정 중 선택된 폴더 ID
let renameInputRef = null
let isCommitting = false  // blur/mousedown 중복 커밋 방지

function startRename(file) {
    if (isLocked.value) return
    isCommitting = false
    renamingId.value = file.id
    renameDraft.value = displayName(file.name)
    renameFolderDraft.value = file.chapterId || null  // 현재 폴더 초기값
    nextTick(() => renameInputRef?.select())
}

async function commitRename(file) {
    if (renamingId.value !== file.id || isCommitting) return
    isCommitting = true
    renamingId.value = null

    const newName = renameDraft.value.trim()
    const newFolderId = renameFolderDraft.value  // null = 최상단
    const oldFolderId = file.chapterId || null

    // 이름 변경
    if (newName && newName !== displayName(file.name)) {
        await drive.renameFile(file.id, newName)
        const updatedName = newName.endsWith('.md') ? newName : newName + '.md'
        if (pane.leftPane.currentFile?.id === file.id) {
            pane.leftPane.currentFile = { ...pane.leftPane.currentFile, name: updatedName }
        }
        if (pane.rightPane.currentFile?.id === file.id) {
            pane.rightPane.currentFile = { ...pane.rightPane.currentFile, name: updatedName }
        }
    }

    // 폴더 위치 변경
    if (newFolderId !== oldFolderId) {
        await drive.moveFile(file.id, newFolderId)
    }

    isCommitting = false
}

function cancelRename() { renamingId.value = null }

// ─── 드래그 앤 드롭 (컴포저블 사용) ───
// useDragAndDrop()에서 처리하므로 삭제

async function handleFileClick(file) {
    if (isLocked.value) return
    if (renamingId.value === file.id) return
    await pane.openInActive(file)
    if (pane.isMobile) pane.isSidebarOpen = false
}

async function createFile() {
    if (!newFileName.value.trim() || isCreating.value) return
    isCreating.value = true
    try {
        let folderInfo = null
        // 선택된 챕터가 있다면 메타데이터용 정보 추출
        if (newItemsType.value === 'file' && selectedFolderId.value) {
            folderInfo = drive.files.find(f => f.isFolder && f.id === selectedFolderId.value && !f.isSetting)
        }

        const file = await drive.createFile(newFileName.value.trim(), {
            isFolder: newItemsType.value === 'folder',
            chapterId: newItemsType.value === 'folder' ? null : selectedFolderId.value,
            chapterName: folderInfo ? folderInfo.name : null
        })

        newFileName.value = ''
        showNewFileModal.value = false

        // 일반 파일이면 열어줌
        if (!file.isFolder) {
            const created = drive.files.find(f => f.id === file.id)
            if (created) await pane.openInActive(created)
        }
    } finally {
        isCreating.value = false
    }
}

</script>

<style scoped>
.chapter-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 14px;
    border-bottom: 1px solid var(--border-soft);
    flex-shrink: 0;
}

.chapter-label {
    font-size: 11px;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.chapter-actions {
    display: flex;
    gap: 2px;
    align-items: center;
}

.split-active {
    color: var(--accent) !important;
}

@media (max-width: 768px) {
    .split-pane-btn {
        display: none !important;
    }
}

.sidebar-files {
    font-size: calc(14px * var(--font-size-ratio) / 100);
    font-family: var(--font-family-prose);
    flex: 1;
    overflow-y: auto;
    padding: 4px 0;
}

.sidebar-loading,
.sidebar-empty {
    padding: 24px 16px;
    text-align: center;
    color: var(--text-muted);
    font-size: 1em;
    line-height: 1.8;
}

.folder-header {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-secondary);
    border-bottom: 1px solid var(--border-soft);
    user-select: none;
    transition: background var(--transition);
    white-space: nowrap;
    overflow: hidden;
}

.folder-header:hover {
    background: var(--bg-hover);
}

.folder-header.active {
    color: var(--accent-soft);
}

.folder-icon {
    font-size: 14px;
    flex-shrink: 0;
}

.folder-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.folder-count {
    font-size: 11px;
    color: var(--text-muted);
    flex-shrink: 0;
}

.folder-chevron {
    font-size: 9px;
    color: var(--text-muted);
    flex-shrink: 0;
}

.folder-content {
    background: var(--bg-base);
}

/* 드래그 중 파일 아이템 커서 */
.file-item[draggable="true"] {
    cursor: grab;
}

.file-item[draggable="true"]:active {
    cursor: grabbing;
}

.folder-empty {
    padding: 8px 16px;
    font-size: 12px;
    color: var(--text-muted);
}

.file-item {
    display: flex;
    align-items: center;
    gap: 0.3em;
    padding: 0.3em 1em;
    cursor: pointer;
    transition: background var(--transition);
    position: relative;
}

.file-item:hover {
    background: var(--bg-hover);
}

.file-item.active {
    background: var(--accent-glow);
    border-right: 2px solid var(--accent);
}

.file-indented {
    padding-left: 1.8em;
}

.file-name {
    flex: 1;
    font-size: 1em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.file-item.active .file-name {
    font-weight: 500;
}

.file-delete {
    opacity: 0;
    font-size: 11px;
    color: var(--danger);
    transition: opacity var(--transition);
}

.file-item:hover .file-delete,
.folder-header:hover .file-delete {
    opacity: 0.7;
}

.file-delete:hover {
    opacity: 1 !important;
}

.file-rename {
    opacity: 0;
    font-size: 12px;
    color: var(--text-muted);
    transition: opacity var(--transition);
}

.file-item:hover .file-rename {
    opacity: 0.6;
}

.file-rename:hover {
    opacity: 1 !important;
    color: var(--accent-soft);
}

.file-rename-input {
    flex: 1;
    background: var(--bg-base);
    border: 1px solid var(--accent);
    border-radius: 3px;
    color: var(--text-primary);
    font-size: 1em;
    padding: 1px 5px;
    outline: none;
    min-width: 0;
    font-family: inherit;
}

/* 수정 모드 행 (이름 input + 폴더 select + 버튼) */
.rename-row {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: 1;
    min-width: 0;
    padding: 2px 0;
}

.folder-select {
    background: var(--bg-base);
    border: 1px solid var(--border);
    border-radius: 3px;
    color: var(--text-secondary);
    font-size: 11px;
    padding: 2px 4px;
    outline: none;
    cursor: pointer;
    max-width: 90px;
    flex-shrink: 0;
}

.folder-select:focus {
    border-color: var(--accent);
}

.rename-ok {
    font-size: 12px;
    color: var(--accent);
    flex-shrink: 0;
    padding: 2px 4px;
}

.rename-cancel {
    font-size: 11px;
    color: var(--text-muted);
    flex-shrink: 0;
    padding: 2px 4px;
}

.rename-ok:hover {
    color: var(--accent-soft);
}

.rename-cancel:hover {
    color: var(--danger);
}

.sync-badge {
    font-size: 12px;
    margin-left: 4px;
    margin-right: 4px;
    padding: 2px;
    border-radius: 4px;
    cursor: pointer;
    background: var(--bg-base);
    opacity: 0.8;
    transition: opacity 0.2s;
    flex-shrink: 0;
}

.sync-badge:hover {
    opacity: 1;
    background: var(--bg-hover);
}

.status-local_unsynced {
    color: #fbc02d;
}

.status-remote_newer {
    color: #29b6f6;
}

.status-conflict {
    color: #f44336;
}

.sidebar-nav {
    display: flex;
    padding: 10px;
    gap: 6px;
    border-top: 1px solid var(--border-soft);
    flex-shrink: 0;
}

.nav-btn {
    flex: 1;
    justify-content: center;
    padding: 8px 4px;
    font-size: 12px;
}

.spin {
    display: inline-block;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}
</style>
