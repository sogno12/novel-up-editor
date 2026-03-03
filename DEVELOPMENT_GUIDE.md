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
