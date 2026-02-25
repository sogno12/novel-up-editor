<template>
    <div class="dashboard-overlay">
        <div class="dashboard-container">
            <div class="dashboard-header-main">
                <button class="btn-icon close-btn" @click="$emit('close')">✕</button>
            </div>

            <div class="filter-header">
                <div class="title-group">
                    <h2 class="title">✨ 성취 요약</h2>
                    <span class="date-range-badge" v-if="dateRangeText">{{ dateRangeText }}</span>
                </div>

                <div class="filter-controls">
                    <select v-model="selectedPeriod" class="custom-select">
                        <option value="daily">오늘</option>
                        <option value="weekly">이번 주</option>
                        <option value="monthly">이번 달</option>
                        <option value="all">전체 기간</option>
                    </select>

                    <select v-model="selectedNovel" class="custom-select">
                        <option value="all">전체 소설</option>
                        <option v-for="novel in novels" :key="novel.id" :value="novel.id">
                            {{ novel.name }}
                        </option>
                    </select>
                </div>
            </div>

            <div class="summary-cards">
                <div class="card">
                    <div class="card-icon">⏱️</div>
                    <div class="card-content">
                        <p class="card-label">집중 시간</p>
                        <h3 class="card-value">{{ displayStats.workMinutes }} <span class="unit">분</span></h3>
                    </div>
                </div>

                <div class="card">
                    <div class="card-icon">📝</div>
                    <div class="card-content">
                        <p class="card-label">작성 글자 수</p>
                        <h3 class="card-value">{{ displayStats.addedChars > 0 ? '+' : '' }}{{
                            displayStats.addedChars.toLocaleString() }} <span class="unit">자</span></h3>
                    </div>
                </div>

                <div class="card">
                    <div class="card-icon">📚</div>
                    <div class="card-content">
                        <p class="card-label">누적 집필량</p>
                        <h3 class="card-value">{{ displayStats.totalChars.toLocaleString() }} <span
                                class="unit">자</span></h3>
                    </div>
                </div>

                <div class="card">
                    <div class="card-icon">⚖️</div>
                    <div class="card-content">
                        <p class="card-label">작업 밸런스</p>
                        <div class="balance-bar-container">
                            <div class="balance-bar draft" :style="{ width: displayStats.draftRatio + '%' }"></div>
                            <div class="balance-bar revision" :style="{ width: (100 - displayStats.draftRatio) + '%' }">
                            </div>
                        </div>
                        <p class="balance-text">초고 {{ displayStats.draftRatio }}% / 퇴고 {{ 100 - displayStats.draftRatio
                            }}%</p>
                    </div>
                </div>
            </div>

            <div class="dashboard-content-split">
                <!-- 좌측/상단: 잔디밭 히트맵 -->
                <div class="left-pane">
                    <div class="heatmap-wrapper">
                        <h3 class="section-title">최근 1년 작업 기록 (분)</h3>
                        <div class="heatmap-container">
                            <calendar-heatmap :values="heatmapData" :end-date="endDate"
                                :range-color="['#1e1b2e', '#d4af3733', '#d4af3766', '#d4af3799', '#d4af37cc', '#d4af37']"
                                tooltip-unit="분" color-box-size="12" :max="120" />
                        </div>
                    </div>
                </div>

                <!-- 우측/하단: 일일 상세 작업 이력 (아코디언) -->
                <div class="right-pane">
                    <div class="log-list-wrapper">
                        <h3 class="section-title">일일 상세 작업 이력</h3>
                        <div class="log-list-container">
                            <div v-if="groupedLogs.length === 0" class="empty-logs">
                                해당 조건의 작업 로그가 없습니다.
                            </div>

                            <div v-for="group in groupedLogs" :key="group.date" class="daily-group">
                                <!-- 날짜별 요약 헤더 (클릭 시 토글) -->
                                <div class="daily-header" @click="toggleDate(group.date)">
                                    <div class="daily-header-left">
                                        <span class="day-title">{{ group.date }}</span>
                                        <div class="novel-tags">
                                            <span class="novel-badge" v-for="novel in group.novelNames" :key="novel">
                                                {{ novel }}
                                            </span>
                                        </div>
                                    </div>
                                    <div class="daily-header-right">
                                        <span class="summary-time">⏱️ {{ group.totalMinutes }}분</span>
                                        <span class="summary-chars"
                                            :class="group.totalAddedChars > 0 ? 'text-plus' : (group.totalAddedChars < 0 ? 'text-minus' : 'text-zero')">
                                            {{ group.totalAddedChars > 0 ? '+' : '' }}{{
                                                group.totalAddedChars.toLocaleString() }}자
                                        </span>
                                        <span class="expand-icon">{{ expandedDates.includes(group.date) ? '▲' : '▼'
                                            }}</span>
                                    </div>
                                </div>

                                <!-- 날짜별 상세 내역 표 -->
                                <div class="daily-details" v-show="expandedDates.includes(group.date)">
                                    <table class="log-table">
                                        <colgroup>
                                            <col width="80" />
                                            <col width="140" />
                                            <col />
                                            <col width="90" />
                                            <col width="140" />
                                            <col width="100" />
                                        </colgroup>
                                        <thead>
                                            <tr>
                                                <th>시간</th>
                                                <th>소설명</th>
                                                <th>파일명</th>
                                                <th>구분</th>
                                                <th>변화량 (공백포함)</th>
                                                <th>작업 시간(분)</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="log in group.logs" :key="log.logId">
                                                <td class="cell-time">{{ formatTimeOnly(log.savedAt) }}</td>
                                                <td class="cell-novel">
                                                    <span class="novel-badge">
                                                        {{ log.novelName || `소설 없음` }}
                                                    </span>
                                                </td>
                                                <td class="cell-filename">{{ log.fileName }}</td>
                                                <td class="cell-type">
                                                    <span class="badge" :class="[log.writingType, 'clickable-badge']"
                                                        @click="toggleWritingType(log)" title="클릭하여 초고/퇴고 변경">
                                                        {{ log.writingType === 'draft' ? '✏️ 초고' : '✂️ 퇴고' }}
                                                    </span>
                                                </td>
                                                <td class="cell-chars" :class="getCharDiffClass(log)">
                                                    {{ getCharDiffText(log) }}자
                                                </td>
                                                <td class="cell-minutes">
                                                    <div v-if="editingLogId !== log.logId" class="minutes-display"
                                                        @click="startEditMinutes(log)" title="수정하려면 클릭">
                                                        ⏱️ {{ log.workMinutes }}분
                                                    </div>
                                                    <div v-else class="minutes-edit">
                                                        <input type="number" min="0" v-model="editMinutesValue"
                                                            class="minutes-input" ref="minutesInputRef"
                                                            @blur="commitEditMinutes(log.logId)"
                                                            @keyup.enter="commitEditMinutes(log.logId)"
                                                            @keyup.esc="cancelEditMinutes" />
                                                        <span>분</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useLogStore } from '../stores/logStore'
import { CalendarHeatmap } from 'vue3-calendar-heatmap'
import 'vue3-calendar-heatmap/dist/style.css'

const emit = defineEmits(['close'])
const logStore = useLogStore()

// 동적인 소설 목록 추출
const novels = computed(() => {
    const map = new Map()
    logStore.allLogs.forEach(log => {
        if (log.novelId && log.novelId !== 'unknown') {
            map.set(log.novelId, log.novelName)
        }
    })
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
})

const selectedPeriod = ref('monthly')
const selectedNovel = ref('all')

const filteredLogs = computed(() => {
    let logs = [...logStore.allLogs]

    if (selectedNovel.value !== 'all') {
        logs = logs.filter(log => log.novelId === selectedNovel.value)
    }

    const now = new Date()
    if (selectedPeriod.value !== 'all') {
        logs = logs.filter(log => {
            const logDate = new Date(log.savedAt)
            if (selectedPeriod.value === 'daily') {
                return logDate.toDateString() === now.toDateString()
            } else if (selectedPeriod.value === 'weekly') {
                const diff = now - logDate
                return diff <= 7 * 24 * 60 * 60 * 1000
            } else if (selectedPeriod.value === 'monthly') {
                return logDate.getMonth() === now.getMonth() && logDate.getFullYear() === now.getFullYear()
            }
            return true
        })
    }

    return logs.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))
})

// ─── 아코디언 UI용 일별 그룹화 로직 ───
const expandedDates = ref([])

function toggleDate(dateStr) {
    const idx = expandedDates.value.indexOf(dateStr)
    if (idx > -1) {
        expandedDates.value.splice(idx, 1)
    } else {
        expandedDates.value.push(dateStr)
    }
}

const groupedLogs = computed(() => {
    const groups = new Map()
    filteredLogs.value.forEach(log => {
        const d = new Date(log.savedAt)
        const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${['일', '월', '화', '수', '목', '금', '토'][d.getDay()]})`

        if (!groups.has(dateStr)) {
            groups.set(dateStr, {
                date: dateStr,
                rawDate: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
                logs: [],
                totalMinutes: 0,
                totalAddedChars: 0,
                novelNames: new Set()
            })
        }

        const group = groups.get(dateStr)
        group.logs.push(log)
        group.totalMinutes += (log.workMinutes || 0)

        const diff = (log.charsAfter?.withSpaces || 0) - (log.charsBefore?.withSpaces || 0)
        group.totalAddedChars += diff

        if (log.novelName && log.novelName !== 'unknown') {
            group.novelNames.add(log.novelName)
        }
    })

    return Array.from(groups.values()).map(g => ({
        ...g,
        novelNames: Array.from(g.novelNames)
    })).sort((a, b) => b.rawDate - a.rawDate)
})

const dateRangeText = computed(() => {
    if (logStore.allLogs.length === 0) return ''

    const now = new Date()
    const formatDateStr = (d) => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`

    if (selectedPeriod.value === 'daily') {
        return formatDateStr(now)
    } else if (selectedPeriod.value === 'weekly') {
        const past = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        return `${formatDateStr(past)} ~ ${formatDateStr(now)}`
    } else if (selectedPeriod.value === 'monthly') {
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
        return `${formatDateStr(firstDay)} ~ ${formatDateStr(now)}`
    } else {
        // 전체 기간 (가장 오래된 로그부터 현재까지)
        const sortedLogs = [...logStore.allLogs].sort((a, b) => new Date(a.savedAt) - new Date(b.savedAt))
        const firstLogDate = new Date(sortedLogs[0].savedAt)
        return `${formatDateStr(firstLogDate)} ~ ${formatDateStr(now)}`
    }
})

const displayStats = computed(() => {
    const logs = filteredLogs.value
    const workMinutes = logs.reduce((acc, log) => acc + (log.workMinutes || 0), 0)

    let addedChars = 0
    let revisionCount = 0
    let draftCount = 0

    logs.forEach(log => {
        const diff = (log.charsAfter?.withSpaces || 0) - (log.charsBefore?.withSpaces || 0)
        if (log.writingType === 'draft') {
            addedChars += diff
            draftCount++
        } else {
            revisionCount++
        }
    })

    const totalLogs = draftCount + revisionCount
    const draftRatio = totalLogs > 0 ? Math.round((draftCount / totalLogs) * 100) : 50

    const totalChars = logStore.allLogs.reduce((acc, log) => {
        if (log.writingType === 'draft') {
            const diff = (log.charsAfter?.withSpaces || 0) - (log.charsBefore?.withSpaces || 0)
            return acc + (diff > 0 ? diff : 0)
        }
        return acc
    }, 0)

    return {
        workMinutes,
        addedChars,
        totalChars,
        draftRatio
    }
})

// ─── 편집 상태 관리 (기존) ───
const editingLogId = ref(null)
const editMinutesValue = ref(0)
const minutesInputRef = ref(null)

function startEditMinutes(log) {
    editingLogId.value = log.logId
    editMinutesValue.value = log.workMinutes || 0
    nextTick(() => {
        if (minutesInputRef.value) {
            const input = Array.isArray(minutesInputRef.value) ? minutesInputRef.value[0] : minutesInputRef.value
            input?.focus()
            input?.select()
        }
    })
}

async function commitEditMinutes(logId) {
    if (editingLogId.value !== logId) return
    const newVal = parseInt(editMinutesValue.value) || 0

    const targetLog = logStore.allLogs.find(l => l.logId === logId)
    if (targetLog && targetLog.workMinutes !== newVal) {
        await logStore.updateLogWorkMinutes(logId, Math.max(0, newVal))
    }
    editingLogId.value = null
}

function cancelEditMinutes() {
    editingLogId.value = null
}

// ─── 초고/퇴고 타입 변경 ───
async function toggleWritingType(log) {
    const newType = log.writingType === 'draft' ? 'revision' : 'draft'
    await logStore.updateLogWritingType(log.logId, newType)
}

function formatDate(dateStr) {
    const d = new Date(dateStr)
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function formatTimeOnly(dateStr) {
    const d = new Date(dateStr)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function getCharDiffText(log) {
    const diff = (log.charsAfter?.withSpaces || 0) - (log.charsBefore?.withSpaces || 0)
    return diff > 0 ? `+${diff}` : String(diff)
}

function getCharDiffClass(log) {
    const diff = (log.charsAfter?.withSpaces || 0) - (log.charsBefore?.withSpaces || 0)
    if (diff > 0) return 'text-plus'
    if (diff < 0) return 'text-minus'
    return 'text-zero'
}

// ─── 잔디밭(히트맵)용 데이터 가공 로직 ───
const heatmapData = computed(() => {
    const dataMap = new Map()

    // 전체 로그를 날짜별로 그룹화하여 '집중 시간(분)'을 더합니다.
    logStore.allLogs.forEach(log => {
        // 날짜만 추출 (예: "2026-02-25")
        const dateStr = new Date(log.savedAt).toISOString().split('T')[0]
        const current = dataMap.get(dateStr) || 0
        dataMap.set(dateStr, current + (log.workMinutes || 0))
    })

    // 라이브러리가 원하는 배열 형태로 변환: [{ date: '2026-02-25', count: 45 }, ...]
    return Array.from(dataMap.entries()).map(([date, count]) => ({ date, count }))
})

// 오늘 기준으로 딱 1년 전 날짜 구하기 (달력 시작점)
const endDate = new Date()
</script>

<style scoped>
.dashboard-overlay {
    position: fixed;
    inset: 0;
    background: #151322;
    z-index: 1000;
    display: flex;
    overflow-y: auto;
}

.dashboard-container {
    width: 100%;
    max-width: none;
    min-height: 100vh;
    height: auto;
    padding: 3rem 5%;
    background-color: transparent;
    border-radius: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    position: relative;
    color: #e2d9f3;
}

.dashboard-header-main {
    position: absolute;
    top: 1.5rem;
    right: 1.5rem;
    z-index: 10;
}

.close-btn {
    font-size: 1.2rem;
    color: #a89bc2;
    cursor: pointer;
    background: transparent;
    border: none;
}

.close-btn:hover {
    color: #fff;
}

.filter-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 2rem;
    flex-shrink: 0;
}

.title-group {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.title {
    font-size: 1.5rem;
    font-weight: 700;
    color: #d4af37;
    margin: 0;
}

.date-range-badge {
    background: rgba(168, 155, 194, 0.1);
    color: #a89bc2;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
    border: 1px solid rgba(168, 155, 194, 0.2);
}

.filter-controls {
    display: flex;
    gap: 1rem;
}

.custom-select {
    padding: 0.5rem 1rem;
    border-radius: 8px;
    background-color: #2a2540;
    border: 1px solid #4a3f75;
    color: #e2d9f3;
    font-size: 0.95rem;
    outline: none;
    cursor: pointer;
    transition: border-color 0.2s;
}

.custom-select:hover,
.custom-select:focus {
    border-color: #d4af37;
}

.summary-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1.5rem;
    flex-shrink: 0;
}

.card {
    background-color: #231f36;
    border: none;
    /* 선 제거 */
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    /* 은은한 그림자 */
    border-radius: 12px;
    padding: 1.5rem;
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    transition: transform 0.2s, box-shadow 0.2s;
}

.card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
    border-color: rgba(212, 175, 55, 0.3);
}

.card-icon {
    font-size: 2rem;
    background: rgba(212, 175, 55, 0.1);
    padding: 0.5rem;
    border-radius: 8px;
}

.card-content {
    flex: 1;
}

.card-label {
    font-size: 0.9rem;
    color: #a89bc2;
    margin: 0 0 0.5rem 0;
}

.card-value {
    font-size: 1.8rem;
    font-weight: 700;
    color: #fff;
    margin: 0;
}

.unit {
    font-size: 1rem;
    font-weight: 400;
    color: #a89bc2;
}

/* 작업 밸런스 바 UI */
.balance-bar-container {
    height: 8px;
    background-color: #1e1b2e;
    border-radius: 4px;
    display: flex;
    overflow: hidden;
    margin-bottom: 0.5rem;
}

.balance-bar.draft {
    background-color: #d4af37;
    transition: width 0.3s ease;
}

.balance-bar.revision {
    background-color: #6c5ce7;
    transition: width 0.3s ease;
}

.balance-text {
    font-size: 0.8rem;
    color: #a89bc2;
    margin: 0;
    text-align: right;
}

/* ─── 기존 로그 테이블 스타일 통합 ─── */
.section-title {
    margin-top: 2.5rem;
    margin-bottom: 1rem;
    font-size: 1.1rem;
    font-weight: 600;
    color: #e2d9f3;
    flex-shrink: 0;
}

.log-list-wrapper {
    display: flex;
    flex-direction: column;
}

.heatmap-wrapper {
    margin-top: 0;
}

.dashboard-content-split {
    display: grid;
    grid-template-columns: 1fr;
    gap: 2rem;
    align-items: start;
    margin-top: 2.5rem;
}

@media (min-width: 1024px) {
    .dashboard-content-split {
        grid-template-columns: 4fr 6fr;
        /* 비율 최적화: 잔디밭 4, 로그 리스트 6 */
    }
}

/* ─── 아코디언 그룹 로직 ─── */
.daily-group {
    border-bottom: 1px solid #3d355c;
    background-color: #2a2540;
}

.daily-group:last-child {
    border-bottom: none;
}

.daily-header {
    padding: 1rem 1.5rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    cursor: pointer;
    transition: background-color 0.2s;
}

.daily-header:hover {
    background-color: #312b4b;
}

.daily-header-left {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.day-title {
    font-size: 1.1rem;
    font-weight: 600;
    color: #e2d9f3;
}

.novel-tags {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
}

.daily-header-right {
    display: flex;
    align-items: center;
    gap: 1.5rem;
}

.summary-time {
    color: #a89bc2;
    font-weight: 500;
}

.summary-chars {
    font-weight: 600;
    min-width: 80px;
    text-align: right;
}

.expand-icon {
    color: #6c5ce7;
    font-size: 0.8rem;
}

.daily-details {
    background-color: #1e1b2e;
    padding: 0;
    border-top: 1px solid #3d355c;
}

.heatmap-container {
    background-color: #231f36;
    border-radius: 12px;
    padding: 1.5rem;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    overflow-x: auto;
}

/* 히트맵 SVG 텍스트 색상 오버라이드 (다크테마용) */
:deep(.vch__legend text),
:deep(.vch__months__labels__wrapper text.vch__month__label),
:deep(.vch__days__labels__wrapper text.vch__day__label) {
    fill: #a89bc2 !important;
    font-size: 11px;
}

.log-list-container {
    border: 1px solid #3d355c;
    border-radius: 8px;
    margin-top: 0;
    margin-bottom: 3rem;
    overflow: hidden;
}

.log-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
    color: #e2d9f3;
    table-layout: fixed;
}

.log-table th {
    background-color: #1e1b2e;
    text-align: center;
    font-weight: 600;
    color: #a89bc2;
    padding: 8px 8px;
    border-bottom: 1px solid #3d355c;
}

/* 테이블 깔끔하게 */
.log-table td {
    padding: 10px 16px;
    border-bottom: 1px solid rgba(61, 53, 92, 0.4);
}

/* 숫자 데이터들은 우측 정렬 */
.log-table th:nth-child(5),
.log-table td:nth-child(5),
.log-table th:nth-child(6),
.log-table td:nth-child(6) {
    text-align: right;
}

.log-table tbody tr:hover {
    background-color: rgba(108, 92, 231, 0.1);
}

.cell-time {
    color: #a89bc2;
    font-variant-numeric: tabular-nums;
}

.cell-novel {
    color: #e2d9f3;
}

.novel-badge {
    display: inline-block;
    background: #1e1b2e;
    border: 1px solid #3d355c;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 11px;
    color: #d4af37;
    white-space: nowrap;
}

.cell-filename {
    font-weight: 500;
    font-family: 'Noto Serif KR', serif;
}

.badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 11px;
    white-space: nowrap;
}

.badge.draft {
    background: rgba(212, 175, 55, 0.1);
    color: #d4af37;
    border: 1px solid rgba(212, 175, 55, 0.3);
}

.badge.revision {
    background: rgba(108, 92, 231, 0.1);
    color: #bfa3ff;
    border: 1px solid rgba(108, 92, 231, 0.3);
}

.clickable-badge {
    cursor: pointer;
    transition: all 0.2s;
}

.clickable-badge:hover {
    transform: scale(1.05);
    filter: brightness(1.2);
}

.text-plus {
    color: #2ecc71;
}

.text-minus {
    color: #e74c3c;
}

.text-zero {
    color: #a89bc2;
}

/* 클릭 수정 영역 */
.minutes-display {
    display: inline-block;
    padding: 4px 8px;
    border-radius: 4px;
    cursor: pointer;
    transition: background 0.2s;
}

.minutes-display:hover {
    background: #1e1b2e;
    border: 1px solid #d4af37;
}

.minutes-edit {
    display: flex;
    align-items: center;
    gap: 4px;
}

.minutes-input {
    width: 60px;
    background: #1e1b2e;
    color: #fff;
    border: 1px solid #d4af37;
    border-radius: 4px;
    padding: 4px;
    font-size: 13px;
    text-align: right;
    outline: none;
}

.empty-logs {
    text-align: center;
    padding: 40px !important;
    color: #a89bc2;
}

@media (max-width: 768px) {
    .dashboard-overlay {
        padding: 0;
    }

    .dashboard-container {
        padding: 1rem;
        height: 100vh;
        max-height: 100vh;
        border-radius: 0;
    }

    .filter-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 1rem;
        margin-top: 1rem;
    }

    .summary-cards {
        grid-template-columns: 1fr;
    }
}
</style>
