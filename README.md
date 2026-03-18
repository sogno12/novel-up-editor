# Novel Up (노벨 업) v1.0 - 소설 & 마크다운 에디터

**Novel Up**은 소설가와 글쓰기 애호가를 위한 웹/데스크톱 환경 대응 마크다운 에디터입니다. 어디서든 글을 쓰고 Google Drive와 동기화하여 안전하게 보관할 수 있습니다. PWA(Progressive Web App)를 통해 오프라인 환경에서도 작업이 가능하며, 사용자 맞춤형 설정과 직관적인 에디팅 경험을 제공합니다.

## ✨ 주요 기능

* **마크다운 직접 편집**: Markdown 원문을 textarea에서 직접 편집하고, 📖 버튼으로 렌더링된 읽기 모드로 전환할 수 있습니다. 편집 과정에서 불필요한 이스케이프 문자가 생기지 않아 깔끔한 원고 관리가 가능합니다.
* **원고 복사**: 📋 버튼으로 Markdown 원문 전체를 클립보드에 한 번에 복사할 수 있어 외부 플랫폼(조아라, 문피아 등) 업로드가 편리합니다.
* **Google Drive 동기화**: 작성한 문서는 우선 로컬 스토리지에 안전하게 자동 저장되며, 사용자가 원할 때 명시적으로 Google Drive에 일괄 동기화(Push/Pull)를 수행하여 데이터 충돌 없이 안전하게 클라우드에 보관합니다.
* **크로스 플랫폼 최적화**: 
  * 웹 브라우저 접속 및 PWA(Installable Web App) 완벽 지원
  * Tauri를 활용한 데스크톱 전용 애플리케이션 지원 (*준비 및 빌드 환경 포함*)
* **완벽한 오프라인 퍼스트 & 수동 동기화 큐**: 오프라인 상태에서도 로컬 스토리지(IndexedDB)에 모든 작업 내용을 즉각 안전하게 자동 저장합니다. 변경된 내역들은 동기화 큐(`syncQueue`)에 차곡차곡 기록되며, 오작동 및 데이터 유실을 막기 위해 사용자가 직접 승인할 때만 클라우드 장부에 일괄 반영(수동 Sync)됩니다.
* **사용자 맞춤 설정 & UI/UX**: 폰트, 크기, 줄 간격, 여백, 다크 모드 등을 지원하며 모든 작업 과정에서 매끄러운 통합 모달 창(`GlobalDialog`)을 제공해 끊김 없는 몰입감을 선사합니다.
* **다중 프로필 및 보안**: 한 기기에서 여러 구글 계정을 독립적으로 분리 관리하고, PIN 번호 잠금 및 자리비움 자동 잠금을 지원해 원고를 안전하게 보호합니다.
* **글쓰기 통계 (잔디 심기)**: 캘린더 히트맵 디자인을 통해 매일매일의 글쓰기 활동 기록을 트래킹하고 작업 습관을 확인할 수 있습니다.

## 🛠️ 기술 스택

* **Frontend**: Vue 3 (Composition API), Vite, Pinia (상태 관리), Vue Router
* **Desktop Wrapper**: Tauri
* **Editor/Markdown**: textarea + marked.js (퍼포먼스 최적화 원문 기반 에디터)
* **Storage/PWA**: localforage (IndexedDB 분산 캐싱), vite-plugin-pwa
* **Security & Auth**: Google Drive API, crypto-js 등
* **Data Viz**: vue3-calendar-heatmap

## 🚀 시작하기

### 웹 로컬 개발 환경 실행

```bash
# 1. 패키지 의존성 설치
npm install

# 2. 로컬 개발 서버 실행
npm run dev
```

### 데스크톱 App (Tauri) 환경

데스크톱 환경에서의 실행 및 빌드를 위해선 [Tauri 사전 요구사항](https://v2.tauri.app/start/prerequisites/)을 시스템에 먼저 설치해야 합니다. (Rust, 관련 빌드 툴 등 단계 확인 필요)

```bash
# Tauri 개발 모드로 실행
npm run tauri dev

# 데스크톱 앱 빌드
npm run tauri build
```

## ⚙️ 설정 관련 주요 안내
* **Google 연동**: `LoginScreen.vue` 및 `auth.js` 등에서 인증이 이루어집니다. 원활한 동기화를 위해 올바른 환경 변수 세팅이 필요할 수 있습니다.
* 설정 파일들은 환경에 따라 `.env` / `.env.local` 에 나뉘어져 있으며 필요한 경우 수정해 적용할 수 있습니다.

## 📚 개발자 가이드 (v1.0 이후 기능 추가 시)
Novel Up 프로젝트에 기여하거나 코드를 파악하고자 하는 경우 다음 문서들을 우선적으로 참고해 주세요.

* [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md): UI 모달(alert/confirm/loading) 사용 규칙, 아키텍처 준수 사항 및 주요 컨벤션 가이드입니다. **(개발 전 필수 확인)**
* [ARCHITECTURE_SUMMARY.md](./ARCHITECTURE_SUMMARY.md): 현재 디렉터리 내 Vue/JS 파일들의 클래스 및 함수 구성을 자동 분석한 참조 문서입니다. 프로젝트 구조를 대략적으로 파악할 때 유용합니다. (`node generate_summary.js` 로 자동 업데이트 가능)
