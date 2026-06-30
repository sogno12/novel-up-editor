<template>
  <v-app :theme="settingsStore.theme" :style="appBgStyle">
    <!-- 1. 260px 너비의 컴팩트 사이드바 (소설 목록 & 트리 & 설정) -->
    <v-navigation-drawer
      v-model="drawer"
      width="260"
      permanent
      elevation="1"
      class="border-e-0"
      :style="sidebarStyle"
    >
      <div class="pa-3 d-flex flex-column fill-height" style="overflow: hidden;">
        <!-- 로고 및 깃허브 일괄 백업 버튼 (톱니바퀴는 하단 프로필로 이주) -->
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="d-flex align-center">
            <v-icon icon="mdi-book-open-page-variant" color="primary" class="me-2" size="20" />
            <span class="text-subtitle-1 font-weight-bold text-primary font-outfit">Novel Up</span>
          </div>
          <v-btn
            icon
            size="small"
            variant="text"
            color="primary"
            :disabled="!githubStore.isAuthenticated || isSyncing"
            :loading="isSyncing"
            @click="openBackupConfirmModal"
            title="클라우드 일괄 백업 (소설 전체)"
            style="z-index: 10 !important;"
          >
            <v-icon size="20">mdi-cloud-upload</v-icon>
          </v-btn>
        </div>

        <!-- 소설 선택 및 생성 (내부 라벨 제거 & 순수 HTML 버튼으로 오차 극복) -->
        <div class="d-flex align-center mb-3" style="height: 36px;">
          <v-select
            v-model="selectedNovel"
            :items="novelsStore.novels"
            item-title="name"
            item-value="id"
            return-object
            density="compact"
            placeholder="소설 선택"
            variant="outlined"
            hide-details
            class="me-1 compact-select"
            style="font-size: 12px !important;"
          />
          <button class="custom-plus-btn" @click="createNovelModal = true" title="새 소설 만들기">
            <v-icon icon="mdi-plus" size="16" />
          </button>
        </div>

        <!-- 원고/설정집 탭 분리 UI (커스텀 디자인 적용으로 늘어남 버그 원천 차단) -->
        <div class="custom-tabs mb-3">
          <button
            class="custom-tab-btn flex-grow-1"
            :class="{ active: activeTab === 'chapters' }"
            @click="activeTab = 'chapters'"
          >
            <v-icon size="small" class="me-1">mdi-file-document-outline</v-icon>원고
          </button>
          <button
            class="custom-tab-btn flex-grow-1"
            :class="{ active: activeTab === 'settings' }"
            @click="activeTab = 'settings'"
          >
            <v-icon size="small" class="me-1">mdi-cog-outline</v-icon>설정집
          </button>
        </div>

        <!-- 최상위 항목 추가 헤더 -->
        <div v-if="selectedNovel" class="d-flex align-center justify-space-between px-2 mb-2">
          <span class="text-caption text-grey font-weight-bold">
            {{ activeTab === 'chapters' ? '원고 목록' : '설정 정보 목록' }}
          </span>
          <v-btn
            size="x-small"
            icon="mdi-plus"
            variant="text"
            color="primary"
            @click="openCreateNodeAtRoot"
            title="최상위에 폴더/파일 추가"
          />
        </div>

        <v-divider class="mb-2" />

        <!-- 소설 트리 구조 -->
        <div class="flex-grow-1 overflow-y-auto">
          <novel-tree
            :mode="activeTab"
            @select-file="onSelectFile"
            @create-node="openCreateNodeModal"
            @rename-node="openRenameNodeModal"
            @delete-node="openDeleteNodeModal"
          />
        </div>
      </div>

      <!-- 2. 최하단 계정 정보 고정 (컨텍스트 메뉴를 통한 설정-로그아웃 연동) -->
      <template v-slot:append>
        <!-- 🛠️ 로컬 DB 상태 모니터 (클릭 시 아코디언 형태로 수정 대기 목록 확장) -->
        <div class="px-3 pb-2 pt-1">
          <div 
            class="rounded-lg pa-2 bg-surface cursor-pointer d-flex flex-column" 
            style="border: 1px dashed rgba(156, 39, 176, 0.3) !important; user-select: none;"
            @click="isUnsyncedListOpen = !isUnsyncedListOpen"
          >
            <div class="d-flex align-center justify-space-between w-100">
              <div class="d-flex align-center">
                <v-icon 
                  :icon="isUnsyncedListOpen ? 'mdi-chevron-down' : 'mdi-database-clock'" 
                  color="primary" 
                  class="me-2" 
                  size="16" 
                />
                <span class="text-caption font-weight-bold text-grey" style="font-size: 10px !important;">대기 중인 수정 원고</span>
              </div>
              <v-chip size="x-small" color="primary" variant="flat" class="font-weight-bold px-2">
                {{ unsyncedCount }}개
              </v-chip>
            </div>

            <!-- 아코디언 확장 영역 -->
            <v-expand-transition>
              <div v-show="isUnsyncedListOpen" class="mt-2 pt-2 border-t border-dashed w-100" style="border-color: rgba(255, 255, 255, 0.08) !important;">
                <div v-if="unsyncedFilesList.length === 0" class="text-caption text-grey text-center py-1" style="font-size: 9px !important;">
                  대기 중인 수정본이 없습니다.
                </div>
                <v-list v-else density="compact" class="pa-0 bg-transparent" nav>
                  <v-list-item
                    v-for="item in unsyncedFilesList"
                    :key="item.id"
                    density="compact"
                    class="px-2 py-0 rounded mb-1 unsynced-file-item"
                    @click.stop="onSelectFile(item.node)"
                  >
                    <template v-slot:prepend>
                      <v-icon icon="mdi-file-document-edit-outline" color="amber" size="12" class="me-1" />
                    </template>
                    <v-list-item-title class="text-truncate text-amber" style="font-size: 10px !important;">
                      {{ item.name }}
                    </v-list-item-title>
                  </v-list-item>
                </v-list>
              </div>
            </v-expand-transition>
          </div>
        </div>

        <div v-if="githubStore.isAuthenticated" class="pa-2 border-t" style="border-color: rgba(255, 255, 255, 0.08) !important;">
          <v-menu location="top right" transition="slide-y-transition">
            <template v-slot:activator="{ props }">
              <div 
                v-bind="props"
                class="d-flex align-center justify-space-between rounded-lg pa-2 bg-surface cursor-pointer user-profile-card"
                style="border: 1px solid rgba(255, 255, 255, 0.08);"
              >
                <div class="d-flex align-center overflow-hidden">
                  <v-icon icon="mdi-github" color="primary" class="me-2" size="18" />
                  <div class="overflow-hidden">
                    <div class="text-caption text-grey" style="font-size: 9px !important; line-height: 1.1;">연동 계정</div>
                    <div class="text-caption font-weight-bold text-truncate" style="font-size: 10px !important; line-height: 1.2;">{{ githubStore.owner }}</div>
                  </div>
                </div>
                <v-icon icon="mdi-dots-vertical" size="14" color="grey" />
              </div>
            </template>
            
            <v-list density="compact" class="py-1 rounded-lg border compact-menu-list">
              <v-list-item @click="settingsModal = true" prepend-icon="mdi-cog-outline">
                <v-list-item-title style="font-size: 11px !important;">에디터 설정</v-list-item-title>
              </v-list-item>
              <v-divider class="my-1" />
              <v-list-item @click="onGithubLogout" prepend-icon="mdi-logout" color="error">
                <v-list-item-title class="text-error" style="font-size: 11px !important;">로그아웃</v-list-item-title>
              </v-list-item>
            </v-list>
          </v-menu>
        </div>
      </template>
    </v-navigation-drawer>

    <!-- 2. 메인 화면 (에디터 패널) -->
    <v-main :style="editorMainStyle" class="fill-height">
      <div v-if="activeFile" class="d-flex flex-column fill-height">
        <!-- 에디터 상단 툴바 (슬림 컴팩트 2줄 정렬 및 순서 조정) -->
        <v-toolbar flat border class="px-3" height="44" :style="toolbarStyle">
          <div class="d-flex flex-column justify-center">
            <span class="custom-git-path-text">{{ activeFileGitPath }}</span>
            <div class="d-flex align-center mt-1">
              <span class="text-subtitle-2 font-weight-bold me-4">{{ activeFile.name.replace('.md', '') }}</span>
              <!-- 저장 상태 표시 (제목 바로 옆에 인라인 배치) -->
              <v-chip
                size="x-small"
                class="custom-status-chip"
                :color="saveStatusColor"
                variant="flat"
                prepend-icon="mdi-cloud-sync"
              >
                {{ saveStatusText }}
              </v-chip>
            </div>
          </div>
          <v-spacer />

          <!-- 버전 기록 확인 버튼 (배경 투명도 적용한 Tonal) -->
          <v-btn
            variant="text"
            size="small"
            class="me-2 custom-tonal-btn btn-info"
            :disabled="!githubStore.isAuthenticated"
            prepend-icon="mdi-history"
            @click="toggleHistoryDrawer"
          >
            버전 기록
          </v-btn>

          <!-- 로컬 저장 버튼 (배경 투명도 적용한 Tonal) -->
          <v-btn
            variant="text"
            size="small"
            class="custom-tonal-btn btn-primary"
            prepend-icon="mdi-content-save"
            @click="saveFileLocal"
          >
            저장
          </v-btn>
        </v-toolbar>

        <!-- 에디터 작성 영역 -->
        <div class="flex-grow-1 pa-6 d-flex justify-center overflow-y-auto">
          <div class="editor-container w-100" :style="{ maxWidth: settingsStore.editorWidth }">
            <textarea
              ref="editorTextarea"
              v-model="editorContent"
              class="w-100 editor-textarea"
              :style="[textareaStyle, { height: 'auto', overflowY: 'hidden', resize: 'none' }]"
              placeholder="여기에 소설 내용을 작성해 주세요..."
              @input="onEditorInput"
              @keydown="handleKeyDown"
              :disabled="isLoadingFile"
            ></textarea>
          </div>
        </div>
      </div>

      <!-- 활성화된 파일이 없을 때의 웰컴 스크린 (v-else 적용으로 중복 노출 차단) -->
      <div v-else class="d-flex flex-column align-center justify-center fill-height text-center pa-6">
        <v-icon icon="mdi-book-open-page-variant" size="60" color="grey-darken-2" class="mb-3" />
        <h2 class="text-subtitle-1 font-weight-bold mb-2 font-outfit" :style="{ color: themeStyles.text }">Novel Up 에 오신 것을 환영합니다</h2>
        <p class="text-caption mb-4 max-width-400" :style="{ color: themeStyles.textSecondary }">
          왼쪽 사이드바에서 소설을 선택하거나 새 소설을 만들어 집필을 시작해 보세요. 깃허브 연동을 통해 모든 원고를 안전하게 백업하고 복구할 수 있습니다.
        </p>
        <v-btn
          v-if="!githubStore.isAuthenticated"
          color="primary"
          size="small"
          prepend-icon="mdi-github"
          @click="githubLoginModal = true"
        >
          GitHub 계정 연동
        </v-btn>
      </div>
    </v-main>

    <!-- 3. 우측 버전 기록 서랍 (Drawer) -->
    <v-navigation-drawer
      v-model="historyDrawer"
      location="right"
      width="360"
      temporary
      elevation="3"
      :style="sidebarStyle"
    >
      <div class="pa-4 d-flex flex-column fill-height">
        <div class="d-flex align-center mb-4">
          <v-icon icon="mdi-history" color="primary" class="me-2" />
          <span class="text-h6 font-weight-bold font-outfit">버전 히스토리</span>
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" size="small" @click="historyDrawer = false" />
        </div>

        <v-divider class="mb-4" />

        <!-- 커밋 히스토리 목록 -->
        <div class="flex-grow-1 overflow-y-auto">
          <v-list v-if="historyList.length > 0" lines="two" class="bg-transparent">
            <v-list-item
              v-for="commit in historyList"
              :key="commit.sha"
              @click="viewVersionDetail(commit)"
              prepend-icon="mdi-git"
              class="rounded-lg mb-2 border"
              :style="{ borderColor: themeStyles.border }"
            >
              <v-list-item-title class="font-weight-bold text-body-2">{{ commit.message }}</v-list-item-title>
              <v-list-item-subtitle class="text-caption text-grey">
                {{ formatDate(commit.date) }} · {{ commit.author }}
              </v-list-item-subtitle>
            </v-list-item>
          </v-list>
          <div v-else class="text-center py-8 text-grey text-body-2">
            기록된 버전이 없습니다. 첫 백업을 완료해 주세요.
          </div>
        </div>
      </div>
    </v-navigation-drawer>

    <!-- ==================== 다이얼로그 모달 모음 ==================== -->

    <!-- GitHub 연동 모달 -->
    <v-dialog v-model="githubLoginModal" max-width="520">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2 d-flex align-center">
          <span>GitHub 계정 연동</span>
          <v-spacer />
          <v-btn
            size="small"
            color="secondary"
            variant="text"
            prepend-icon="mdi-help-circle-outline"
            @click="patGuideModal = true"
          >
            토큰 발급 방법
          </v-btn>
        </v-card-title>
        <v-card-text class="pt-0">
          <p class="text-caption text-grey mb-4">
            안전을 위해 깃허브의 개인 액세스 토큰(PAT)을 입력해야 합니다. 토큰은 서버로 전송되지 않고 오직 본인 기기의 브라우저에만 암호화되어 보존됩니다.
          </p>
          <div class="text-caption text-grey mb-2">GitHub Access Token</div>
          <v-text-field
            v-model="githubTokenInput"
            placeholder="ghp_..."
            variant="outlined"
            :type="showGithubToken ? 'text' : 'password'"
            :append-inner-icon="showGithubToken ? 'mdi-eye' : 'mdi-eye-off'"
            @click:append-inner="showGithubToken = !showGithubToken"
            hide-details
            class="mb-4"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="githubLoginModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="onGithubLogin" :loading="isLoggingIn">연동 완료</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- GitHub 토큰 발급 안내 모달 -->
    <v-dialog v-model="patGuideModal" max-width="560">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2 text-primary">
          GitHub 토큰 발급 가이드
        </v-card-title>
        <v-card-text class="pt-2 text-body-2">
          <p class="mb-4 text-grey-lighten-1">
            서버 없는 안전한 에디터 환경을 위해 GitHub 토큰이 필요합니다. 아래 순서대로 쉽게 발급받으실 수 있습니다.
          </p>
          <ol class="ps-4 mb-4 d-flex flex-column gap-y-2">
            <li class="mb-2">
              아래 버튼을 눌러 **토큰 생성 페이지**로 이동합니다. (GitHub 로그인이 필요합니다.)
              <div class="mt-2">
                <v-btn
                  href="https://github.com/settings/tokens/new?scopes=repo&description=Novel%20Up"
                  target="_blank"
                  color="secondary"
                  size="small"
                  prepend-icon="mdi-open-in-new"
                >
                  GitHub 토큰 발급 페이지 열기
                </v-btn>
              </div>
            </li>
            <li class="mb-2">
              이동한 페이지에서 **Note** 칸에는 `Novel Up`이 자동 기입되며, 아래 권한(Select scopes) 목록 중 **`repo`** 권한이 자동으로 체크되어 있습니다. (그대로 두시면 됩니다.)
            </li>
            <li class="mb-2">
              페이지 맨 아래로 스크롤하여 초록색 **`Generate token`** 버튼을 클릭합니다.
            </li>
            <li class="mb-2">
              생성 완료 후 화면에 나타나는 **`ghp_...`로 시작하는 긴 문자열**을 복사하여 연동 창에 붙여넣습니다.
              <div class="text-caption text-amber mt-1">
                ⚠️ 주의: 이 토큰 값은 창을 닫으면 다시 확인할 수 없으므로, 생성 즉시 복사하여 안전한 곳에 메모해 두시는 것이 좋습니다.
              </div>
            </li>
          </ol>
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn color="primary" variant="elevated" @click="patGuideModal = false">확인했습니다</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 에디터 스타일 설정 모달 (라벨 외부 분리) -->
    <v-dialog v-model="settingsModal" max-width="500">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">에디터 환경 설정</v-card-title>
        <v-card-text class="pt-0">
          <!-- 테마 선택 -->
          <div class="text-caption text-grey mb-2">테마</div>
          <v-select
            v-model="settingsStore.theme"
            :items="[
              { title: '🌙 다크', value: 'dark' },
              { title: '☀️ 라이트', value: 'light' },
              { title: '📜 세피아', value: 'sepia' }
            ]"
            item-title="title"
            item-value="value"
            variant="outlined"
            class="mb-3 compact-select"
            hide-details
          />

          <!-- 폰트 선택 -->
          <div class="text-caption text-grey mb-2">폰트</div>
          <v-select
            v-model="settingsStore.fontFamily"
            :items="[
              { title: '명조 (Noto Serif KR / 나눔명조)', value: 'serif' },
              { title: '고딕 (Inter / Outfit / 본고딕)', value: 'sans-serif' }
            ]"
            item-title="title"
            item-value="value"
            variant="outlined"
            class="mb-3 compact-select"
            hide-details
          />

          <!-- 글자 크기 슬라이더 -->
          <div class="text-caption text-grey mb-1">글자 크기 ({{ settingsStore.fontSize }}%)</div>
          <v-slider
            v-model="settingsStore.fontSize"
            min="80"
            max="150"
            step="5"
            thumb-label
            color="primary"
            class="mb-2"
            hide-details
          />

          <!-- 줄 간격 슬라이더 -->
          <div class="text-caption text-grey mb-1">줄 간격 ({{ settingsStore.lineHeight }}x)</div>
          <v-slider
            v-model="settingsStore.lineHeight"
            min="1.5"
            max="3.0"
            step="0.1"
            thumb-label
            color="primary"
            class="mb-2"
            hide-details
          />

          <!-- 좌우 여백 슬라이더 -->
          <div class="text-caption text-grey mb-1">여백 ({{ settingsStore.padding }}px)</div>
          <v-slider
            v-model="settingsStore.padding"
            min="10"
            max="60"
            step="2"
            thumb-label
            color="primary"
            class="mb-2"
            hide-details
          />

          <!-- 에디터 너비 선택 -->
          <div class="text-caption text-grey mb-2">에디터 최대 너비</div>
          <v-select
            v-model="settingsStore.editorWidth"
            :items="[
              { title: '모바일 (480px)', value: '480px' },
              { title: '태블릿 (720px)', value: '720px' },
              { title: '데스크탑 (960px)', value: '960px' },
              { title: '와이드 (1200px)', value: '1200px' },
              { title: '꽉 차게 (100%)', value: '100%' }
            ]"
            item-title="title"
            item-value="value"
            variant="outlined"
            class="compact-select"
            hide-details
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn color="primary" variant="elevated" @click="settingsModal = false">설정 완료</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 새 소설 생성 모달 -->
    <v-dialog v-model="createNovelModal" max-width="400">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">새 소설 생성</v-card-title>
        <v-card-text class="pt-0">
          <div class="text-caption text-grey mb-2">소설 제목</div>
          <v-text-field
            v-model="newNovelName"
            variant="outlined"
            placeholder="제목을 입력하세요"
            hide-details
            @keyup.enter="onCreateNovel"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="createNovelModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="onCreateNovel">만들기</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 노드(폴더/파일) 생성 모달 -->
    <v-dialog v-model="createNodeModal" max-width="400">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">새 항목 추가</v-card-title>
        <v-card-text class="pt-0">
          <!-- 💡 폴더 생성이 가능할 때만 라디오 선택 노출 (hide-details 적용하여 하단 웅덩이 공백 제거) -->
          <v-radio-group v-if="!isFolderCreationDisabled" v-model="createNodeType" inline class="mb-2" hide-details>
            <v-radio label="파일 (에피소드/설정)" value="file" color="primary" />
            <v-radio label="폴더" value="folder" color="primary" />
          </v-radio-group>

          <!-- 💡 최대 깊이 도달 시: 라디오를 아예 숨기고 일반 사용자용 직관적 경고만 노출 -->
          <div v-else class="text-caption text-amber mb-3 d-flex align-center font-weight-bold">
            <v-icon icon="mdi-alert-circle-outline" size="x-small" class="me-1" />
            이 이상 하위 폴더를 생성할 수 없습니다.
          </div>

          <div class="text-caption text-grey mb-2">{{ createNodeType === 'file' ? '파일명' : '폴더명' }}</div>
          <v-text-field
            v-model="newNodeName"
            variant="outlined"
            placeholder="이름을 입력하세요"
            hide-details
            @keyup.enter="onCreateNode"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="createNodeModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="onCreateNode">추가</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 노드 이름 변경 모달 -->
    <v-dialog v-model="renameNodeModal" max-width="400">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">이름 변경</v-card-title>
        <v-card-text class="pt-0">
          <div class="text-caption text-grey mb-2">새 이름</div>
          <v-text-field
            v-model="renameNodeName"
            variant="outlined"
            hide-details
            @keyup.enter="onRenameNode"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="renameNodeModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="onRenameNode">변경</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 클라우드 백업 확인 모달 (Commit Message 수동 수정 지원) -->
    <v-dialog v-model="backupConfirmModal" max-width="420">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">클라우드 일괄 백업</v-card-title>
        <v-card-text class="pt-0">
          <p class="text-caption text-grey mb-3">
            * 소설 전체 원고의 모든 변경사항을 GitHub 클라우드 저장소에 일괄 백업합니다.
          </p>
          <div class="text-caption text-grey mb-2">백업 메시지 (Commit Message)</div>
          <v-text-field
            v-model="backupCommitMessage"
            variant="outlined"
            placeholder="백업 메시지를 입력하세요"
            hide-details
            class="mb-2"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="backupConfirmModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="executeBackup">백업 실행</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 노드 삭제 확인 모달 -->
    <v-dialog v-model="deleteNodeModal" max-width="400">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold text-error pb-2">항목 삭제 경고</v-card-title>
        <v-card-text class="pt-0 text-body-2">
          정말로 <strong>{{ targetNodeToDelete?.name }}</strong> 항목을 삭제하시겠습니까?<br>
          <span class="text-error font-weight-bold">이 폴더를 삭제하면 하위의 모든 폴더와 원고 파일들이 함께 영구 삭제됩니다.</span>
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="deleteNodeModal = false">취소</v-btn>
          <v-btn color="error" variant="elevated" @click="onDeleteNode">영구 삭제</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 버전 상세 비교 및 복구 모달 -->
    <v-dialog v-model="versionDetailModal" max-width="720">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2 d-flex align-center">
          <span>과거 버전 확인</span>
          <v-spacer />
          <v-chip size="small" color="primary">{{ formatDate(selectedCommit?.date) }}</v-chip>
        </v-card-title>
        <v-card-text class="pt-2">
          <div class="text-subtitle-2 text-grey mb-2">커밋 메세지: "{{ selectedCommit?.message }}"</div>
          <v-card variant="outlined" color="grey-darken-3" class="pa-4 rounded-lg bg-background overflow-y-auto max-h-400 font-myeongjo text-body-1 whitespace-pre-wrap">
            {{ selectedCommitContent }}
          </v-card>
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-btn color="primary" variant="outlined" @click="onRestoreVersion">이 버전으로 원고 복구</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="versionDetailModal = false">닫기</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 파일 전환 시 저장 확인 모달 -->
    <v-dialog v-model="confirmLeaveModal" max-width="420" persistent>
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold text-warning pb-2">변경 사항 저장 확인</v-card-title>
        <v-card-text class="pt-0 text-body-2">
          현재 작성 중인 원고에 저장하지 않은 변경 사항이 있습니다.<br>
          이동하기 전에 저장하시겠습니까?
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-btn color="primary" variant="elevated" @click="confirmLeaveWithSave">저장</v-btn>
          <v-btn color="error" variant="outlined" @click="confirmLeaveWithoutSave">저장 안함</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="confirmLeaveModal = false">취소</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-app>
</template>

<script setup>
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import localforage from 'localforage'
import { useGithubStore } from './stores/github'
import { useNovelsStore } from './stores/novels'
import { useLocalStore } from './stores/local'
import { useSettingsStore } from './stores/settings'
import NovelTree from './components/NovelTree.vue'

// 1. 상태 관리 스토어 및 데이터 소스 설정
const githubStore = useGithubStore()
const novelsStore = useNovelsStore()
const localStore = useLocalStore()
const settingsStore = useSettingsStore()

// 2. UI 레이아웃 및 내비게이션 상태 변수 (로그인 상태에 따라 초기값 설정)
const drawer = ref(githubStore.isAuthenticated)
const historyDrawer = ref(false)
const activeTab = ref('chapters') // 'chapters' 또는 'settings'

// 로그인 성공/로그아웃 시 사이드바 자동 열림/닫힘 제어
watch(() => githubStore.isAuthenticated, (newVal) => {
  drawer.value = newVal
})

// 텍스트 영역 높이 자동 조절 (Autogrow를 통한 스크롤바 우측 이동)
const editorTextarea = ref(null)

function adjustTextareaHeight() {
  if (editorTextarea.value) {
    editorTextarea.value.style.height = 'auto'
    editorTextarea.value.style.height = editorTextarea.value.scrollHeight + 'px'
  }
}

// 원고 스타일 설정을 바꿨을 때도 높이 재조정 필요
watch([() => settingsStore.fontSize, () => settingsStore.lineHeight, () => settingsStore.editorWidth], () => {
  nextTick(adjustTextareaHeight)
})

// 소설 생성 바인딩
const selectedNovel = ref(null)
const createNovelModal = ref(false)
const newNovelName = ref('')

// 로컬 DB 수정 대기 실시간 카운터 및 확장 상태
const unsyncedCount = ref(0)
const isUnsyncedListOpen = ref(false)
const unsyncedFilesList = ref([])

// 깃허브 연동 바인딩
const githubLoginModal = ref(false)
const githubTokenInput = ref(githubStore.token)
const githubRepoInput = ref(githubStore.repoName)
const patGuideModal = ref(false)
const isLoggingIn = ref(false)
const showGithubToken = ref(false)

// 깃허브 일괄 백업 바인딩
const backupConfirmModal = ref(false)
const backupCommitMessage = ref('')

async function refreshUnsyncedCount() {
  if (!selectedNovel.value) {
    unsyncedCount.value = 0
    unsyncedFilesList.value = []
    return
  }
  try {
    const allDbNodes = await localStore.getAllNodes()
    const currentNovelNodes = allDbNodes.filter(n => n.novelId === selectedNovel.value.id)
    const unsyncedFiles = currentNovelNodes.filter(n => !n.isFolder && n.syncStatus !== 'synced')
    
    // 수정 대기 중인 파일들의 목록 보존
    unsyncedFilesList.value = unsyncedFiles.map(f => ({
      id: f.id,
      name: f.name.replace('.md', ''),
      node: f
    }))
    unsyncedCount.value = unsyncedFiles.length
  } catch (e) {
    console.error('로컬 DB 카운터 갱신 실패:', e)
  }
}

// 소설 변경 시마다 실시간 카운트 갱신
watch(selectedNovel, () => {
  refreshUnsyncedCount()
})

// 설정 다이얼로그 바인딩
const settingsModal = ref(false)

// 파일 전환 확인 바인딩
const confirmLeaveModal = ref(false)
const pendingTransitionFile = ref(null)

// 탭 분리 바인딩


// 에디터 핵심 상태
const activeFile = ref(null)
const editorContent = ref('')
const activeFileGitPath = ref('')
const isDirty = ref(false)
const isSaveState = ref('saved') // 'saved', 'saving', 'unsaved', 'error'
const isLoadingFile = ref(false)
const isSyncing = ref(false)

// 노드 추가/변경/삭제 모달 바인딩
const createNodeModal = ref(false)
const parentFolderForCreate = ref(null)
const createNodeType = ref('file')
const newNodeName = ref('')
const isFolderCreationDisabled = ref(false)

const renameNodeModal = ref(false)
const targetNodeToRename = ref(null)
const renameNodeName = ref('')

const deleteNodeModal = ref(false)
const targetNodeToDelete = ref(null)

// 버전 기록 목록 및 상세 확인 바인딩
const historyList = ref([])
const versionDetailModal = ref(false)
const selectedCommit = ref(null)
const selectedCommitContent = ref('')
const isLoadingVersion = ref(false)

onMounted(async () => {
  await localStore.requestPersistentStorage()
  await novelsStore.loadNovels()
  if (novelsStore.currentNovel) {
    selectedNovel.value = novelsStore.currentNovel
  }

  if (githubStore.token) {
    await githubStore.initOctokit()
  }

  // 첫 마운트 시 로컬 DB 카운터 구동
  await refreshUnsyncedCount()

  // 브라우저 강제 종료 및 새로고침 방어막
  window.addEventListener('beforeunload', (e) => {
    if (isDirty.value) {
      e.preventDefault()
      e.returnValue = ''
    }
  })
})

// === 테마별 커스텀 스타일 정의 ===
const themeStyles = computed(() => {
  const t = settingsStore.theme
  if (t === 'light') {
    return {
      bg: '#FAFAFA',
      sidebarBg: '#F0F0F0',
      toolbarBg: '#F0F0F0',
      text: '#1A1A1A',
      textSecondary: '#666666',
      border: '#E0E0E0'
    }
  } else if (t === 'sepia') {
    return {
      bg: '#F4ECD8',
      sidebarBg: '#EADFCA',
      toolbarBg: '#EADFCA',
      text: '#433422',
      textSecondary: '#705D49',
      border: '#DDCFB6'
    }
  } else {
    // dark 기본값
    return {
      bg: '#121212',
      sidebarBg: '#1E1E1E',
      toolbarBg: '#1E1E1E',
      text: '#E0E0E0',
      textSecondary: '#888888',
      border: '#2A2A2A'
    }
  }
})

// 각 영역에 스타일 동적 바인딩
const appBgStyle = computed(() => ({
  backgroundColor: themeStyles.value.bg,
  transition: 'background-color 0.3s ease'
}))

const sidebarStyle = computed(() => ({
  backgroundColor: themeStyles.value.sidebarBg,
  color: themeStyles.value.text,
  borderColor: themeStyles.value.border,
  transition: 'background-color 0.3s ease, color 0.3s ease'
}))

const editorMainStyle = computed(() => ({
  backgroundColor: themeStyles.value.bg,
  transition: 'background-color 0.3s ease'
}))

const toolbarStyle = computed(() => ({
  backgroundColor: themeStyles.value.toolbarBg,
  color: themeStyles.value.text,
  borderColor: themeStyles.value.border,
  transition: 'background-color 0.3s ease, color 0.3s ease'
}))

const textareaStyle = computed(() => ({
  fontFamily: settingsStore.fontFamily === 'serif' ? "'Nanum Myeongjo', 'Song Myung', serif" : "Inter, Outfit, sans-serif",
  fontSize: `${settingsStore.fontSize}%`,
  lineHeight: settingsStore.lineHeight,
  padding: `${settingsStore.padding}px`,
  color: themeStyles.value.text,
  transition: 'font-size 0.2s ease, line-height 0.2s ease, color 0.3s ease'
}))

// 저장 상태 칩 텍스트 및 컬러 정의
const saveStatusText = computed(() => {
  if (isSaveState.value === 'saving') return '로컬 저장 중...'
  if (isSaveState.value === 'unsaved') return '저장 필요'
  if (isSaveState.value === 'syncing') return '깃허브 백업 중...'

  if (activeFile.value && activeFile.value.syncStatus === 'synced') {
    return '클라우드 백업 완료'
  }
  return '기기에 저장됨'
})

const saveStatusColor = computed(() => {
  if (isSaveState.value === 'saving') return 'warning'
  if (isSaveState.value === 'unsaved') return 'info'
  if (isSaveState.value === 'syncing') return 'secondary'
  if (activeFile.value && activeFile.value.syncStatus === 'synced') {
    return 'success'
  }
  return 'grey-darken-1'
})

// 1. 소설 선택 변경 시
async function onNovelSelect(novel) {
  if (novel) {
    await novelsStore.selectNovel(novel)
    activeFile.value = null
    editorContent.value = ''
  }
}

// 2. 소설 생성 실행
async function onCreateNovel() {
  if (!newNovelName.value.trim()) return
  const newNovel = await novelsStore.createNovel(newNovelName.value.trim())
  selectedNovel.value = newNovel
  newNovelName.value = ''
  createNovelModal.value = false
}

// 3. 파일 트리에서 원고 파일 클릭 시 (오픈 대기)
async function onSelectFile(file) {
  if (activeFile.value && isDirty.value) {
    pendingTransitionFile.value = file
    confirmLeaveModal.value = true
    return
  }
  await loadFileContent(file)
}

// 원고 내용 실제 로드 헬퍼
async function loadFileContent(file) {
  isLoadingFile.value = true
  activeFile.value = file
  activeFileGitPath.value = novelsStore.calculateGitPath(file.id)

  let localData = await localStore.getNode(file.id)
  if (localData && localData.syncStatus === 'remote_newer') {
    try {
      const remoteContent = await githubStore.getFileContentAtCommit(activeFileGitPath.value)
      localData.content = remoteContent
      localData.syncStatus = 'synced'
      await localStore.saveNode(localData)
    } catch (e) {
      alert('🚨 네트워크 오류로 클라우드 원고를 불러올 수 없습니다. 안전을 위해 빈 에디터 진입을 차단합니다.')
      activeFile.value = null
      isLoadingFile.value = false
      return
    }
  }

  editorContent.value = localData ? (localData.content || '') : ''
  isDirty.value = false
  isSaveState.value = 'saved'
  isLoadingFile.value = false

  // 원고 최초 로드 시 높이 즉시 조절
  nextTick(adjustTextareaHeight)
}

// 원고 내용 타이핑 변경 시 실시간 높이 조절
watch(editorContent, () => {
  nextTick(adjustTextareaHeight)
})

// 저장 및 이동 승인
async function confirmLeaveWithSave() {
  await saveFileLocal()
  confirmLeaveModal.value = false
  if (pendingTransitionFile.value) {
    await loadFileContent(pendingTransitionFile.value)
    pendingTransitionFile.value = null
  }
}

// 저장 안하고 이동 승인 (변경 내역 폐기)
async function confirmLeaveWithoutSave() {
  isDirty.value = false
  confirmLeaveModal.value = false
  if (pendingTransitionFile.value) {
    await loadFileContent(pendingTransitionFile.value)
    pendingTransitionFile.value = null
  }
}

// 4. 에디터 타이핑 입력 및 단축키 제어
function onEditorInput() {
  isDirty.value = true
  isSaveState.value = 'unsaved'
}

function handleKeyDown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    saveFileLocal()
  }
}

// 5. 로컬 즉시 저장
async function saveFileLocal() {
  if (!activeFile.value) return
  isSaveState.value = 'saving'

  // 백업용 로컬 백업 세션 생성
  await createLocalBackup(activeFile.value.id, editorContent.value)

  const updatedNode = {
    ...activeFile.value,
    content: editorContent.value,
    localModified: Date.now(),
    syncStatus: 'local_unsynced'
  }

  await localStore.saveNode(updatedNode)

  const idx = novelsStore.nodes.findIndex(n => n.id === updatedNode.id)
  if (idx !== -1) {
    novelsStore.nodes[idx] = updatedNode
  }

  activeFile.value = updatedNode // 💡 activeFile 인스턴스를 갱신해야 syncStatus('local_unsynced')가 반영되어 칩에 '기기에 저장됨'이 뜹니다!
  isDirty.value = false

  // 로컬 저장 완료 후 카운터 즉시 갱신
  await refreshUnsyncedCount()

  // 💡 0.5초(500ms) 후에 완료 상태로 되돌려 찰나의 피드백만 제공
  setTimeout(() => {
    isSaveState.value = 'saved'
  }, 500)
}

// 6. 깃허브 백업 확인 및 처리
async function openBackupConfirmModal() {
  try {
    if (!selectedNovel.value) {
      alert('⚠️ 선택된 소설이 없습니다.');
      return
    }

    // 💡 메모리 반응성 이슈를 회피하기 위해, 디스크(IndexedDB)에서 직접 최신 데이터를 긁어와 미동기 검출
    const allDbNodes = await localStore.getAllNodes()
    const currentNovelNodes = allDbNodes.filter(n => n.novelId === selectedNovel.value.id)
    const unsyncedFiles = currentNovelNodes.filter(n => !n.isFolder && n.syncStatus !== 'synced')

    if (unsyncedFiles.length === 0) {
      alert('✨ 이미 클라우드와 로컬의 모든 원고가 완벽히 동기화되어 있습니다.')
      return
    }

    // YYYY/MM/DD 형식 포맷팅 헬퍼
    const now = new Date()
    const yyyy = now.getFullYear()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    const hh = String(now.getHours()).padStart(2, '0')
    const min = String(now.getMinutes()).padStart(2, '0')
    
    // 🎯 규칙: 앱의 모든 날짜 형식은 'yyyy/MM/dd'로 통일
    backupCommitMessage.value = `원고 일괄 업데이트 (${unsyncedFiles.length}개 파일) - ${yyyy}/${mm}/${dd} ${hh}:${min}`
    backupConfirmModal.value = true
  } catch (e) {
    console.error('백업 확인창 오픈 에러:', e)
    alert('🚨 백업 창을 준비하는 중 오류가 발생했습니다: ' + e.message)
  }
}

async function executeBackup() {
  backupConfirmModal.value = false
  await onCommitPush()
}

// 깃허브 백업 (Commit & Push - 현재 소설 내 변경된 모든 파일 일괄 동기화)
async function onCommitPush() {
  if (!selectedNovel.value) return
  
  // 현재 작성 중인 파일이 있다면 우선 로컬에 저장
  if (activeFile.value && isDirty.value) {
    await saveFileLocal()
  }

  // 💡 디스크(IndexedDB) 기준 최신 미동기 파일 리스트 조회
  const allDbNodes = await localStore.getAllNodes()
  const currentNovelNodes = allDbNodes.filter(n => n.novelId === selectedNovel.value.id)
  const unsyncedFiles = currentNovelNodes.filter(n => !n.isFolder && n.syncStatus !== 'synced')

  if (unsyncedFiles.length === 0) return

  isSyncing.value = true
  isSaveState.value = 'syncing'

  try {
    const commitMessage = backupCommitMessage.value.trim() || `원고 일괄 업데이트 (${unsyncedFiles.length}개 파일) - ${new Date().toLocaleString()}`
    
    // 순차적으로 미동기 파일들 업로드
    for (const file of unsyncedFiles) {
      const gitPath = novelsStore.calculateGitPath(file.id)
      
      // IndexedDB에서 최신 내용 로드
      const dbNode = await localStore.getNode(file.id)
      const contentToUpload = dbNode ? (dbNode.content || '') : ''

      await githubStore.commitFile(gitPath, contentToUpload, commitMessage)

      // 로컬 노드 상태 갱신
      file.syncStatus = 'synced'
      if (dbNode) {
        dbNode.syncStatus = 'synced'
        await localStore.saveNode(dbNode)
      }

      // 메모리 스토어 상태도 명시적으로 갱신 (splice를 써서 반응성 트리거)
      const idx = novelsStore.nodes.findIndex(n => n.id === file.id)
      if (idx !== -1) {
        novelsStore.nodes.splice(idx, 1, { ...file, syncStatus: 'synced' })
      }
    }

    // 현재 열려 있는 파일이 백업 대상에 포함되어 있었다면 상태 갱신
    if (activeFile.value) {
      const currentInUnsynced = unsyncedFiles.find(f => f.id === activeFile.value.id)
      if (currentInUnsynced) {
        activeFile.value.syncStatus = 'synced'
      }
    }

    // 백업 완료 후 카운터 즉시 갱신
    await refreshUnsyncedCount()

    alert(`🎉 총 ${unsyncedFiles.length}개의 변경된 원고가 깃허브에 성공적으로 일괄 백업되었습니다!`)

    if (historyDrawer.value) {
      await loadCommitHistory()
    }
  } catch (e) {
    console.error(e)
    alert('🚨 깃허브 백업 중 오류가 발생했습니다: ' + e.message)
  } finally {
    isSyncing.value = false
    isSaveState.value = 'saved'
  }
}

// 7. 우측 버전 기록 서랍 토글
async function toggleHistoryDrawer() {
  historyDrawer.value = !historyDrawer.value
  if (historyDrawer.value) {
    await loadCommitHistory()
  }
}

async function loadCommitHistory() {
  if (!activeFile.value) return
  historyList.value = await githubStore.getFileHistory(activeFileGitPath.value)
}

// 8. 특정 버전 상세 조회
async function viewVersionDetail(commit) {
  selectedCommit.value = commit
  isLoadingVersion.value = true
  selectedCommitContent.value = '불러오는 중...'
  versionDetailModal.value = true

  try {
    const content = await githubStore.getFileContentAtCommit(activeFileGitPath.value, commit.sha)
    selectedCommitContent.value = content
  } catch (e) {
    selectedCommitContent.value = '불러오기 실패: ' + e.message
  } finally {
    isLoadingVersion.value = false
  }
}

// 9. 특정 과거 버전으로 복구 실행
async function onRestoreVersion() {
  if (!confirm('정말로 이 과거 버전으로 원고를 롤백하시겠습니까? (현재 작성 중인 내용은 덮어써집니다.)')) return

  editorContent.value = selectedCommitContent.value
  isDirty.value = true
  await saveFileLocal()

  versionDetailModal.value = false
  historyDrawer.value = false
  alert('원고가 과거 버전으로 성공적으로 복구되었습니다!')
}

// 10. 노드 추가 기능
function openCreateNodeAtRoot() {
  if (!novelsStore.currentNovel) return
  const targetParentName = activeTab.value === 'chapters' ? 'Chapters' : 'Settings'
  const parentFolder = novelsStore.nodes.find(
    n => n.parentId === novelsStore.currentNovel.id && n.name === targetParentName
  )
  if (parentFolder) {
    openCreateNodeModal(parentFolder)
  }
}

function getNodeDepth(nodeId) {
  let depth = 1
  let currentNode = novelsStore.nodes.find(n => n.id === nodeId)
  while (currentNode && currentNode.parentId) {
    if (currentNode.parentId === novelsStore.currentNovel.id) {
      break
    }
    depth++
    currentNode = novelsStore.nodes.find(n => n.id === currentNode.parentId)
  }
  return depth
}

function openCreateNodeModal(parentFolder) {
  parentFolderForCreate.value = parentFolder
  newNodeName.value = ''

  const currentDepth = getNodeDepth(parentFolder.id)
  const maxDepth = Number(import.meta.env.VITE_MAX_FOLDER_DEPTH || 3)

  isFolderCreationDisabled.value = currentDepth >= maxDepth
  createNodeType.value = 'file' // 깊이 제한 도달 시 기본값 파일 고정

  createNodeModal.value = true
}

async function onCreateNode() {
  if (!newNodeName.value.trim() || !parentFolderForCreate.value) return

  const isFolder = createNodeType.value === 'folder'
  const isSetting = parentFolderForCreate.value.isSetting

  await novelsStore.createNode(
    newNodeName.value.trim(),
    parentFolderForCreate.value.id,
    isFolder,
    isSetting
  )

  createNodeModal.value = false
}

// 11. 이름 변경 기능
function openRenameNodeModal(node) {
  targetNodeToRename.value = node
  renameNodeName.value = node.name.replace('.md', '')
  renameNodeModal.value = true
}

async function onRenameNode() {
  if (!renameNodeName.value.trim() || !targetNodeToRename.value) return

  await novelsStore.renameNode(targetNodeToRename.value.id, renameNodeName.value.trim())

  if (activeFile.value && activeFile.value.id === targetNodeToRename.value.id) {
    activeFileGitPath.value = novelsStore.calculateGitPath(activeFile.value.id)
  }

  renameNodeModal.value = false
}

// 12. 삭제 기능
function openDeleteNodeModal(node) {
  targetNodeToDelete.value = node
  deleteNodeModal.value = true
}

async function onDeleteNode() {
  if (!targetNodeToDelete.value) return

  await novelsStore.deleteNode(targetNodeToDelete.value.id)

  if (activeFile.value && activeFile.value.id === targetNodeToDelete.value.id) {
    activeFile.value = null
    editorContent.value = ''
  }

  deleteNodeModal.value = false
}

// 13. 깃허브 연동 로그인 실행
async function onGithubLogin() {
  if (!githubTokenInput.value.trim()) return
  isLoggingIn.value = true

  const success = await githubStore.initOctokit(githubTokenInput.value.trim())
  isLoggingIn.value = false

  if (success) {
    githubLoginModal.value = false
    alert('🎉 성공적으로 GitHub 비공개 저장소가 연결되었습니다!')
  } else {
    alert('🚨 유효하지 않은 토큰입니다. 권한 설정을 다시 확인해 주세요.')
  }
}

function onGithubLogout() {
  if (confirm('로그아웃 하시겠습니까? 로그아웃 시 로컬 데이터는 보존되나 깃허브 백업이 제한됩니다.')) {
    githubStore.logout()
  }
}

// 로컬 임시 세션 백업 저장 로직 (최대 10개)
async function createLocalBackup(fileId, content) {
  const backupDb = localforage.createInstance({ name: 'novel_up_backups' })
  const backupId = `backup_${fileId}_${Date.now()}`

  await backupDb.setItem(backupId, {
    fileId,
    content,
    timestamp: Date.now()
  })

  const allBackups = []
  await backupDb.iterate((val, key) => {
    if (val.fileId === fileId) allBackups.push({ key, ...val })
  })

  if (allBackups.length > 10) {
    allBackups.sort((a, b) => a.timestamp - b.timestamp)
    const toDeleteCount = allBackups.length - 10
    for (let i = 0; i < toDeleteCount; i++) {
      await backupDb.removeItem(allBackups[i].key)
    }
  }
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

