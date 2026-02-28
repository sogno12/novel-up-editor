<template>
    <div class="search-panel">
        <div class="search-header">
            <span class="chapter-label">로컬 초고속 검색</span>
        </div>
        <div class="search-input-wrapper">
            <input v-model="searchQuery" class="input search-input" placeholder="소설 내용, 설정, 메모 검색..."
                @keyup.enter="performSearch" />
            <button class="btn-icon search-btn" @click="performSearch" :disabled="isSearching">
                <span v-if="isSearching" class="spin">⟳</span>
                <span v-else>🔍</span>
            </button>
        </div>

        <!-- 검색 결과 목록 -->
        <div class="search-results">
            <div v-if="isSearching" class="search-message">검색 중...</div>
            <div v-else-if="hasSearched && searchResults.length === 0" class="search-message">검색 결과가 없습니다.</div>

            <template v-else>
                <div v-for="result in searchResults" :key="result.id" class="search-item" @click="openFile(result)">
                    <div class="search-item-header">
                        <span class="search-item-icon">{{ result.isSetting ? '📘' : '📄' }}</span>
                        <span class="search-item-name">{{ displayName(result.name) }}</span>
                    </div>
                    <!-- 매칭된 텍스트 스니펫 하이라이트 표시 -->
                    <div class="search-item-snippet" v-html="highlight(result.snippet, searchQuery)"></div>
                </div>
            </template>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { useLocalStore } from '../stores/local'
import { usePaneStore } from '../stores/pane'
import { useDriveStore } from '../stores/drive'

const localStore = useLocalStore()
const paneStore = usePaneStore()
const driveStore = useDriveStore()

const searchQuery = ref('')
const searchResults = ref([])
const isSearching = ref(false)
const hasSearched = ref(false)

function displayName(name) {
    return name.replace(/\.md$/, '').replace(/\.json$/, '')
}

// 간단 텍스트 하이라이터
function highlight(text, query) {
    if (!query || !text) return text
    // XSS 방지를 위한 기본 이스케이프 (보수적 접근)
    let safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    return safeText.replace(regex, '<mark>$1</mark>')
}

async function performSearch() {
    const query = searchQuery.value.trim().toLowerCase()
    if (!query) {
        searchResults.value = []
        hasSearched.value = false
        return
    }

    isSearching.value = true
    hasSearched.value = true
    searchResults.value = []

    try {
        // 로컬 DB에서 조건에 맞는 파일 모두 가져오기 (현재 소설 필터링 필요)
        // 실제로는 엄청 거대할 수 있으므로, 최적화를 위해 Worker나 스트리밍 로직을 쓰면 좋지만,
        // 일단 getAllFilesLocal()을 통해 메모리로 가져온 후 텍스트 필터링 수행.
        const allFiles = await localStore.getAllFilesLocal()

        const currentNovelId = driveStore.currentNovel?.id
        if (!currentNovelId) return

        const results = []

        for (const file of allFiles) {
            // 현재 선택된 소설의 하위 파일인지 확인 (parents 배열에 novelId 혹은 1-depth 폴더의 id가 있는지 확인해야 함)
            // 가장 쉬운 방법: driveStore.files에 이 id가 등록되어 있는지 체크.
            const driveFileNode = driveStore.files.find(f => f.id === file.id)
            if (!driveFileNode) continue // 다른 소설의 파일이거나 구형 데이터

            const content = file.content || ''
            const contentLower = content.toLowerCase()
            const nameLower = file.name.toLowerCase()

            const index = contentLower.indexOf(query)
            const nameMatch = nameLower.includes(query)

            if (index !== -1 || nameMatch) {
                // 스니펫 생성
                let snippet = ''
                if (index !== -1) {
                    const MathMax = Math.max
                    const MathMin = Math.min
                    const start = MathMax(0, index - 30)
                    const end = MathMin(content.length, index + query.length + 30)
                    snippet = (start > 0 ? '...' : '') + content.substring(start, end) + (end < content.length ? '...' : '')
                } else {
                    // 내용엔 없고 이름에만 있는 경우
                    snippet = content.substring(0, 60) + (content.length > 60 ? '...' : '')
                }

                results.push({
                    id: file.id,
                    name: file.name,
                    isSetting: driveFileNode.isSetting, // 드라이브 노드의 메타데이터 활용
                    snippet
                })
            }
        }

        searchResults.value = results
    } catch (error) {
        console.error('검색 중 오류 발생:', error)
    } finally {
        isSearching.value = false
    }
}

async function openFile(resultItem) {
    // 실제 열 객체는 driveStore.files에 있는 놈을 넘겨야 함
    const targetDriveFile = driveStore.files.find(f => f.id === resultItem.id)
    if (targetDriveFile) {
        await paneStore.openInActive(targetDriveFile)
        if (paneStore.isMobile) {
            paneStore.isSidebarOpen = false
        }
    }
}
</script>

<style scoped>
.search-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
}

.search-header {
    padding: 12px 14px;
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

.search-input-wrapper {
    display: flex;
    padding: 12px;
    gap: 6px;
    border-bottom: 1px solid var(--border-soft);
    flex-shrink: 0;
}

.search-input {
    flex: 1;
    font-size: 13px;
}

.search-btn {
    width: 34px;
    flex-shrink: 0;
}

.search-results {
    flex: 1;
    overflow-y: auto;
    padding: 8px 0;
}

.search-message {
    padding: 20px;
    text-align: center;
    font-size: 13px;
    color: var(--text-muted);
}

.search-item {
    padding: 10px 14px;
    cursor: pointer;
    border-bottom: 1px solid var(--border-soft);
    transition: background var(--transition);
}

.search-item:hover {
    background: var(--bg-hover);
}

.search-item-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
}

.search-item-icon {
    font-size: 14px;
}

.search-item-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
}

.search-item-snippet {
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.5;
    word-break: break-all;
}

/* mark 하이라이팅 CSS */
:deep(mark) {
    background: rgba(255, 204, 0, 0.4);
    color: var(--text-primary);
    border-radius: 2px;
    padding: 0 2px;
}

html[data-theme="dark"] :deep(mark) {
    background: rgba(255, 171, 0, 0.4);
}
</style>
