<template>
    <!-- 설정집 헤더 -->
    <div class="chapter-header">
        <span class="chapter-label">설정집 &amp; 메모</span>
        <div class="chapter-actions">
            <button class="btn-icon" @click="showNewSettingModal = true" title="새 설정 문서">＋</button>
        </div>
    </div>

    <!-- 설정 파일 목록 -->
    <div class="sidebar-files">
        <!-- 설정 폴더 아코디언 -->
        <template v-for="folder in visibleSettingFolders" :key="folder.id">
            <div class="folder-header" @click="toggleFolder(folder.id)">
                <span class="folder-icon">{{ openFolders[folder.id] ? '📂' : '📁' }}</span>
                <span class="folder-name">{{ folder.name }}</span>
                <span class="folder-actions">
                    <button class="btn-icon file-delete" @click.stop="$emit('delete-file', folder)"
                        :disabled="isDeletingId === folder.id" title="삭제">✕</button>
                </span>
            </div>
            <div class="folder-content" v-show="openFolders[folder.id]">
                <div v-for="file in getSettingFilesByFolder(folder.id)" :key="file.id" class="file-item"
                    :class="{ active: activeFile?.id === file.id }" @click="handleFileClick(file)">
                    <span class="file-icon">📘</span>
                    <span class="file-name">{{ displayName(file.name) }}</span>
                    <span v-if="auth.isLoggedIn && file.syncStatus === 'conflict'" class="sync-badge status-conflict"
                        @click.stop="$emit('sync-action', file)" title="충돌">⚠️</span>
                    <button class="btn-icon file-delete" @click.stop="$emit('delete-file', file)"
                        :disabled="isDeletingId === file.id" title="삭제">✕</button>
                </div>
            </div>
        </template>

        <!-- 루트 설정 문서 -->
        <div v-for="file in uncategorizedSettingsFiles" :key="file.id" class="file-item"
            :class="{ active: activeFile?.id === file.id }" @click="handleFileClick(file)">
            <span class="file-icon">📘</span>
            <span class="file-name">{{ displayName(file.name) }}</span>
            <span v-if="auth.isLoggedIn && file.syncStatus === 'conflict'" class="sync-badge status-conflict"
                @click.stop="$emit('sync-action', file)" title="충돌">⚠️</span>
            <button class="btn-icon file-delete" @click.stop="$emit('delete-file', file)"
                :disabled="isDeletingId === file.id" title="삭제">✕</button>
        </div>

        <div v-if="visibleSettingFolders.length === 0 && uncategorizedSettingsFiles.length === 0" class="sidebar-empty">
            설정 문서가 없습니다.
        </div>
    </div>

    <!-- 퀵 메모 패널 -->
    <div class="quick-memo-panel">
        <div class="quick-memo-header">⚡ 퀵 메모 (자동 저장)</div>
        <textarea v-model="quickMemoDraft" class="quick-memo-input" placeholder="떠오른 아이디어를 바로 적어보세요..."
            @keydown.enter.prevent="saveQuickMemo"></textarea>
        <button class="btn btn-primary" style="width: 100%; margin-top: 6px; font-size: 11px; padding: 4px;"
            @click="saveQuickMemo" :disabled="!quickMemoDraft.trim() || isSavingMemo">
            <span v-if="isSavingMemo" class="spin">⟳</span>
            <span v-else>메모 남기기 (↵)</span>
        </button>
    </div>

    <!-- 새 폴더/설정집 생성 모달 -->
    <div class="modal-backdrop" v-if="showNewSettingModal" @click.self="showNewSettingModal = false">
        <div class="modal">
            <div class="modal-header">
                <span class="modal-title">새 설정 작성</span>
                <button class="btn-icon" @click="showNewSettingModal = false">✕</button>
            </div>

            <div style="display:flex; flex-direction:column; gap: 12px; margin-bottom: 16px;">
                <!-- 종류 선택 (폴더 vs 설정) -->
                <div style="display:flex; gap: 16px;">
                    <label class="radio-label">
                        <input type="radio" v-model="newSettingType" value="file" />
                        <span>설정집(📝)</span>
                    </label>
                    <label class="radio-label">
                        <input type="radio" v-model="newSettingType" value="folder" />
                        <span>새 폴더(📁)</span>
                    </label>
                </div>

                <!-- 위치 선택 (설정집을 만들 때만) -->
                <div v-if="newSettingType === 'file'">
                    <select v-model="selectedSettingFolderId" class="input" style="padding: 6px;">
                        <option :value="null">-- 최상위 --</option>
                        <option v-for="folder in visibleSettingFolders" :key="folder.id" :value="folder.id">
                            {{ folder.name }}
                        </option>
                    </select>
                </div>

                <!-- 이름 입력 -->
                <input v-model="newSettingName" class="input"
                    :placeholder="newSettingType === 'folder' ? '폴더명 (예: 세계관)' : '설정명 (예: 주인공)'"
                    @keyup.enter="createSettingFile" />
            </div>

            <div class="modal-footer">
                <button class="btn btn-ghost" @click="showNewSettingModal = false" :disabled="isCreating">취소</button>
                <button class="btn btn-primary" @click="createSettingFile"
                    :disabled="!newSettingName.trim() || isCreating">
                    <span v-if="isCreating" class="spin">⟳</span>
                    <span v-else>만들기</span>
                </button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useDriveStore } from '../../stores/drive'
import { usePaneStore } from '../../stores/pane'
import { useAlertStore } from '../../stores/alertStore'

const emit = defineEmits(['delete-file', 'sync-action'])

const props = defineProps({
    isDeletingId: { default: null },
    activeFile: { default: null },
})

const auth = useAuthStore()
const drive = useDriveStore()
const pane = usePaneStore()
const alertStore = useAlertStore()

const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles)

const openFolders = ref({})
const quickMemoDraft = ref('')
const isSavingMemo = ref(false)

const showNewSettingModal = ref(false)
const newSettingType = ref('file')
const selectedSettingFolderId = ref(null)
const newSettingName = ref('')
const isCreating = ref(false)

const visibleSettingFolders = computed(() =>
    drive.files.filter(f => f.isFolder && f.isSetting && f.name !== '_Settings')
)

function getSettingFilesByFolder(folderId) {
    return drive.files.filter(f => !f.isFolder && f.isSetting && f.chapterId === folderId)
}

const uncategorizedSettingsFiles = computed(() =>
    drive.files.filter(f => !f.isFolder && f.isSetting && !f.chapterId)
)

function toggleFolder(folderId) {
    openFolders.value[folderId] = !openFolders.value[folderId]
}

function displayName(name) { return name.replace(/\.md$/, '') }

async function handleFileClick(file) {
    if (isLocked.value) return
    await pane.openInActive(file)
    if (pane.isMobile) pane.isSidebarOpen = false
}

async function saveQuickMemo() {
    const content = quickMemoDraft.value.trim()
    if (!content || isSavingMemo.value) return
    isSavingMemo.value = true
    try {
        const now = new Date()
        const timestamp = now.toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19)
        const memoFileName = `.memo_${timestamp}.json`
        const file = await drive.createFile(memoFileName, { isSetting: true })
        const localStore = (await import('../../stores/local')).useLocalStore()
        file.content = content
        await localStore.saveFileLocal(file)
        quickMemoDraft.value = ''
        alertStore.showAlert('퀵 메모가 저장되었습니다.', '성공')
    } catch (error) {
        console.error('메모 저장 실패:', error)
        alertStore.showAlert('메모 저장에 실패했습니다.', '오류')
    } finally {
        isSavingMemo.value = false
    }
}

async function createSettingFile() {
    if (!newSettingName.value.trim() || isCreating.value) return
    isCreating.value = true
    try {
        const isFolder = newSettingType.value === 'folder'
        const file = await drive.createFile(newSettingName.value.trim(), {
            isSetting: true,
            isFolder: isFolder,
            chapterId: isFolder ? null : selectedSettingFolderId.value
        })
        newSettingName.value = ''
        showNewSettingModal.value = false
        if (!isFolder) {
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

.sidebar-files {
    font-size: calc(14px * var(--font-size-ratio) / 100);
    font-family: var(--font-family-prose);
    flex: 1;
    overflow-y: auto;
    padding: 4px 0;
}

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
    transition: background var(--transition);
    white-space: nowrap;
    overflow: hidden;
}

.folder-header:hover {
    background: var(--bg-hover);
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

.folder-actions {
    margin-left: auto;
    display: flex;
    gap: 2px;
}

.folder-content {
    background: var(--bg-base);
}

.file-item {
    display: flex;
    align-items: center;
    gap: 0.3em;
    padding: 0.3em 1em;
    cursor: pointer;
    transition: background var(--transition);
}

.file-item:hover {
    background: var(--bg-hover);
}

.file-item.active {
    background: var(--accent-glow);
    border-right: 2px solid var(--accent);
}

.file-icon {
    font-size: 13px;
    flex-shrink: 0;
}

.file-name {
    flex: 1;
    font-size: 1em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.file-delete {
    opacity: 0;
    font-size: 11px;
    color: var(--danger);
    transition: opacity var(--transition);
}

.file-item:hover .file-delete {
    opacity: 0.7;
}

.file-delete:hover {
    opacity: 1 !important;
}

.folder-header:hover .file-delete {
    opacity: 0.7;
}

.sync-badge {
    font-size: 12px;
    padding: 2px;
    border-radius: 4px;
    cursor: pointer;
    flex-shrink: 0;
}

.status-conflict {
    color: #f44336;
}

.quick-memo-panel {
    border-top: 1px solid var(--border-soft);
    padding: 10px 12px;
    flex-shrink: 0;
    background: var(--bg-base);
}

.quick-memo-header {
    font-size: 11px;
    color: var(--text-muted);
    margin-bottom: 6px;
    font-weight: 600;
}

.quick-memo-input {
    width: 100%;
    height: 60px;
    resize: none;
    background: var(--bg-surface);
    border: 1px solid var(--border-soft);
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    font-size: 12px;
    padding: 6px 8px;
    font-family: var(--font-family-prose);
    box-sizing: border-box;
    outline: none;
}

.quick-memo-input:focus {
    border-color: var(--accent);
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
