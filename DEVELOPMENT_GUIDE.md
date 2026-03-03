# NovelUp 개발 가이드라인 (DEVELOPMENT_GUIDE.md)

새로운 기능을 개발하거나 기존 코드를 수정할 때 **반드시 이 문서를 먼저 읽고** 아래의 원칙을 준수하여 작업해야 합니다. 

---

## 1. 전역 UI 상태 관리 (alert, confirm, loading)
네이티브 `alert()`, `confirm()` 창은 브라우저에 따라 UI가 다르고 스레드를 블로킹하므로 **절대 사용하지 않습니다.** 또한, 레거시 모달 컴포넌트나 Store(`alertStore`, `confirmStore`, `AlertModal`, `ConfirmModal`)는 모두 폐기되었으므로 사용해서는 안 됩니다.

대신 통합된 **`uiStore`**와 **`GlobalDialog.vue`**를 사용하여 일관된 사용자 경험을 제공합니다.

### ✅ 올바른 사용법 (`uiStore`)
```javascript
import { useUiStore } from '@/stores/uiStore'

// 1. 단순 알림 (Alert)
const ui = useUiStore()
ui.showAlert('저장되었습니다.', '성공') // message, title

// 2. 확인 창 (Confirm) - 비동기(Promise) 방식으로 true/false 반환
const ok = await ui.showConfirm({
  title: '삭제 확인',
  message: '정말로이 파일을 삭제하시겠습니까?',
  confirmLabel: '삭제',
  cancelLabel: '취소',
  danger: true // 버튼 색상을 빨간색으로 변경
})
if (!ok) return

// 3. 전체 화면 로딩 (Loading) - 사용자 상호작용 차단
ui.showLoading('동기화 중입니다...')
try {
  await doSomethingLong()
} finally {
  ui.hideDialog() // 작업이 끝나면 반드시 닫아주기
}
```

### ❌ 잘못된 사용법
```javascript
// 절대 금지 🚫
alert('저장되었습니다.')
if (confirm('삭제하시겠습니까?')) { ... }

// 구버전(폐기됨) 사용 금지 🚫
import { useAlertStore } from '@/stores/alertStore'
import { useConfirmStore } from '@/stores/confirmStore'
```

---

## 2. 파일 동기화 및 드라이브 관리 (`drive.js`, `syncQueue.js`)
* 로컬 DB(IndexedDB)와 클라우드(Google Drive) 양쪽의 상태 정합성이 매우 중요합니다.
* 파일 무결성 및 순서를 위해 큐(Queue) 시스템(`syncQueue.js`)을 적극 활용하며, 동기화 과정 중에는 사용자 조작을 막아야 하는 경우 `ui.showLoading()`을 적극 사용합니다.
* `syncStatus` (로컬 전용, 충돌, 클라우드 버전 최신 등) 플래그를 정확히 검사하여 분기 처리해야 합니다.

---

## 3. 코드 스타일 및 아키텍처
* **Vue 3 Composition API (`<script setup>`)** 패턴을 기본으로 작성합니다.
* 상태/비즈니스 로직은 **Pinia Store**에 분리하고, 뷰(Vue) 컴포넌트는 UI 렌더링에만 집중하도록 합니다.
* 컴포넌트를 분리할 때 너무 잘게 쪼개는 것보다는, 도메인/역할(ex: `Sidebar`, `EditorPane`) 단위로 응집도 있게 유지합니다. 
* 변경사항 발생 시 즉각적으로 로컬 DB(`local.js`)에 자동 저장시키는 것을 원칙으로 합니다. (오프라인 퍼스트)

---
> 💡 **참고:** 이 원칙에 어긋나는 구형 코드를 발견하면, 새 기능 개발 시 리팩토링(uiStore로 교체 등)을 병행하는 것이 권장됩니다.

---

## 4. 프로젝트 아키텍처 요약 (v1 기준)
앱 구조 전반에 대한 상세 현황은 항상 자동 생성되는 `ARCHITECTURE_SUMMARY.md`를 참고하세요. 아래는 주요 디렉터리 및 모듈의 역할입니다.

### 🗂 주요 폴더 및 역할
* **`src/components/`**: 뷰포트 및 UI 조각. 
  * `GlobalDialog.vue` (통합 모달), `EditorPane.vue` (메인 에디터), `LogDashboard.vue` (글쓰기 통계), `Sidebar.vue` (메인 내비게이션)
* **`src/stores/`**: Pinia 전역 상태 관리 및 비즈니스 로직의 핵심 레이어.
  * `auth.js`: 구글 인증 및 프로필/계정 관리 프로세스
  * `drive.js`: 구글 드라이브 API 연동 및 파일/폴더 CRUD 로직
  * `local.js`: 브라우저 내장 IndexedDB(localForage) 읽기/쓰기 (오프라인 캐싱)
  * `syncQueue.js`: 백그라운드 구글 드라이브 순차 업로드/다운로드 큐 및 동시성 제어
  * `uiStore.js`: 전역 로딩/알림창/확인창 UI 렌더링 상태 통제
  * `settings.js` / `pane.js`: 사용자 환경설정 및 패널 UI 분할 관리
* **`src/composables/`**: 재사용 가능한 Vue Composition 로직.
  * `useDragAndDrop.js`: 챕터/파일 변경 UI 드래그 처리 로직
  * `useAutoLock.js`: 타이머 기반 자리비움/PIN 화면 잠금 등
* **`src/utils/`**: 순수 함수형 유틸리티. (`crypto.js`, `encoding.js`, `fileImport.js`)

> 💡 **자동 요약 업데이트:** 새로운 함수나 컴포넌트가 추가되면 프로젝트 루트 경로에서 `node generate_summary.js`를 실행하여 아키텍처 구조 문서를 최신 상태로 유지하세요.
