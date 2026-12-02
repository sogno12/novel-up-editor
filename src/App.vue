<template>
  <v-app :theme="settingsStore.theme" :style="appBgStyle">
    <!-- 1. 260px 너비의 컴팩트 사이드바 (소설 목록 & 트리 & 설정) -->
    <v-navigation-drawer
      v-model="drawer"
      width="260"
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
          <div class="d-flex align-center">
            <!-- 새 소설 만들기 버튼 (상단 이주) -->
            <v-btn
              icon
              size="small"
              variant="text"
              color="primary"
              @click="createNovelModal = true"
              title="새 소설 만들기"
              style="z-index: 10 !important;"
            >
              <v-icon size="20">mdi-plus</v-icon>
            </v-btn>
            <!-- 폴더 임포트 버튼 (상단 이주) -->
            <v-btn
              icon
              size="small"
              variant="text"
              color="primary"
              @click="openFolderImportModal"
              title="로컬 폴더 임포트"
              style="z-index: 10 !important;"
            >
              <v-icon size="20">mdi-folder-upload</v-icon>
            </v-btn>
            <!-- 클라우드 가져오기 버튼 (상단 이주) -->
            <v-btn
              v-if="githubStore.isAuthenticated"
              icon
              size="small"
              variant="text"
              color="primary"
              @click="openPullModal"
              title="클라우드 소설 가져오기 (Fetch & Pull)"
              style="z-index: 10 !important;"
            >
              <v-icon size="20">mdi-cloud-download-outline</v-icon>
            </v-btn>
            <!-- 모든 변경사항 백업 버튼 -->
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
            <!-- 사이드바 접기 버튼 -->
            <v-btn
              icon
              size="small"
              variant="text"
              color="grey"
              @click="drawer = false"
              title="사이드바 접기"
              style="z-index: 10 !important;"
            >
              <v-icon size="20">mdi-chevron-left</v-icon>
            </v-btn>
          </div>
        </div>

        <!-- 소설 선택 및 생성 (내부 라벨 제거 & 버튼 규격을 v-btn으로 통일하여 조밀하게 배열) -->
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
          <div class="d-flex align-center flex-shrink-0">
            <!-- 소설 이름 변경 -->
            <v-btn
              v-if="selectedNovel"
              icon="mdi-pencil"
              size="small"
              variant="text"
              color="grey-darken-1"
              @click="openRenameNovelModal"
              title="소설 이름 변경"
              class="ma-0"
              style="width: 28px !important; min-width: 28px !important; height: 28px !important;"
            />
            <!-- 소설 삭제 -->
            <v-btn
              v-if="selectedNovel"
              icon="mdi-delete"
              size="small"
              variant="text"
              color="error"
              @click="confirmDeleteNovel"
              title="소설 삭제"
              class="ma-0"
              style="width: 28px !important; min-width: 28px !important; height: 28px !important;"
            />
            <!-- 소설 내보내기 -->
            <v-btn
              v-if="selectedNovel"
              icon="mdi-export"
              size="small"
              variant="text"
              color="grey-darken-1"
              @click="exportModal = true"
              title="소설 내보내기"
              class="ma-0"
              style="width: 28px !important; min-width: 28px !important; height: 28px !important;"
            />
          </div>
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
          <button
            class="custom-tab-btn flex-grow-1"
            :class="{ active: activeTab === 'search' }"
            @click="activeTab = 'search'"
          >
            <v-icon size="small" class="me-1">mdi-magnify</v-icon>검색
          </button>
        </div>

        <!-- 최상위 항목 추가 헤더 -->
        <div v-if="selectedNovel && activeTab !== 'search'" class="d-flex align-center justify-space-between px-2 mb-2">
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

        <!-- 소설 트리 구조 및 검색 패널 -->
        <div class="flex-grow-1 overflow-y-auto d-flex flex-column" style="height: 0;">
          <novel-tree
            v-if="activeTab !== 'search'"
            :mode="activeTab"
            @select-file="onSelectFile"
            @select-file-secondary="onSelectFileSecondary"
            @create-node="openCreateNodeModal"
            @rename-node="openRenameNodeModal"
            @delete-node="openDeleteNodeModal"
            @move-node="onMoveNode"
          />
          
          <!-- 전체 본문 검색 및 치환 패널 -->
          <div v-else class="d-flex flex-column fill-height pa-2" style="overflow: hidden;">
            <!-- 검색 단어 입력 -->
            <v-text-field
              v-model="searchQuery"
              placeholder="검색할 단어 입력..."
              variant="outlined"
              density="compact"
              hide-details
              prepend-inner-icon="mdi-magnify"
              class="mb-2 compact-select"
              clearable
              @keyup.enter="performSearch"
              @click:clear="clearSearch"
            />

            <!-- 치환 단어 입력 및 단추 -->
            <v-text-field
              v-model="replaceQuery"
              placeholder="바꿀 단어 입력..."
              variant="outlined"
              density="compact"
              hide-details
              prepend-inner-icon="mdi-find-replace"
              class="mb-2 compact-select"
              clearable
            />
            
            <div class="d-flex gap-x-1 mt-2 mb-3">
              <v-btn
                size="x-small"
                color="secondary"
                variant="outlined"
                class="flex-grow-1 font-weight-bold"
                :disabled="searchResults.length === 0"
                @click="executeReplaceAll"
              >
                전체 치환 ({{ searchResults.length }}개)
              </v-btn>
            </div>

            <v-divider class="mb-2" />

            <!-- 검색 결과 목록 -->
            <div class="flex-grow-1 overflow-y-auto pr-1">
              <div v-if="isSearching" class="text-center py-4">
                <v-progress-circular indeterminate size="20" color="primary" class="mb-2" />
                <div class="text-caption text-grey">본문 검색 중...</div>
              </div>
              <div v-else-if="searchResults.length === 0" class="text-center py-8 text-caption text-grey">
                <v-icon icon="mdi-text-search" size="24" class="mb-1" />
                <div>검색 결과가 없습니다.</div>
              </div>
              <div v-else class="pa-0">
                <div
                  v-for="(result, index) in searchResults"
                  :key="index"
                  class="rounded mb-2 border pa-2 search-result-item cursor-pointer hover-bg-surface-variant"
                  style="border-color: rgba(255, 255, 255, 0.08) !important; background-color: rgba(255, 255, 255, 0.02); transition: background-color 0.2s;"
                  @click="goToSearchResult(result)"
                >
                  <div class="d-flex align-center justify-space-between w-100 mb-1">
                    <span class="text-caption font-weight-bold text-primary text-truncate max-width-120">
                      {{ result.file.name.replace('.md', '') }}
                    </span>
                    <span class="text-grey-darken-1 text-truncate" style="font-size: 8px; max-width: 100px; text-align: right;">
                      {{ result.gitPath }}
                    </span>
                  </div>
                  <div class="text-caption text-grey text-truncate font-myeongjo" style="font-size: 11px !important;">
                    <span v-html="highlightKeyword(result.lineContent, searchQuery)"></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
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
    <v-main 
      :style="[editorMainStyle, { height: '100vh', overflow: 'hidden' }]" 
      class="fill-height position-relative"
    >
      <div class="d-flex" :class="{ 'flex-column': !splitMode, 'flex-row': splitMode }" style="height: 100vh; max-height: 100vh; overflow: hidden; w-100">
        
        <!-- [좌측 메인 에디터 창] -->
        <div 
          :class="[
            'd-flex flex-column position-relative', 
            splitMode ? 'w-50 border-e' : 'w-100'
          ]" 
          :style="[splitMode ? { borderColor: themeStyles.border } : {}, { height: '100%', maxHeight: '100%', overflow: 'hidden' }]"
          @dragover="onDragOverLeft"
          @dragleave="onDragLeaveLeft"
          @drop="onDropLeft"
        >
          <!-- 좌측 드래그 오버레이 피드백 -->
          <v-fade-transition>
            <div 
              v-if="isDraggingLeft" 
              class="position-absolute fill-height w-100 d-flex flex-column align-center justify-center" 
              style="top: 0; left: 0; z-index: 100; background-color: rgba(156, 39, 176, 0.15); backdrop-filter: blur(4px); border: 3px dashed var(--v-theme-primary);"
            >
              <v-icon icon="mdi-file-download-outline" size="60" color="primary" class="mb-2" />
              <h3 class="text-subtitle-1 font-weight-bold text-primary font-outfit">왼쪽 창에 원고 드롭</h3>
            </div>
          </v-fade-transition>

          <div v-if="activeFile || isTempFileActive" class="d-flex flex-column" style="height: 100%; maxHeight: 100%; overflow: hidden;">
            <!-- 에디터 상단 툴바 -->
            <v-toolbar flat border class="px-3" height="44" :style="isTempFileActive ? { backgroundColor: 'rgba(255, 152, 0, 0.1)', borderColor: 'rgba(255, 152, 0, 0.3)' } : toolbarStyle">
              <!-- 사이드바 열기 버튼 (사이드바가 닫혔을 때만 표시) -->
              <v-btn
                v-if="!drawer"
                icon="mdi-menu"
                size="small"
                variant="text"
                color="grey"
                class="me-2"
                @click="drawer = true"
                title="사이드바 열기"
              />
              <div class="d-flex flex-column justify-center">
                <span class="custom-git-path-text">{{ isTempFileActive ? '외부 임시 원고 파일' : activeFileGitPath }}</span>
                <div class="d-flex align-center mt-1">
                  <span class="text-subtitle-2 font-weight-bold me-4">{{ isTempFileActive ? tempFileName : activeFile.name.replace('.md', '') }}</span>
                  <!-- 저장 상태 표시 (제목 바로 옆에 인라인 배치) -->
                  <v-chip
                    v-if="!isTempFileActive"
                    size="x-small"
                    class="custom-status-chip"
                    :color="saveStatusColor"
                    variant="flat"
                    prepend-icon="mdi-cloud-sync"
                  >
                    {{ saveStatusText }}
                  </v-chip>
                  <v-chip
                    v-else
                    size="x-small"
                    class="custom-status-chip"
                    color="warning"
                    variant="flat"
                    prepend-icon="mdi-alert-circle"
                  >
                    임시 파일 (저장 안 됨)
                  </v-chip>
                </div>
              </div>
              <v-spacer />

              <!-- 메인 창 닫기 버튼 -->
              <v-btn
                icon="mdi-close"
                size="small"
                variant="text"
                class="me-2"
                @click="closeMainEditor"
                title="원고 닫기"
              />

              <!-- 화면 분할 토글 버튼 (모바일이 아닐 때만 표시) -->
              <v-btn
                v-if="!isMobile && !isTempFileActive"
                variant="text"
                size="small"
                class="me-2 custom-tonal-btn"
                :color="splitMode ? 'primary' : 'default'"
                prepend-icon="mdi-columns"
                @click="toggleSplitMode"
                title="화면 분할 토글"
              >
                {{ splitMode ? '단일 화면' : '화면 분할' }}
              </v-btn>

              <!-- 찾기 버튼 (돋보기) -->
              <v-btn
                v-if="activeFile || isTempFileActive"
                icon="mdi-magnify"
                size="small"
                variant="text"
                class="me-2"
                @click="toggleLocalSearch('left')"
                title="파일 내 찾기 (Ctrl+F)"
              />

              <!-- 버전 기록 확인 버튼 -->
              <v-btn
                v-if="!isTempFileActive"
                variant="text"
                size="small"
                class="me-2 custom-tonal-btn btn-info"
                :disabled="!githubStore.isAuthenticated"
                prepend-icon="mdi-history"
                @click="toggleHistoryDrawer"
              >
                버전 기록
              </v-btn>

              <!-- 단일 원고 다운로드 버튼 -->
              <v-btn
                v-if="activeFile || isTempFileActive"
                icon="mdi-download"
                size="small"
                variant="text"
                class="me-1"
                @click="exportSingleFile('left')"
                title="현재 원고 다운로드 (.md)"
              />

              <!-- 로컬 저장/저장하기 버튼 -->
              <v-btn
                v-if="!isTempFileActive"
                variant="text"
                size="small"
                class="custom-tonal-btn btn-primary"
                prepend-icon="mdi-content-save"
                @click="saveFileLocal"
              >
                저장
              </v-btn>
              <v-btn
                v-else
                variant="flat"
                size="small"
                color="warning"
                class="font-weight-bold"
                prepend-icon="mdi-plus-box"
                @click="openSaveDroppedFileModal('left')"
              >
                소설에 저장하기
              </v-btn>
            </v-toolbar>

            <!-- 좌측 파일 내 찾기/치환 바 -->
            <v-expand-transition>
              <div v-if="showLocalSearch" class="d-flex align-center px-4 py-2 border-b bg-background" style="min-height: 44px; gap: 8px;">
                <v-text-field
                  v-model="localSearchQuery"
                  placeholder="파일 내 찾기..."
                  variant="outlined"
                  density="compact"
                  hide-details
                  class="compact-select"
                  style="max-width: 150px;"
                  clearable
                  @input="onLocalSearchInput('left')"
                  @keyup.enter="findNextMatch('left')"
                />
                
                <span class="text-caption text-grey font-weight-bold" style="min-width: 45px; text-align: center;">
                  {{ localSearchMatches.length > 0 ? `${localSearchIndex + 1}/${localSearchMatches.length}` : '0/0' }}
                </span>

                <v-btn icon="mdi-chevron-up" variant="text" size="x-small" :disabled="localSearchMatches.length === 0" @click="findPrevMatch('left')" />
                <v-btn icon="mdi-chevron-down" variant="text" size="x-small" :disabled="localSearchMatches.length === 0" @click="findNextMatch('left')" />

                <v-divider vertical class="mx-1 my-2" />

                <v-text-field
                  v-model="localReplaceQuery"
                  placeholder="바꿀 단어..."
                  variant="outlined"
                  density="compact"
                  hide-details
                  class="compact-select"
                  style="max-width: 130px;"
                  clearable
                />
                
                <v-btn size="x-small" color="primary" variant="outlined" class="font-weight-bold" :disabled="localSearchMatches.length === 0" @click="replaceCurrentMatch('left')">치환</v-btn>
                <v-btn size="x-small" color="primary" variant="elevated" class="font-weight-bold" :disabled="localSearchMatches.length === 0" @click="replaceAllLocalMatches('left')">모두 치환</v-btn>

                <v-spacer />
                <v-btn icon="mdi-close" variant="text" size="x-small" @click="showLocalSearch = false" />
              </div>
            </v-expand-transition>
            <!-- 에디터 작성 영역 (인라인 스타일 적용으로 높이 제한 및 개별 스크롤바 확보) -->
            <div class="flex-grow-1 pa-6 d-flex justify-center" style="height: calc(100% - 44px); overflow-y: auto;">
              <div class="editor-container w-100" :style="{ maxWidth: settingsStore.editorWidth }">
                <textarea
                  ref="editorTextarea"
                  v-model="editorContent"
                  class="w-100 editor-textarea"
                  :style="[textareaStyle, { height: 'auto', overflowY: 'hidden', resize: 'none' }]"
                  placeholder="여기에 소설 내용을 작성해 주세요..."
                  @input="onEditorInput"
                  @keydown="handleKeyDown"
                  @keydown.ctrl.f.prevent="toggleLocalSearch('left')"
                  :disabled="isLoadingFile"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- 활성화된 파일이 없을 때의 웰컴 스크린 (v-else 적용으로 중복 노출 차단) -->
          <div v-else class="d-flex flex-column align-center justify-center fill-height text-center pa-6 position-relative">
            <!-- 사이드바 열기 버튼 (사이드바가 닫혔을 때만 표시) -->
            <v-btn
              v-if="!drawer"
              icon="mdi-menu"
              size="small"
              variant="tonal"
              color="grey"
              style="position: absolute; top: 12px; left: 12px;"
              @click="drawer = true"
              title="사이드바 열기"
            />
            <v-icon icon="mdi-book-open-page-variant" size="60" color="grey-darken-2" class="mb-3" />
            <h2 class="text-subtitle-1 font-weight-bold mb-2 font-outfit" :style="{ color: themeStyles.text }">Novel Up 에 오신 것을 환영합니다</h2>
            <p class="text-caption mb-4 max-width-400" :style="{ color: themeStyles.textSecondary }">
              왼쪽 사이드바에서 소설을 선택하거나 새 소설을 만들어 집필을 시작해 보세요. 깃허브 연동을 통해 모든 원고를 안전하게 백업하고 복구할 수 있습니다.
            </p>
            <!-- 깃허브 미인증 시 로그인 유도 버튼 제공 -->
            <v-btn
              v-if="!githubStore.isAuthenticated"
              color="primary"
              variant="elevated"
              class="font-weight-bold px-6 rounded-lg mt-2"
              prepend-icon="mdi-github"
              @click="githubLoginModal = true"
            >
              GitHub 연동하여 시작하기
            </v-btn>
          </div>
        </div>

        <!-- 3. 우측 보조 창 영역 (이원화창 / 듀얼 에디터) -->
        <div v-if="splitMode" class="fill-height position-relative border-l" style="width: 50%; max-height: 100%; overflow: hidden;" :style="{ borderLeftColor: themeStyles.border }">
          <!-- 우측 드래그 오버레이 피드백 -->
          <v-fade-transition>
            <div 
              v-if="isDraggingRight" 
              class="position-absolute fill-height w-100 d-flex flex-column align-center justify-center" 
              style="top: 0; left: 0; z-index: 100; background-color: rgba(156, 39, 176, 0.15); backdrop-filter: blur(4px); border: 3px dashed var(--v-theme-primary);"
            >
              <v-icon icon="mdi-file-download-outline" size="60" color="primary" class="mb-2" />
              <h3 class="text-subtitle-1 font-weight-bold text-primary font-outfit">오른쪽 창에 원고 드롭</h3>
            </div>
          </v-fade-transition>

          <div v-if="activeSecondaryFile || isSecondaryTempFileActive" class="d-flex flex-column" style="height: 100%; maxHeight: 100%; overflow: hidden;">
            <!-- 보조 에디터 상단 툴바 -->
            <v-toolbar flat border class="px-3" height="44" :style="isSecondaryTempFileActive ? { backgroundColor: 'rgba(255, 152, 0, 0.1)', borderColor: 'rgba(255, 152, 0, 0.3)' } : toolbarStyle">
              <div class="d-flex flex-column justify-center">
                <span class="custom-git-path-text">{{ isSecondaryTempFileActive ? '외부 임시 원고 파일' : activeSecondaryFileGitPath }}</span>
                <div class="d-flex align-center mt-1">
                  <span class="text-subtitle-2 font-weight-bold me-4">{{ isSecondaryTempFileActive ? secondaryTempFileName : activeSecondaryFile.name.replace('.md', '') }}</span>
                  <!-- 저장 상태 표시 -->
                  <v-chip
                    v-if="!isSecondaryTempFileActive"
                    size="x-small"
                    class="custom-status-chip"
                    :color="secondarySaveStatusColor"
                    variant="flat"
                    prepend-icon="mdi-cloud-sync"
                  >
                    {{ secondarySaveStatusText }}
                  </v-chip>
                  <v-chip
                    v-else
                    size="x-small"
                    class="custom-status-chip"
                    color="warning"
                    variant="flat"
                    prepend-icon="mdi-alert-circle"
                  >
                    임시 파일 (저장 안 됨)
                  </v-chip>
                </div>
              </div>
              <v-spacer />

              <!-- 보조 창 닫기 버튼 -->
              <v-btn
                icon="mdi-close"
                size="small"
                variant="text"
                class="me-2"
                @click="toggleSplitMode"
                title="보조 창 닫기"
              />

              <!-- 찾기 버튼 (돋보기) -->
              <v-btn
                v-if="activeSecondaryFile || isSecondaryTempFileActive"
                icon="mdi-magnify"
                size="small"
                variant="text"
                class="me-2"
                @click="toggleLocalSearch('right')"
                title="파일 내 찾기 (Ctrl+F)"
              />

              <!-- 단일 원고 다운로드 버튼 -->
              <v-btn
                v-if="activeSecondaryFile || isSecondaryTempFileActive"
                icon="mdi-download"
                size="small"
                variant="text"
                class="me-2"
                @click="exportSingleFile('right')"
                title="현재 원고 다운로드 (.md)"
              />

              <!-- 보조 저장 버튼 -->
              <v-btn
                v-if="!isSecondaryTempFileActive"
                variant="text"
                size="small"
                class="custom-tonal-btn btn-primary"
                prepend-icon="mdi-content-save"
                @click="saveSecondaryFileLocal"
              >
                저장
              </v-btn>
              <v-btn
                v-else
                variant="flat"
                size="small"
                color="warning"
                class="font-weight-bold"
                prepend-icon="mdi-plus-box"
                @click="openSaveDroppedFileModal('right')"
              >
                소설에 저장하기
              </v-btn>
            </v-toolbar>

            <!-- 우측 파일 내 찾기/치환 바 -->
            <v-expand-transition>
              <div v-if="showSecondaryLocalSearch" class="d-flex align-center px-4 py-2 border-b bg-background" style="min-height: 44px; gap: 8px;">
                <v-text-field
                  v-model="secondaryLocalSearchQuery"
                  placeholder="파일 내 찾기..."
                  variant="outlined"
                  density="compact"
                  hide-details
                  class="compact-select"
                  style="max-width: 150px;"
                  clearable
                  @input="onLocalSearchInput('right')"
                  @keyup.enter="findNextMatch('right')"
                />
                
                <span class="text-caption text-grey font-weight-bold" style="min-width: 45px; text-align: center;">
                  {{ secondaryLocalSearchMatches.length > 0 ? `${secondaryLocalSearchIndex + 1}/${secondaryLocalSearchMatches.length}` : '0/0' }}
                </span>

                <v-btn icon="mdi-chevron-up" variant="text" size="x-small" :disabled="secondaryLocalSearchMatches.length === 0" @click="findPrevMatch('right')" />
                <v-btn icon="mdi-chevron-down" variant="text" size="x-small" :disabled="secondaryLocalSearchMatches.length === 0" @click="findNextMatch('right')" />

                <v-divider vertical class="mx-1 my-2" />

                <v-text-field
                  v-model="secondaryLocalReplaceQuery"
                  placeholder="바꿀 단어..."
                  variant="outlined"
                  density="compact"
                  hide-details
                  class="compact-select"
                  style="max-width: 130px;"
                  clearable
                />
                
                <v-btn size="x-small" color="primary" variant="outlined" class="font-weight-bold" :disabled="secondaryLocalSearchMatches.length === 0" @click="replaceCurrentMatch('right')">치환</v-btn>
                <v-btn size="x-small" color="primary" variant="elevated" class="font-weight-bold" :disabled="secondaryLocalSearchMatches.length === 0" @click="replaceAllLocalMatches('right')">모두 치환</v-btn>

                <v-spacer />
                <v-btn icon="mdi-close" variant="text" size="x-small" @click="showSecondaryLocalSearch = false" />
              </div>
            </v-expand-transition>

            <!-- 보조 에디터 작성 영역 (인라인 스타일 적용으로 높이 제한 및 개별 스크롤바 확보) -->
            <div class="flex-grow-1 pa-6 d-flex justify-center" style="height: calc(100% - 44px); overflow-y: auto;">
              <div class="editor-container w-100" :style="{ maxWidth: settingsStore.editorWidth }">
                <textarea
                  ref="secondaryEditorTextarea"
                  v-model="secondaryContent"
                  class="w-100 editor-textarea"
                  :style="[textareaStyle, { height: 'auto', overflowY: 'hidden', resize: 'none' }]"
                  placeholder="보조 창에 참고할 원고 또는 설정 내용을 작성해 주세요..."
                  @input="onSecondaryEditorInput"
                  @keydown="handleSecondaryKeyDown"
                  @keydown.ctrl.f.prevent="toggleLocalSearch('right')"
                  :disabled="isLoadingSecondaryFile"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- 보조 창 웰컴 스크린 -->
          <div v-else class="d-flex flex-column align-center justify-center fill-height text-center pa-6" :style="{ backgroundColor: themeStyles.bg }">
            <v-icon icon="mdi-book-open-outline" size="48" color="grey-darken-2" class="mb-3" />
            <h3 class="text-subtitle-2 font-weight-bold mb-1 font-outfit" :style="{ color: themeStyles.text }">보조 분할 창</h3>
            <p class="text-caption max-width-300" :style="{ color: themeStyles.textSecondary }">
              왼쪽 파일 목록에서 책 모양 아이콘(<v-icon icon="mdi-book-open-outline" size="small" />)을 클릭하면 이 창에 원고 또는 설정집을 띄울 수 있습니다.
            </p>
          </div>
        </div>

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
            class="mb-3"
            hide-details
          />

          <!-- 에디터 글자색 커스터마이징 추가 -->
          <div class="text-caption text-grey mb-2">에디터 글자색</div>
          <div class="d-flex align-center mb-3">
            <v-select
              v-model="settingsStore.textColor"
              :items="[
                { title: '기본값 (테마 자동)', value: 'default' },
                { title: '💡 밝은 흰색', value: '#FFFFFF' },
                { title: '🕯️ 연한 회색', value: '#ECEFF1' },
                { title: '🍂 부드러운 노랑', value: '#FFF9C4' },
                { title: '🪵 짙은 밤색', value: '#3E2723' },
                { title: '🔌 짙은 먹색', value: '#212121' }
              ]"
              item-title="title"
              item-value="value"
              variant="outlined"
              density="compact"
              hide-details
              class="compact-select flex-grow-1 me-2"
            />
            <!-- HTML5 컬러 피커 (사용자가 원하는 커스텀 색상 지정 가능) -->
            <input 
              type="color" 
              :value="settingsStore.textColor === 'default' ? '#ffffff' : settingsStore.textColor"
              @input="settingsStore.textColor = $event.target.value"
              style="width: 36px; height: 36px; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; padding: 0; cursor: pointer; background: none; box-sizing: border-box;"
              title="커스텀 색상 선택"
            />
          </div>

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

    <!-- 클라우드 소설 가져오기 모달 -->
    <v-dialog v-model="pullModal" max-width="520" :persistent="isPulling">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2 d-flex align-center">
          <v-icon icon="mdi-cloud-download-outline" class="me-2 text-primary" />
          클라우드 소설 가져오기 (Fetch)
        </v-card-title>
        
        <v-card-text class="pt-2">
          <!-- 로딩중 (Fetch) -->
          <div v-if="isFetchingRemote" class="d-flex flex-column align-center justify-center py-8">
            <v-progress-circular indeterminate color="primary" class="mb-2" />
            <span class="text-caption text-grey">클라우드 저장소에서 백업된 소설 탐색 중...</span>
          </div>
          
          <!-- 긁어온 소설 목록 리스트 -->
          <div v-else-if="!isPulling">
            <p class="text-caption text-grey mb-2">GitHub 저장소에 안전하게 보존되어 있는 소설 목록입니다. 다운로드할 소설을 선택해 주세요.</p>
            
            <div v-if="remoteNovels.length > 0" class="pa-0">
              <!-- 전체 선택 체크박스 바 -->
              <div class="d-flex align-center justify-space-between border-b pb-2 mb-3">
                <v-checkbox
                  :model-value="selectedRemoteNovels.length === remoteNovels.length && remoteNovels.length > 0"
                  indeterminate-icon="mdi-minus-box"
                  :indeterminate="selectedRemoteNovels.length > 0 && selectedRemoteNovels.length < remoteNovels.length"
                  label="전체 선택"
                  hide-details
                  density="compact"
                  class="font-weight-bold text-caption"
                  @click="toggleSelectAllRemoteNovels"
                />
                <span class="text-caption text-grey-darken-1 font-weight-bold">
                  선택됨: {{ selectedRemoteNovels.length }} / {{ remoteNovels.length }}
                </span>
              </div>
              
              <div style="max-height: 280px; overflow-y: auto;">
                <div
                  v-for="item in remoteNovels"
                  :key="item"
                  class="px-3 py-2 border rounded-lg mb-2 d-flex align-center justify-space-between bg-white"
                >
                  <!-- 체크박스 및 제목 영역 -->
                  <div class="d-flex align-center flex-grow-1" style="min-width: 0;">
                    <v-checkbox
                      v-model="selectedRemoteNovels"
                      :value="item"
                      hide-details
                      density="compact"
                      class="me-2 flex-shrink-0"
                    />
                    <v-icon icon="mdi-book-open-variant" color="primary" class="me-3 flex-shrink-0" />
                    <div class="d-flex flex-column" style="min-width: 0;">
                      <span class="text-subtitle-2 font-weight-bold text-truncate" style="max-width: 140px;" :title="item">{{ item }}</span>
                      <div class="mt-1">
                        <!-- 동기화 상태별 배지 표시 -->
                        <v-chip
                          v-if="remoteNovelsStatus[item] === 'synced'"
                          size="x-small"
                          color="success-lighten-4"
                          variant="flat"
                          class="text-success font-weight-bold"
                        >
                          최신 동기화됨
                        </v-chip>
                        <v-chip
                          v-else-if="remoteNovelsStatus[item] === 'different'"
                          size="x-small"
                          color="warning-lighten-4"
                          variant="flat"
                          class="text-warning font-weight-bold"
                        >
                          원격과 내용 다름
                        </v-chip>
                        <v-chip
                          v-else
                          size="x-small"
                          color="purple-lighten-5"
                          variant="flat"
                          class="text-purple font-weight-bold"
                        >
                          클라우드 전용
                        </v-chip>
                      </div>
                    </div>
                  </div>
                  
                  <!-- 개별 실행 버튼 -->
                  <div class="flex-shrink-0 ms-2">
                    <v-btn
                      v-if="remoteNovelsStatus[item] === 'synced'"
                      size="small"
                      color="success"
                      variant="flat"
                      disabled
                      class="font-weight-bold"
                    >
                      최신 상태
                    </v-btn>
                    <v-btn
                      v-else-if="remoteNovelsStatus[item] === 'different'"
                      size="small"
                      color="warning"
                      variant="elevated"
                      class="font-weight-bold text-white"
                      @click="pullNovelFromGithub(item)"
                    >
                      동기화
                    </v-btn>
                    <v-btn
                      v-else
                      size="small"
                      color="primary"
                      variant="elevated"
                      class="font-weight-bold"
                      @click="pullNovelFromGithub(item)"
                    >
                      가져오기
                    </v-btn>
                  </div>
                </div>
              </div>
            </div>
            
            <div v-else class="text-center py-8 text-grey text-caption">
              <v-icon icon="mdi-alert-circle-outline" size="36" class="mb-2 text-grey-lighten-1" />
              <div>백업된 소설을 찾을 수 없습니다.</div>
            </div>
          </div>
          
          <!-- 가져오기 진행중 (Pull) -->
          <div v-else class="py-4">
            <div class="d-flex align-center justify-between mb-2">
              <span class="text-subtitle-2 font-weight-bold text-primary">{{ pullCurrentFileName }}</span>
              <span class="text-caption text-grey font-weight-bold">
                {{ pullProgressCurrent }} / {{ pullProgressMax }} 완료
              </span>
            </div>
            <v-progress-linear
              color="primary"
              height="8"
              rounded
              :model-value="(pullProgressCurrent / (pullProgressMax || 1)) * 100"
              striped
              class="mb-3"
            />
            <p class="text-caption text-grey text-center">원고 본문 데이터를 클라우드에서 안전하게 다운로드하여 로컬 DB에 삽입 중입니다. 잠시만 기다려 주세요.</p>
          </div>
        </v-card-text>
        
        <v-card-actions class="pt-2 d-flex align-center">
          <v-btn
            v-if="!isPulling && remoteNovels.length > 0"
            color="primary"
            variant="flat"
            class="font-weight-bold px-4"
            :disabled="selectedRemoteNovels.length === 0"
            @click="pullSelectedNovels"
          >
            선택한 {{ selectedRemoteNovels.length }}개 소설 가져오기
          </v-btn>
          <v-spacer />
          <v-btn variant="text" :disabled="isPulling" @click="pullModal = false">닫기</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 소설 내보내기 모달 -->
    <v-dialog v-model="exportModal" max-width="460">
      <v-card class="pa-4 rounded-xl" :loading="isExporting">
        <v-card-title class="text-h6 font-weight-bold pb-2 d-flex align-center">
          <v-icon icon="mdi-export" class="me-2 text-primary" />
          소설 내보내기
        </v-card-title>
        
        <v-card-text class="pt-2">
          <p class="text-caption text-grey mb-4">내보낼 형식을 선택해 주세요. 소설의 전체 데이터가 사용자 PC로 다운로드됩니다.</p>
          
          <v-row dense>
            <!-- 옵션 B: ZIP 압축 백업 -->
            <v-col cols="12">
              <v-hover v-slot="{ isHovering, props }">
                <v-card
                  v-bind="props"
                  variant="outlined"
                  class="pa-4 cursor-pointer rounded-lg mb-3 d-flex align-center transition-all"
                  :style="isHovering ? { borderColor: 'var(--v-theme-primary)', backgroundColor: 'rgba(156, 39, 176, 0.05)' } : {}"
                  @click="exportNovelZip"
                  :disabled="isExporting"
                >
                  <v-avatar color="purple-lighten-5" class="me-4" rounded="lg">
                    <v-icon icon="mdi-folder-zip-outline" color="purple" size="28" />
                  </v-avatar>
                  <div class="flex-grow-1">
                    <h4 class="text-subtitle-2 font-weight-bold">소설 전체 백업 (ZIP)</h4>
                    <p class="text-caption text-grey">폴더 트리 구조 그대로 모든 마크다운 파일을 압축하여 다운로드합니다.</p>
                  </div>
                </v-card>
              </v-hover>
            </v-col>

            <!-- 옵션 C: 원고 통합 합본 -->
            <v-col cols="12">
              <v-hover v-slot="{ isHovering, props }">
                <v-card
                  v-bind="props"
                  variant="outlined"
                  class="pa-4 cursor-pointer rounded-lg d-flex align-center transition-all"
                  :style="isHovering ? { borderColor: 'var(--v-theme-primary)', backgroundColor: 'rgba(156, 39, 176, 0.05)' } : {}"
                  @click="exportNovelMergedMD"
                  :disabled="isExporting"
                >
                  <v-avatar color="blue-lighten-5" class="me-4" rounded="lg">
                    <v-icon icon="mdi-file-document-multiple-outline" color="blue" size="28" />
                  </v-avatar>
                  <div class="flex-grow-1">
                    <h4 class="text-subtitle-2 font-weight-bold">원고 통합 합본 추출 (MD)</h4>
                    <p class="text-caption text-grey">Chapters 내 모든 원고를 순서대로 병합(구분선 및 깊이별 헤더 매핑)하여 하나의 파일로 추출합니다.</p>
                  </div>
                </v-card>
              </v-hover>
            </v-col>

            <!-- 옵션 D: 챕터별 개별 합본 패키지 -->
            <v-col cols="12">
              <v-hover v-slot="{ isHovering, props }">
                <v-card
                  v-bind="props"
                  variant="outlined"
                  class="pa-4 cursor-pointer rounded-lg d-flex align-center transition-all"
                  :style="isHovering ? { borderColor: 'var(--v-theme-primary)', backgroundColor: 'rgba(156, 39, 176, 0.05)' } : {}"
                  @click="exportNovelChaptersZip"
                  :disabled="isExporting"
                >
                  <v-avatar color="teal-lighten-5" class="me-4" rounded="lg">
                    <v-icon icon="mdi-library-books" color="teal" size="28" />
                  </v-avatar>
                  <div class="flex-grow-1">
                    <h4 class="text-subtitle-2 font-weight-bold">챕터별 합본 패키지 (ZIP)</h4>
                    <p class="text-caption text-grey">첫 번째 폴더(챕터) 기준으로 각각 병합된 여러 MD 파일들을 한데 묶어 ZIP으로 추출합니다.</p>
                  </div>
                </v-card>
              </v-hover>
            </v-col>
          </v-row>

          <!-- 로딩 화면 -->
          <div v-if="isExporting" class="d-flex flex-column align-center justify-center py-6 mt-2">
            <v-progress-circular indeterminate color="primary" class="mb-2" />
            <span class="text-caption font-weight-bold text-primary">파일을 압축하고 빌드하는 중...</span>
          </div>
        </v-card-text>

        <v-card-actions class="pt-2">
          <v-spacer />
          <v-btn variant="text" :disabled="isExporting" @click="exportModal = false">취소</v-btn>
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

    <!-- 소설 이름 변경 모달 -->
    <v-dialog v-model="renameNovelModal" max-width="400">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">소설 이름 변경</v-card-title>
        <v-card-text class="pt-0">
          <div class="text-caption text-grey mb-2">새 소설 제목</div>
          <v-text-field
            v-model="renameNovelNameInput"
            variant="outlined"
            placeholder="제목을 입력하세요"
            hide-details
            @keyup.enter="onRenameNovel"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="renameNovelModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="onRenameNovel">변경</v-btn>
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

    <!-- 임시 드롭 파일 저장 모달 -->
    <v-dialog v-model="saveDroppedFileModal" max-width="460">
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2">소설에 원고 저장</v-card-title>
        <v-card-text class="pt-0">
          <p class="text-caption text-grey mb-3">
            드롭된 임시 원고를 현재 소설 목록에 정식으로 추가합니다.
          </p>
          <div class="text-caption text-grey mb-2">원고 파일명</div>
          <v-text-field
            v-model="tempFileName"
            variant="outlined"
            placeholder="파일명 입력"
            hide-details
            class="mb-3"
          />
          
          <div class="text-caption text-grey mb-2">저장 위치 (대상 폴더)</div>
          <v-select
            v-model="targetFolderIdForDroppedFile"
            :items="availableFolders"
            item-title="pathName"
            item-value="id"
            variant="outlined"
            placeholder="폴더 선택"
            hide-details
            class="compact-select"
          />
        </v-card-text>
        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" @click="saveDroppedFileModal = false">취소</v-btn>
          <v-btn color="primary" variant="elevated" @click="executeSaveDroppedFile">저장 완료</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 폴더 임포트 모달 -->
    <v-dialog v-model="folderImportModal" max-width="500" persistent>
      <v-card class="pa-4 rounded-xl">
        <v-card-title class="text-h6 font-weight-bold pb-2 d-flex align-center">
          <v-icon icon="mdi-folder-upload" color="primary" class="me-2" />
          <span>로컬 폴더 임포트</span>
        </v-card-title>
        
        <v-card-text class="pt-0">
          <p class="text-caption text-grey mb-4">
            컴퓨터에 있는 원고 폴더를 통째로 선택하면 하위 폴더 구조와 모든 마크다운(.md) 파일들을 소설에 한 번에 이식합니다.
          </p>
          
          <!-- 임포트 모드 선택 -->
          <div class="text-caption text-grey mb-2">가져오기 방식</div>
          <v-radio-group v-model="folderImportMode" inline class="mb-4" hide-details>
            <v-radio label="새 소설로 생성" value="new" color="primary" />
            <v-radio :disabled="!selectedNovel" label="현재 소설에 추가" value="current" color="primary" />
          </v-radio-group>

          <!-- 파일 업로드 선택 영역 (파일 감지 전까지만 표시) -->
          <div 
            v-if="detectedFiles.length === 0"
            class="d-flex flex-column align-center justify-center border-dashed rounded-lg pa-6 cursor-pointer hover-bg-surface-variant"
            style="border: 2px dashed rgba(156, 39, 176, 0.3) !important; background-color: rgba(156, 39, 176, 0.02);"
            @click="triggerFolderInput"
          >
            <v-icon icon="mdi-folder-open" size="40" color="grey" class="mb-2" />
            <span class="text-body-2 font-weight-bold">임포트할 폴더 선택</span>
            <span class="text-caption text-grey mt-1">폴더 내부의 모든 .md 원고가 대상이 됩니다.</span>
          </div>

          <!-- 숨겨진 파일 선택 Input -->
          <input 
            ref="folderInput"
            type="file"
            webkitdirectory
            directory
            multiple
            style="display: none;"
            @change="onFolderSelected"
          />

          <!-- 감지된 파일 요약 정보 및 재선택 단추 (파일 감지 후 노출) -->
          <v-expand-transition>
            <div v-if="detectedFiles.length > 0" class="mt-2 pa-3 bg-background rounded-lg border">
              <div class="d-flex align-center justify-space-between mb-2">
                <span class="text-caption font-weight-bold text-primary">감지된 마크다운 원고 목록</span>
                <div class="d-flex align-center gap-x-2">
                  <v-chip size="x-small" color="primary" class="font-weight-bold me-2">{{ detectedFiles.length }}개</v-chip>
                  <v-btn size="x-small" color="secondary" variant="outlined" class="font-weight-bold" @click="triggerFolderInput">폴더 재선택</v-btn>
                </div>
              </div>
              <div class="overflow-y-auto max-h-200 text-caption text-grey font-myeongjo">
                <div v-for="(f, i) in detectedFiles.slice(0, 15)" :key="i" class="text-truncate mb-1">
                  📄 {{ f.relativePath }}
                </div>
                <div v-if="detectedFiles.length > 15" class="text-center pt-1 border-t text-grey-darken-1" style="font-size: 10px;">
                  외 {{ detectedFiles.length - 15 }}개의 파일이 더 있습니다.
                </div>
              </div>
            </div>
          </v-expand-transition>
        </v-card-text>

        <v-card-actions class="pt-0">
          <v-spacer />
          <v-btn variant="text" :disabled="isImporting" @click="closeFolderImportModal">취소</v-btn>
          <v-btn 
            color="primary" 
            variant="elevated" 
            :loading="isImporting"
            :disabled="detectedFiles.length === 0"
            @click="executeFolderImport"
          >
            임포트 시작
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-app>
</template>

<script setup>
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import { useDisplay } from 'vuetify'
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
// 모바일에서는 열린 상태로 시작(오버레이 동작), 데스크톱에서는 인증 상태에 따라 결정
const drawer = ref(true)
const historyDrawer = ref(false)
const activeTab = ref('chapters') // 'chapters' 또는 'settings'

// 로그인 성공/로그아웃 시 사이드바 자동 열림/닫힘 제어
watch(() => githubStore.isAuthenticated, (newVal) => {
  drawer.value = newVal
})

// 텍스트 영역 높이 자동 조절 (Autogrow를 통한 스크롤바 우측 이동)
const editorTextarea = ref(null)
const secondaryEditorTextarea = ref(null)

function adjustTextareaHeight() {
  if (editorTextarea.value) {
    editorTextarea.value.style.height = 'auto'
    editorTextarea.value.style.height = editorTextarea.value.scrollHeight + 'px'
  }
}

function adjustSecondaryTextareaHeight() {
  if (secondaryEditorTextarea.value) {
    secondaryEditorTextarea.value.style.height = 'auto'
    secondaryEditorTextarea.value.style.height = secondaryEditorTextarea.value.scrollHeight + 'px'
  }
}

// 원고 스타일 설정을 바꿨을 때도 높이 재조정 필요
watch([() => settingsStore.fontSize, () => settingsStore.lineHeight, () => settingsStore.editorWidth], () => {
  nextTick(adjustTextareaHeight)
  nextTick(adjustSecondaryTextareaHeight)
})

// 소설 생성 바인딩
const selectedNovel = ref(null)
const createNovelModal = ref(false)
const newNovelName = ref('')

// 소설 이름 변경 바인딩
const renameNovelModal = ref(false)
const renameNovelNameInput = ref('')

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

// 소설 변경 시마다 실시간 스토어 노드 갱신 및 카운터 리프레시
watch(selectedNovel, async (newNovel) => {
  if (newNovel) {
    await novelsStore.selectNovel(newNovel)
    activeFile.value = null
    editorContent.value = ''
    activeSecondaryFile.value = null
    secondaryContent.value = ''
    isSecondaryTempFileActive.value = false
  } else {
    novelsStore.nodes = []
  }
  await refreshUnsyncedCount()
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

// 모바일 크기 감지 (Vuetify 브레이크포인트 연동)
const { xs, sm } = useDisplay()
const isMobile = computed(() => xs.value || sm.value)

// 화면 크기 변화에 따른 사이드바 자동 제어
// 모바일 크기로 전환 시 사이드바 열림(오버레이 모드), 데스크톱으로 전환 시 인증 상태이면 열림
watch(isMobile, (newIsMobile) => {
  if (newIsMobile) {
    drawer.value = true  // 모바일에서는 사이드바가 오버레이로 뜨 열림
  } else {
    if (githubStore.isAuthenticated) {
      drawer.value = true
    }
  }
})

// 드래그 앤 드롭 상태 변수
const isDraggingLeft = ref(false)
const isDraggingRight = ref(false)
const isTempFileActive = ref(false)
const tempFileName = ref('')
const isSecondaryTempFileActive = ref(false)
const secondaryTempFileName = ref('')
const saveDroppedFileModal = ref(false)
const targetFolderIdForDroppedFile = ref('')
const droppedFileSource = ref('left') // 'left' 또는 'right'

// 폴더 임포트 상태 변수
const folderImportModal = ref(false)
const folderImportMode = ref('new') // 'new' 또는 'current'
const folderInput = ref(null)
const detectedFiles = ref([])
const isImporting = ref(false)

// 검색 및 치환 상태 변수
const searchQuery = ref('')
const replaceQuery = ref('')
const searchResults = ref([])
const isSearching = ref(false)

// 좌측 로컬 검색/치환 상태
const showLocalSearch = ref(false)
const localSearchQuery = ref('')
const localReplaceQuery = ref('')
const localSearchMatches = ref([])
const localSearchIndex = ref(-1)

// 우측 로컬 검색/치환 상태
const showSecondaryLocalSearch = ref(false)
const secondaryLocalSearchQuery = ref('')
const secondaryLocalReplaceQuery = ref('')
const secondaryLocalSearchMatches = ref([])
const secondaryLocalSearchIndex = ref(-1)

// 듀얼 에디터(이원화창) 상태 변수 추가
const splitMode = ref(false)
const activeSecondaryFile = ref(null)
const secondaryContent = ref('')
const activeSecondaryFileGitPath = ref('')
const isSecondaryDirty = ref(false)
const isSecondarySaveState = ref('saved') // 'saved', 'saving', 'unsaved'
const isLoadingSecondaryFile = ref(false)

// 모바일 크기로 리사이징될 때 분할 화면이 켜져있다면 안전하게 꺼주기
watch(isMobile, (newVal) => {
  if (newVal && splitMode.value) {
    toggleSplitMode()
  }
})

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

// 저장 가능한 폴더 경로 목록 계산 (드롭 파일 및 폴더 임포트용)
const availableFolders = computed(() => {
  if (!selectedNovel.value) return []
  const folders = novelsStore.nodes.filter(n => n.isFolder)
  return folders.map(f => {
    const pathParts = []
    let current = f
    while (current) {
      pathParts.unshift(current.name)
      if (current.parentId === selectedNovel.value.id) break
      current = novelsStore.nodes.find(n => n.id === current.parentId)
    }
    return {
      id: f.id,
      name: f.name,
      isSetting: f.isSetting,
      pathName: pathParts.join(' / ')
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

const textareaStyle = computed(() => {
  const baseColor = (settingsStore.textColor && settingsStore.textColor !== 'default') 
    ? settingsStore.textColor 
    : themeStyles.value.text

  return {
    fontFamily: settingsStore.fontFamily === 'serif' ? "'Nanum Myeongjo', 'Song Myung', serif" : "Inter, Outfit, sans-serif",
    fontSize: `${settingsStore.fontSize}%`,
    lineHeight: settingsStore.lineHeight,
    padding: `${settingsStore.padding}px`,
    paddingBottom: '50px', // 마지막 줄 잘림 방지 및 자연스러운 여백 확보 (50px로 축소)
    color: baseColor,
    transition: 'font-size 0.2s ease, line-height 0.2s ease, color 0.3s ease'
  }
})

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

// 보조 에디터용 저장 상태 계산 프로퍼티
const secondarySaveStatusText = computed(() => {
  if (isSecondarySaveState.value === 'saving') return '로컬 저장 중...'
  if (isSecondarySaveState.value === 'unsaved') return '저장 필요'
  if (isSecondarySaveState.value === 'syncing') return '깃허브 백업 중...'

  if (activeSecondaryFile.value && activeSecondaryFile.value.syncStatus === 'synced') {
    return '클라우드 백업 완료'
  }
  return '기기에 저장됨'
})

const secondarySaveStatusColor = computed(() => {
  if (isSecondarySaveState.value === 'saving') return 'warning'
  if (isSecondarySaveState.value === 'unsaved') return 'info'
  if (isSecondarySaveState.value === 'syncing') return 'secondary'
  if (activeSecondaryFile.value && activeSecondaryFile.value.syncStatus === 'synced') {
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

// 소설 이름 변경 모달 오픈 및 실행
function openRenameNovelModal() {
  if (!selectedNovel.value) return
  renameNovelNameInput.value = selectedNovel.value.name
  renameNovelModal.value = true
}

// 소설 삭제 실행 및 자동 전환 (로컬 + 깃허브 연동 원격 동시 제거 지원)
async function confirmDeleteNovel() {
  if (!selectedNovel.value) return
  
  const name = selectedNovel.value.name
  const isLinked = githubStore.isAuthenticated
  
  // 1단계: 로컬 소설 삭제 여부 확인
  if (!confirm(`🚨 경고: 소설 '${name}'을 완전히 삭제하시겠습니까?\n\n이 소설에 속한 모든 원고 및 설정집이 영구 삭제되며, 이 작업은 취소할 수 없습니다.`)) {
    return
  }
  
  let deleteRemote = false
  
  // 2단계: 깃허브 연동 시 원격 백업본 동시 삭제 확인
  if (isLinked) {
    deleteRemote = confirm(
      `☁️ 깃허브 클라우드 백업본도 함께 삭제하시겠습니까?\n\n` +
      `[확인] ➡️ 깃허브 저장소에서 '${name}' 폴더와 원고를 즉시 완전 삭제합니다.\n` +
      `[취소] ➡️ 로컬에서만 삭제하고, 깃허브 백업본은 보존합니다.`
    )
  }
  
  try {
    // 3단계: 원격 삭제 진행 (실패하더라도 로컬 삭제는 방해받지 않도록 예외 처리 격리)
    let remoteDeletedSuccessfully = false
    if (isLinked && deleteRemote) {
      console.log('[GitHub] 원격 소설 삭제 개시:', name)
      try {
        await githubStore.deleteNovelRemote(name)
        remoteDeletedSuccessfully = true
      } catch (remoteError) {
        console.error('[GitHub] 원격 삭제 실패 (오프라인 등):', remoteError)
        alert(`⚠️ 네트워크 연결이 불안정하여 깃허브 백업본을 삭제하지 못했습니다.\n(로컬 소설 삭제만 먼저 완료합니다. 원격 백업본은 나중에 연결이 복구되었을 때 직접 제거해 주세요.)`)
      }
    }
    
    // 4단계: 로컬 삭제 진행 (네트워크 상태와 무관하게 항상 성공 보장)
    await novelsStore.deleteNovel(selectedNovel.value.id)
    
    if (isLinked && deleteRemote && remoteDeletedSuccessfully) {
      alert(`🎉 소설 '${name}'이 성공적으로 삭제되었습니다. (GitHub 원격 백업본도 함께 소거되었습니다.)`)
    } else {
      alert(`🎉 소설 '${name}'이 로컬에서 성공적으로 삭제되었습니다.`)
    }
    
    // 삭제 후 스토어의 현재 활성화된 소설로 selectedNovel 갱신
    selectedNovel.value = novelsStore.currentNovel
  } catch (e) {
    console.error('소설 삭제 실패:', e)
    alert('🚨 소설 삭제 중 오류가 발생했습니다: ' + e.message)
  }
}

async function onRenameNovel() {
  if (!renameNovelNameInput.value.trim() || !selectedNovel.value) return
  const newName = renameNovelNameInput.value.trim()
  await novelsStore.renameNovel(selectedNovel.value.id, newName)
  
  // 현재 선택된 소설 상태 갱신
  selectedNovel.value = { ...selectedNovel.value, name: newName }
  
  renameNovelModal.value = false
  alert('🎉 소설 제목이 성공적으로 변경되었습니다.')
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

// 양방향 실시간 동기화 (같은 파일이 양쪽에 열려있을 때)
watch(editorContent, (newVal) => {
  if (activeFile.value && activeSecondaryFile.value && activeFile.value.id === activeSecondaryFile.value.id) {
    if (secondaryContent.value !== newVal) {
      secondaryContent.value = newVal
      isSecondaryDirty.value = isDirty.value
      isSecondarySaveState.value = isSaveState.value
      nextTick(adjustSecondaryTextareaHeight)
    }
  }
})

watch(secondaryContent, (newVal) => {
  if (activeFile.value && activeSecondaryFile.value && activeFile.value.id === activeSecondaryFile.value.id) {
    if (editorContent.value !== newVal) {
      editorContent.value = newVal
      isDirty.value = isSecondaryDirty.value
      isSaveState.value = isSecondarySaveState.value
      nextTick(adjustTextareaHeight)
    }
  }
})

// 원고 내용 타이핑 변경 시 실시간 높이 조절
watch(editorContent, () => {
  nextTick(adjustTextareaHeight)
})

watch(secondaryContent, () => {
  nextTick(adjustSecondaryTextareaHeight)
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

// 깃허브 백업 (Commit & Push - 현재 소설 내 변경된 모든 파일 일괄 동기화 및 유령 파일 정리)
async function onCommitPush() {
  if (!selectedNovel.value) return
  
  const currentNovelName = selectedNovel.value.name

  // 현재 작성 중인 파일이 있다면 우선 로컬에 저장
  if (activeFile.value && isDirty.value) {
    await saveFileLocal()
  }

  // 💡 디스크(IndexedDB) 기준 최신 미동기 파일 리스트 조회
  const allDbNodes = await localStore.getAllNodes()
  const currentNovelNodes = allDbNodes.filter(n => n.novelId === selectedNovel.value.id)
  const unsyncedFiles = currentNovelNodes.filter(n => !n.isFolder && n.syncStatus !== 'synced')

  isSyncing.value = true
  isSaveState.value = 'syncing'

  try {
    const commitMessage = backupCommitMessage.value.trim() || `원고 일괄 업데이트 - ${new Date().toLocaleString()}`
    
    // ==========================================
    // 💡 [원격 프루닝 - Remote Pruning] 도입
    // 소설명, 폴더명, 파일명 변경 혹은 노드 삭제로 인해 원격에 남은 유령 파일 정리
    // ==========================================
    console.log('[Backup] 원격 트리 정비 및 프루닝 개시...')
    const rawTree = await githubStore.fetchNovelTree(currentNovelName)
    const remoteFiles = rawTree.filter(node => node.type === 'blob')
    
    // 로컬에 현재 실제로 살아있는 파일들의 최신 깃 경로 목록 구축
    const localActivePaths = new Set()
    const localFiles = currentNovelNodes.filter(n => !n.isFolder)
    localFiles.forEach(file => {
      try {
        const gitPath = novelsStore.calculateGitPath(file.id)
        localActivePaths.add(gitPath)
      } catch (err) {
        console.error('로컬 경로 연산 누락:', err)
      }
    })
    
    // 원격에만 있고 로컬 활성 경로에는 없는 유령 파일(이름 변경 전 잔해 혹은 삭제본) 추출
    const ghostFiles = remoteFiles.filter(rFile => !localActivePaths.has(rFile.path))
    
    if (ghostFiles.length > 0) {
      console.log(`[Backup] 유령 파일 ${ghostFiles.length}개 감지. 원격 정리 시작...`)
      for (const ghost of ghostFiles) {
        try {
          await githubStore.deleteFile(ghost.path, ghost.sha, `소설명/파일명 변경에 따른 잔해 정비: ${ghost.path}`)
        } catch (delErr) {
          console.error(`[Backup] 유령 파일 제거 실패 (${ghost.path}):`, delErr)
        }
      }
    }

    // 순차적으로 미동기 파일들 업로드
    if (unsyncedFiles.length > 0) {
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

    alert(`🎉 깃허브 백업 및 동기화가 완료되었습니다!\n- 업로드 완료: ${unsyncedFiles.length}개 파일\n- 유령 잔해 소거: ${ghostFiles.length}개 파일`)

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

  // 좌측 메인 에디터에 삭제 대상 파일이 열려있으면 해제
  if (activeFile.value && activeFile.value.id === targetNodeToDelete.value.id) {
    activeFile.value = null
    editorContent.value = ''
  }

  // 우측 보조 에디터에 삭제 대상 파일이 열려있으면 해제
  if (activeSecondaryFile.value && activeSecondaryFile.value.id === targetNodeToDelete.value.id) {
    activeSecondaryFile.value = null
    secondaryContent.value = ''
    isSecondaryTempFileActive.value = false
  }

  deleteNodeModal.value = false
}

// 노드 위치 이동 처리
async function onMoveNode({ nodeId, newParentId }) {
  const success = await novelsStore.moveNode(nodeId, newParentId)
  if (success) {
    // 이동한 파일이 현재 메인 에디터나 보조 에디터에 열려있는 파일이라면 Git Path 재계산
    if (activeFile.value && activeFile.value.id === nodeId) {
      activeFileGitPath.value = novelsStore.calculateGitPath(nodeId)
    }
    if (activeSecondaryFile.value && activeSecondaryFile.value.id === nodeId) {
      activeSecondaryFileGitPath.value = novelsStore.calculateGitPath(nodeId)
    }
    
    // 동기화 대기 카운터 즉시 리프레시
    await refreshUnsyncedCount()
  }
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

// === 듀얼 에디터(보조 에디터) 동작 제어 함수군 ===

// 보조 에디터 파일 선택 처리
async function onSelectFileSecondary(file) {
  // 이미 우측 창에 수정 중인 내용이 있다면 저장 여부 확인
  if (activeSecondaryFile.value && isSecondaryDirty.value) {
    if (confirm('우측 창에 저장되지 않은 원고가 있습니다. 저장하시겠습니까?')) {
      await saveSecondaryFileLocal()
    } else {
      isSecondaryDirty.value = false
    }
  }
  
  splitMode.value = true
  await loadSecondaryFileContent(file)
}

// 보조 에디터 파일 로드
async function loadSecondaryFileContent(file) {
  isLoadingSecondaryFile.value = true
  activeSecondaryFile.value = file
  activeSecondaryFileGitPath.value = novelsStore.calculateGitPath(file.id)

  let localData = await localStore.getNode(file.id)
  if (localData && localData.syncStatus === 'remote_newer') {
    try {
      const remoteContent = await githubStore.getFileContentAtCommit(activeSecondaryFileGitPath.value)
      localData.content = remoteContent
      localData.syncStatus = 'synced'
      await localStore.saveNode(localData)
    } catch (e) {
      alert('🚨 네트워크 오류로 클라우드 원고를 불러올 수 없습니다. 안전을 위해 빈 에디터 진입을 차단합니다.')
      activeSecondaryFile.value = null
      isLoadingSecondaryFile.value = false
      return
    }
  }

  secondaryContent.value = localData ? (localData.content || '') : ''
  isSecondaryDirty.value = false
  isSecondarySaveState.value = 'saved'
  isLoadingSecondaryFile.value = false

  // 보조 에디터 높이 조절
  nextTick(adjustSecondaryTextareaHeight)
}

// 보조 에디터 타이핑 및 단축키 제어
function onSecondaryEditorInput() {
  isSecondaryDirty.value = true
  isSecondarySaveState.value = 'unsaved'
}

function handleSecondaryKeyDown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    saveSecondaryFileLocal()
  }
}

// 보조 에디터 로컬 저장
async function saveSecondaryFileLocal() {
  if (!activeSecondaryFile.value) return
  isSecondarySaveState.value = 'saving'

  // 백업용 로컬 백업 세션 생성
  await createLocalBackup(activeSecondaryFile.value.id, secondaryContent.value)

  const updatedNode = {
    ...activeSecondaryFile.value,
    content: secondaryContent.value,
    localModified: Date.now(),
    syncStatus: 'local_unsynced'
  }

  await localStore.saveNode(updatedNode)

  const idx = novelsStore.nodes.findIndex(n => n.id === updatedNode.id)
  if (idx !== -1) {
    novelsStore.nodes[idx] = updatedNode
  }

  activeSecondaryFile.value = updatedNode
  isSecondaryDirty.value = false

  // 로컬 저장 완료 후 카운터 즉시 갱신
  await refreshUnsyncedCount()

  setTimeout(() => {
    isSecondarySaveState.value = 'saved'
  }, 500)
}

// 분할 화면 토글 및 안전 닫기
async function toggleSplitMode() {
  if (splitMode.value) {
    // 끄는 경우: 우측 창에 임시 파일이 열려있거나 수정 사항이 있으면 방어막 작동
    if (isSecondaryTempFileActive.value) {
      if (!confirm('우측 임시 원고 보기를 닫으시겠습니까? 저장하지 않은 내용은 사라집니다.')) {
        return
      }
      isSecondaryTempFileActive.value = false
      secondaryTempFileName.value = ''
      secondaryContent.value = ''
    } else if (activeSecondaryFile.value && isSecondaryDirty.value) {
      if (confirm('우측 창에 저장되지 않은 원고가 있습니다. 저장하고 닫으시겠습니까?')) {
        await saveSecondaryFileLocal()
      } else {
        isSecondaryDirty.value = false
      }
    }
    splitMode.value = false
    activeSecondaryFile.value = null
    secondaryContent.value = ''
  } else {
    // 켜는 경우
    splitMode.value = true
    if (activeFile.value) {
      await loadSecondaryFileContent(activeFile.value)
    }
  }
}

// 메인 에디터 닫기 및 안전 장치
async function closeMainEditor() {
  if (isTempFileActive.value) {
    if (confirm('임시 원고 보기를 닫으시겠습니까? 저장하지 않은 내용은 사라집니다.')) {
      isTempFileActive.value = false
      tempFileName.value = ''
      editorContent.value = ''
    }
    return
  }

  if (activeFile.value && isDirty.value) {
    if (confirm('작성 중인 원고에 저장하지 않은 변경 사항이 있습니다. 저장하고 닫으시겠습니까?')) {
      await saveFileLocal()
    } else {
      isDirty.value = false
    }
  }
  activeFile.value = null
  editorContent.value = ''
}

// === 드래그 앤 드롭 외부 파일 핸들러 (좌측 창) ===
function onDragOverLeft(e) {
  e.preventDefault()
  if (!isMobile.value && selectedNovel.value) {
    isDraggingLeft.value = true
  }
}

function onDragLeaveLeft() {
  isDraggingLeft.value = false
}

async function onDropLeft(e) {
  e.preventDefault()
  isDraggingLeft.value = false

  if (isMobile.value || !selectedNovel.value) return

  const files = e.dataTransfer.files
  if (files.length > 0) {
    const file = files[0]
    if (file.name.endsWith('.md')) {
      if (activeFile.value && isDirty.value) {
        if (confirm('메인 창에 작성 중인 원고가 있습니다. 저장하시겠습니까?')) {
          await saveFileLocal()
        } else {
          isDirty.value = false
        }
      }

      const reader = new FileReader()
      reader.onload = (event) => {
        isTempFileActive.value = true
        tempFileName.value = file.name.replace('.md', '')
        editorContent.value = event.target.result
        activeFile.value = null
        
        nextTick(adjustTextareaHeight)
      }
      reader.readAsText(file)
    } else {
      alert('⚠️ .md 형식의 마크다운 파일만 드롭할 수 있습니다.')
    }
  }
}

// === 드래그 앤 드롭 외부 파일 핸들러 (우측 창) ===
function onDragOverRight(e) {
  e.preventDefault()
  if (!isMobile.value && selectedNovel.value) {
    isDraggingRight.value = true
  }
}

function onDragLeaveRight() {
  isDraggingRight.value = false
}

async function onDropRight(e) {
  e.preventDefault()
  isDraggingRight.value = false

  if (isMobile.value || !selectedNovel.value) return

  const files = e.dataTransfer.files
  if (files.length > 0) {
    const file = files[0]
    if (file.name.endsWith('.md')) {
      if (activeSecondaryFile.value && isSecondaryDirty.value) {
        if (confirm('우측 창에 작성 중인 원고가 있습니다. 저장하시겠습니까?')) {
          await saveSecondaryFileLocal()
        } else {
          isSecondaryDirty.value = false
        }
      }

      const reader = new FileReader()
      reader.onload = (event) => {
        isSecondaryTempFileActive.value = true
        secondaryTempFileName.value = file.name.replace('.md', '')
        secondaryContent.value = event.target.result
        activeSecondaryFile.value = null
        
        splitMode.value = true
        nextTick(adjustSecondaryTextareaHeight)
      }
      reader.readAsText(file)
    } else {
      alert('⚠️ .md 형식의 마크다운 파일만 드롭할 수 있습니다.')
    }
  }
}

// 임시 드롭 파일 저장 모달 오픈
function openSaveDroppedFileModal(source) {
  if (!selectedNovel.value) return
  
  droppedFileSource.value = source
  tempFileName.value = source === 'left' ? tempFileName.value : secondaryTempFileName.value
  
  const chaptersFolder = novelsStore.nodes.find(
    n => n.parentId === selectedNovel.value.id && n.name === 'Chapters'
  )
  targetFolderIdForDroppedFile.value = chaptersFolder ? chaptersFolder.id : ''
  
  saveDroppedFileModal.value = true
}

// 실제 저장 실행
async function executeSaveDroppedFile() {
  if (!tempFileName.value.trim() || !targetFolderIdForDroppedFile.value) {
    alert('파일명과 저장할 위치를 지정해 주세요.')
    return
  }

  const name = tempFileName.value.trim()
  const parentFolder = novelsStore.nodes.find(n => n.id === targetFolderIdForDroppedFile.value)
  if (!parentFolder) {
    alert('올바른 저장 위치가 아닙니다.')
    return
  }
  
  const isLeft = droppedFileSource.value === 'left'
  const contentToSave = isLeft ? editorContent.value : secondaryContent.value

  const newNode = await novelsStore.createNode(
    name,
    parentFolder.id,
    false,
    parentFolder.isSetting,
    contentToSave
  )

  if (newNode) {
    if (isLeft) {
      isTempFileActive.value = false
      activeFile.value = newNode
      activeFileGitPath.value = novelsStore.calculateGitPath(newNode.id)
      isDirty.value = false
      isSaveState.value = 'saved'
    } else {
      isSecondaryTempFileActive.value = false
      activeSecondaryFile.value = newNode
      activeSecondaryFileGitPath.value = novelsStore.calculateGitPath(newNode.id)
      isSecondaryDirty.value = false
      isSecondarySaveState.value = 'saved'
    }
    
    saveDroppedFileModal.value = false
    await refreshUnsyncedCount()
    
    alert(`🎉 '${name}.md' 파일이 성공적으로 소설에 추가되었습니다!`)
  }
}

// === 폴더 임포트 제어 함수군 ===

function openFolderImportModal() {
  detectedFiles.value = []
  folderImportMode.value = selectedNovel.value ? 'current' : 'new'
  folderImportModal.value = true
}

function closeFolderImportModal() {
  if (isImporting.value) return
  folderImportModal.value = false
  detectedFiles.value = []
}

function triggerFolderInput() {
  if (folderInput.value) {
    folderInput.value.click()
  }
}

function onFolderSelected(e) {
  const files = e.target.files
  if (!files || files.length === 0) return

  // .md 파일만 필터링해서 감지 목록 빌드
  const mdFiles = Array.from(files).filter(f => f.name.endsWith('.md'))
  detectedFiles.value = mdFiles.map(f => ({
    file: f,
    relativePath: f.webkitRelativePath
  }))

  if (mdFiles.length === 0) {
    alert('⚠️ 선택한 폴더 내에 마크다운(.md) 원고 파일이 존재하지 않습니다.')
  }
}

async function executeFolderImport() {
  if (detectedFiles.value.length === 0) return
  isImporting.value = true

  try {
    const fileList = detectedFiles.value.map(df => df.file)
    await importFolderStructure(fileList, folderImportMode.value)
    
    alert(`🎉 총 ${fileList.length}개의 마크다운 원고가 성공적으로 임포트되었습니다!`)
    folderImportModal.value = false
  } catch (e) {
    console.error('폴더 임포트 실패:', e)
    alert('🚨 폴더 임포트 진행 중 오류가 발생했습니다: ' + e.message)
  } finally {
    isImporting.value = false
    detectedFiles.value = []
  }
}

// 폴더 구조 분석 및 노드 일괄 자동 생성 (재귀/캐싱 알고리즘)
async function importFolderStructure(fileList, importMode) {
  if (fileList.length === 0) return

  // 첫 번째 파일의 상대 경로에서 최상위 폴더명 추출
  const firstPath = fileList[0].webkitRelativePath
  const pathSegments = firstPath.split('/')
  const topFolderName = pathSegments[0]

  let targetNovel = null
  let rootParentId = null
  const isSetting = activeTab.value === 'settings' // 현재 활성화된 탭 기준

  if (importMode === 'new') {
    // 1. 새 소설 생성
    targetNovel = await novelsStore.createNovel(topFolderName)
    await novelsStore.selectNovel(targetNovel)
    const chaptersFolder = novelsStore.nodes.find(
      n => n.parentId === targetNovel.id && n.name === 'Chapters'
    )
    rootParentId = chaptersFolder ? chaptersFolder.id : targetNovel.id
  } else {
    // 2. 현재 소설에 추가
    if (!selectedNovel.value) {
      alert('선택된 소설이 없습니다.')
      return
    }
    targetNovel = selectedNovel.value
    const chaptersFolder = novelsStore.nodes.find(
      n => n.parentId === targetNovel.id && n.name === (isSetting ? 'Settings' : 'Chapters')
    )
    
    // 현재 소설에 추가 시에는 업로드된 최상위 폴더 노드를 하나 생성해 그 하위에 이식
    const newTopFolder = await novelsStore.createNode(
      topFolderName,
      chaptersFolder ? chaptersFolder.id : targetNovel.id,
      true, // isFolder = true
      isSetting
    )
    rootParentId = newTopFolder.id
  }

  // 폴더 노드 중복 생성 방지를 위한 캐시 맵
  const folderCache = {}

  for (const file of fileList) {
    const relativePath = file.webkitRelativePath
    const parts = relativePath.split('/')
    
    // 최상위 폴더명 제거
    parts.shift() 

    let currentParentId = rootParentId
    let accumulatedPath = ''

    // 중간 경로 폴더 노드들 순차 빌드
    for (let i = 0; i < parts.length - 1; i++) {
      const folderName = parts[i]
      accumulatedPath = accumulatedPath ? `${accumulatedPath}/${folderName}` : folderName

      if (!folderCache[accumulatedPath]) {
        const newFolder = await novelsStore.createNode(
          folderName,
          currentParentId,
          true, // isFolder = true
          isSetting
        )
        folderCache[accumulatedPath] = newFolder.id
      }
      currentParentId = folderCache[accumulatedPath]
    }

    // 최종 파일 생성 및 내용 기입
    const fileName = parts[parts.length - 1]
    const fileContent = await readFileAsText(file)

    await novelsStore.createNode(
      fileName,
      currentParentId,
      false, // isFolder = false
      isSetting,
      fileContent
    )
  }

  // 소설 상태 리프레시 및 동기화 카운트 갱신
  selectedNovel.value = targetNovel
  await novelsStore.selectNovel(targetNovel)
  await refreshUnsyncedCount()
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = (e) => reject(e)
    reader.readAsText(file)
  })
}

// === 전체 검색 및 치환 기능군 ===

// 전체 본문 검색 실행
async function performSearch() {
  const query = searchQuery.value.trim()
  if (!query) {
    searchResults.value = []
    return
  }

  isSearching.value = true
  searchResults.value = []

  try {
    const results = []
    // 폴더가 아닌 실제 파일들만 추출
    const files = novelsStore.nodes.filter(n => !n.isFolder)

    for (const file of files) {
      const content = file.content || ''
      let index = content.indexOf(query)

      while (index !== -1) {
        // 앞뒤로 한 줄 범위의 텍스트 추출 (스니펫)
        const startLine = content.lastIndexOf('\n', index) + 1
        let endLine = content.indexOf('\n', index)
        if (endLine === -1) endLine = content.length

        const lineContent = content.substring(startLine, endLine)
        const gitPath = novelsStore.calculateGitPath(file.id)

        results.push({
          file: file,
          index: index,
          length: query.length,
          lineContent: lineContent,
          gitPath: gitPath.replace(`${selectedNovel.value.name}/`, '') // 소설명 제외
        })

        index = content.indexOf(query, index + 1)
      }
    }
    searchResults.value = results
  } catch (e) {
    console.error('검색 오류:', e)
  } finally {
    isSearching.value = false
  }
}

function clearSearch() {
  searchQuery.value = ''
  searchResults.value = []
}

// 검색어 하이라이팅 헬퍼 (XSS 방어 처리 후 mark 태그 주입)
function highlightKeyword(text, keyword) {
  if (!text || !keyword) return text
  const escapedText = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  
  const regex = new RegExp(`(${keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi')
  return escapedText.replace(regex, '<mark style="background-color: rgba(156, 39, 176, 0.3); color: inherit; padding: 0 2px; border-radius: 2px;">$1</mark>')
}

// 검색 결과 클릭 시 에디터 로딩 및 특정 단어로 스크롤/포커싱
async function goToSearchResult(result) {
  // 1. 해당 파일 로드 (수정 중 방어막 작동)
  await onSelectFile(result.file)

  // 2. 에디터 렌더링 대기 후 포커스 및 스크롤 처리
  // vue의 nextTick을 내부적으로 dynamic import 혹은 직접 실행
  const { nextTick } = await import('vue')
  nextTick(() => {
    if (editorTextarea.value) {
      const textarea = editorTextarea.value
      textarea.focus()
      
      // 선택 영역 지정 (블록 씌우기)
      textarea.setSelectionRange(result.index, result.index + result.length)

      // 해당 캐럿 위치로 강제 스크롤
      const textBefore = editorContent.value.substring(0, result.index)
      const linesBefore = textBefore.split('\n').length
      const approxLineHeight = 24 * (settingsStore.lineHeight || 1.8)
      
      // 스크롤 상위 div (pa-6 d-flex justify-center overflow-y-auto)를 찾음
      const scrollContainer = textarea.closest('.overflow-y-auto')
      if (scrollContainer) {
        // 대략적인 위치 계산 후 이동 (5줄 위로 올려서 가독성 제공)
        scrollContainer.scrollTop = Math.max(0, (linesBefore - 5) * approxLineHeight)
      }
    }
  })
}

// 소설 전체 일괄 치환 실행
async function executeReplaceAll() {
  const query = searchQuery.value.trim()
  const replace = replaceQuery.value
  
  if (!query) return
  if (searchResults.value.length === 0) {
    alert('치환할 검색 결과가 없습니다.')
    return
  }

  if (!confirm(`⚠️ 정말로 소설 전체에서 '${query}' 단어를 '${replace}' 단어로 일괄 치환하시겠습니까?\n(총 ${searchResults.value.length}군데 수정 예정)`)) {
    return
  }

  isSearching.value = true

  try {
    // 검색 결과가 있는 고유 파일 노드 목록 추출
    const fileIds = [...new Set(searchResults.value.map(r => r.file.id))]
    let totalUpdatedCount = 0

    for (const fileId of fileIds) {
      const dbNode = await localStore.getNode(fileId)
      if (dbNode && dbNode.content) {
        // 단어 치환
        const originalContent = dbNode.content
        const updatedContent = originalContent.replaceAll(query, replace)

        if (originalContent !== updatedContent) {
          dbNode.content = updatedContent
          dbNode.localModified = Date.now()
          dbNode.syncStatus = 'local_unsynced'

          // DB 저장
          await localStore.saveNode(dbNode)

          // 스토어 메모리 갱신
          const idx = novelsStore.nodes.findIndex(n => n.id === fileId)
          if (idx !== -1) {
            novelsStore.nodes.splice(idx, 1, { ...dbNode })
          }

          // 만약 현재 열려있는 메인/보조 에디터 파일이라면 내용 업데이트
          if (activeFile.value && activeFile.value.id === fileId) {
            editorContent.value = updatedContent
            isDirty.value = false
          }
          if (activeSecondaryFile.value && activeSecondaryFile.value.id === fileId) {
            secondaryContent.value = updatedContent
            isSecondaryDirty.value = false
          }

          totalUpdatedCount++
        }
      }
    }

    alert(`🎉 총 ${totalUpdatedCount}개의 파일에서 일괄 치환이 완료되었습니다!`)
    
    // 검색 결과 리프레시
    await performSearch()
    await refreshUnsyncedCount()
  } catch (e) {
    console.error('일괄 치환 실패:', e)
    alert('🚨 일괄 치환 중 오류가 발생했습니다: ' + e.message)
  } finally {
    isSearching.value = false
  }
}

// === 파일 내 단일 로컬 검색 및 치환 기능군 ===

function toggleLocalSearch(source) {
  if (source === 'left') {
    showLocalSearch.value = !showLocalSearch.value
    if (showLocalSearch.value) {
      localSearchQuery.value = ''
      localSearchMatches.value = []
      localSearchIndex.value = -1
    }
  } else {
    showSecondaryLocalSearch.value = !showSecondaryLocalSearch.value
    if (showSecondaryLocalSearch.value) {
      secondaryLocalSearchQuery.value = ''
      secondaryLocalSearchMatches.value = []
      secondaryLocalSearchIndex.value = -1
    }
  }
}

function onLocalSearchInput(source) {
  if (source === 'left') {
    const query = localSearchQuery.value
    if (!query) {
      localSearchMatches.value = []
      localSearchIndex.value = -1
      return
    }
    
    const content_text = editorContent.value || ''
    const matches = []
    let index = content_text.indexOf(query)
    while (index !== -1) {
      matches.push(index)
      index = content_text.indexOf(query, index + 1)
    }
    localSearchMatches.value = matches
    localSearchIndex.value = matches.length > 0 ? 0 : -1
  } else {
    const query = secondaryLocalSearchQuery.value
    if (!query) {
      secondaryLocalSearchMatches.value = []
      secondaryLocalSearchIndex.value = -1
      return
    }
    
    const content_text = secondaryContent.value || ''
    const matches = []
    let index = content_text.indexOf(query)
    while (index !== -1) {
      matches.push(index)
      index = content_text.indexOf(query, index + 1)
    }
    secondaryLocalSearchMatches.value = matches
    secondaryLocalSearchIndex.value = matches.length > 0 ? 0 : -1
  }
}

function highlightLocalMatch(source) {
  const isLeft = source === 'left'
  const textarea = isLeft ? editorTextarea.value : secondaryEditorTextarea.value
  const matches = isLeft ? localSearchMatches.value : secondaryLocalSearchMatches.value
  const idx = isLeft ? localSearchIndex.value : secondaryLocalSearchIndex.value
  const query = isLeft ? localSearchQuery.value : secondaryLocalSearchQuery.value
  const content_text = isLeft ? editorContent.value : secondaryContent.value

  if (!textarea || matches.length === 0 || idx === -1) return

  const targetIndex = matches[idx]
  textarea.focus()
  textarea.setSelectionRange(targetIndex, targetIndex + query.length)

  const textBefore = content_text.substring(0, targetIndex)
  const linesBefore = textBefore.split('\n').length
  const approxLineHeight = 24 * (settingsStore.lineHeight || 1.8)

  const scrollContainer = textarea.closest('.overflow-y-auto')
  if (scrollContainer) {
    scrollContainer.scrollTop = Math.max(0, (linesBefore - 5) * approxLineHeight)
  }
}

function findNextMatch(source) {
  if (source === 'left') {
    if (localSearchMatches.value.length === 0) return
    localSearchIndex.value = (localSearchIndex.value + 1) % localSearchMatches.value.length
    highlightLocalMatch('left')
  } else {
    if (secondaryLocalSearchMatches.value.length === 0) return
    secondaryLocalSearchIndex.value = (secondaryLocalSearchIndex.value + 1) % secondaryLocalSearchMatches.value.length
    highlightLocalMatch('right')
  }
}

function findPrevMatch(source) {
  if (source === 'left') {
    if (localSearchMatches.value.length === 0) return
    localSearchIndex.value = (localSearchIndex.value - 1 + localSearchMatches.value.length) % localSearchMatches.value.length
    highlightLocalMatch('left')
  } else {
    if (secondaryLocalSearchMatches.value.length === 0) return
    secondaryLocalSearchIndex.value = (secondaryLocalSearchIndex.value - 1 + secondaryLocalSearchMatches.value.length) % secondaryLocalSearchMatches.value.length
    highlightLocalMatch('right')
  }
}

function replaceCurrentMatch(source) {
  if (source === 'left') {
    const idx = localSearchIndex.value
    const matches = localSearchMatches.value
    const query = localSearchQuery.value
    const replace = localReplaceQuery.value

    if (idx === -1 || matches.length === 0) return

    const start = matches[idx]
    const before = editorContent.value.substring(0, start)
    const after = editorContent.value.substring(start + query.length)
    
    editorContent.value = before + replace + after
    isDirty.value = true
    onLocalSearchInput('left')
  } else {
    const idx = secondaryLocalSearchIndex.value
    const matches = secondaryLocalSearchMatches.value
    const query = secondaryLocalSearchQuery.value
    const replace = secondaryLocalReplaceQuery.value

    if (idx === -1 || matches.length === 0) return

    const start = matches[idx]
    const before = secondaryContent.value.substring(0, start)
    const after = secondaryContent.value.substring(start + query.length)
    
    secondaryContent.value = before + replace + after
    isSecondaryDirty.value = true
    onLocalSearchInput('right')
  }
}

function replaceAllLocalMatches(source) {
  if (source === 'left') {
    const query = localSearchQuery.value
    const replace = localReplaceQuery.value

    if (!query) return
    if (localSearchMatches.value.length === 0) return

    if (!confirm(`현재 파일 내의 모든 '${query}' 단어를 '${replace}' 단어로 일괄 치환하시겠습니까?`)) {
      return
    }

    editorContent.value = editorContent.value.replaceAll(query, replace)
    isDirty.value = true
    onLocalSearchInput('left')
  } else {
    const query = secondaryLocalSearchQuery.value
    const replace = secondaryLocalReplaceQuery.value

    if (!query) return
    if (secondaryLocalSearchMatches.value.length === 0) return

    if (!confirm(`현재 보조 창 파일 내의 모든 '${query}' 단어를 '${replace}' 단어로 일괄 치환하시겠습니까?`)) {
      return
    }

    secondaryContent.value = secondaryContent.value.replaceAll(query, replace)
    isSecondaryDirty.value = true
    onLocalSearchInput('right')
  }
}

// === 소설 가져오기 (Pull / Fetch) 기능군 ===
const pullModal = ref(false)
const isFetchingRemote = ref(false)
const isPulling = ref(false)
const remoteNovels = ref([])
const pullProgressMax = ref(0)
const pullProgressCurrent = ref(0)
const pullCurrentFileName = ref('')

// Git Blob SHA-1 해시 계산 함수 (원격과 로컬 파일 내용 동일성 비교용)
async function calculateGitBlobSha(text) {
  const encoder = new TextEncoder()
  const textBytes = encoder.encode(text || '')
  const header = `blob ${textBytes.length}\0`
  const headerBytes = encoder.encode(header)
  
  const blobBytes = new Uint8Array(headerBytes.length + textBytes.length)
  blobBytes.set(headerBytes, 0)
  blobBytes.set(textBytes, headerBytes.length)
  
  const hashBuffer = await crypto.subtle.digest('SHA-1', blobBytes)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// 로컬 소설과 원격 소설의 내용 일치 여부 검사 함수
async function checkNovelSyncStatus(novelName, rawTree) {
  // 1. 동일 이름의 로컬 소설 찾기
  const localNovel = novelsStore.novels.find(n => n.name === novelName)
  if (!localNovel) return 'new' // 로컬에 없는 신규 소설
  
  try {
    const localNodes = await localStore.getAllNodes()
    const thisNovelNodes = localNodes.filter(n => n.novelId === localNovel.id)
    
    const remoteFiles = rawTree.filter(node => node.type === 'blob')
    const localFiles = thisNovelNodes.filter(node => !node.isFolder)
    
    // 파일 개수가 다르면 불일치
    if (remoteFiles.length !== localFiles.length) return 'different'
    
    // 원격 경로 ➡️ 로컬 노드 매핑 사전 구축
    const nodeMap = new Map()
    thisNovelNodes.forEach(node => nodeMap.set(node.id, node))
    
    // 로컬 노드의 상대 경로 계산 헬퍼
    function getLocalNodePath(node) {
      const pathSegments = []
      let current = node
      while (current) {
        pathSegments.unshift(current.name)
        current = current.parentId ? nodeMap.get(current.parentId) : null
      }
      return `${novelName}/${pathSegments.join('/')}`
    }
    
    // 각 원격 파일과 로컬 파일 대조
    for (const remoteFile of remoteFiles) {
      // 경로가 일치하는 로컬 노드 검색
      const matchingLocalNode = localFiles.find(node => getLocalNodePath(node) === remoteFile.path)
      if (!matchingLocalNode) return 'different'
      
      // 내용 SHA 비교
      const localSha = await calculateGitBlobSha(matchingLocalNode.content || '')
      if (localSha !== remoteFile.sha) {
        return 'different' // 해시가 다르면 내용이 변경된 것
      }
    }
    
    return 'synced' // 모든 파일의 경로와 내용이 완벽히 일치함
  } catch (e) {
    console.error('[Sync Check] 일치성 검사 실패:', e)
    return 'different'
  }
}

// 원격 소설들의 동기화 상태 맵 (화면 표시용)
const remoteNovelsStatus = ref({})

// 클라우드 소설 목록 탐색 (Fetch) 시 각 소설의 상태도 함께 조회
// === 일괄 소설 가져오기 (Bulk Pull) 관련 변수 및 함수 ===
const selectedRemoteNovels = ref([])

// 전체 선택 토글 함수
function toggleSelectAllRemoteNovels() {
  if (selectedRemoteNovels.value.length === remoteNovels.value.length) {
    selectedRemoteNovels.value = []
  } else {
    selectedRemoteNovels.value = [...remoteNovels.value]
  }
}

// 일괄 소설 가져오기 (Bulk Pull 실행)
async function pullSelectedNovels() {
  if (selectedRemoteNovels.value.length === 0) return
  
  const count = selectedRemoteNovels.value.length
  if (!confirm(`선택한 ${count}개의 소설을 클라우드로부터 일괄 동기화하시겠습니까?\n(이미 최신 상태인 소설은 자동으로 건너뜁니다.)`)) {
    return
  }
  
  isPulling.value = true
  pullProgressCurrent.value = 0
  pullProgressMax.value = 0
  
  try {
    let successCount = 0
    
    for (let i = 0; i < count; i++) {
      const name = selectedRemoteNovels.value[i]
      pullCurrentFileName.value = `[${i + 1}/${count}] '${name}' 분석 중...`
      
      // 개별 pullNovelFromGithub 함수 호출 (일괄 처리용 인자 true 전달하여 알림/confirm 창 스킵)
      const success = await pullNovelFromGithubInternal(name, true)
      if (success) successCount++
    }
    
    alert(`🎉 총 ${count}개 중 ${successCount}개 소설의 동기화 처리가 모두 완료되었습니다!`)
    pullModal.value = false
    selectedRemoteNovels.value = []
  } catch (err) {
    console.error('일괄 가져오기 중 오류 발생:', err)
    alert('🚨 일괄 가져오기 진행 중 오류가 발생했습니다: ' + err.message)
  } finally {
    isPulling.value = false
  }
}

// pullNovelFromGithub 함수의 내부 일괄처리 겸용 코어 함수
async function pullNovelFromGithubInternal(novelName, isBulk = false) {
  try {
    const rawTree = await githubStore.fetchNovelTree(novelName)
    const currentStatus = await checkNovelSyncStatus(novelName, rawTree)
    
    if (currentStatus === 'synced') {
      if (!isBulk) {
        alert(`ℹ️ '${novelName}' 소설은 이미 클라우드와 로컬의 내용이 100% 일치하는 최신 상태입니다.`);
      }
      return true
    }
    
    const existingNovel = novelsStore.novels.find(n => n.name === novelName)
    let newNovel;
    const pathMap = new Map()
    
    if (!existingNovel) {
      // 신규 가져오기
      newNovel = await novelsStore.createNovel(novelName)
      const newNovelNodes = novelsStore.nodes.filter(n => n.novelId === newNovel.id)
      const localChaptersNode = newNovelNodes.find(n => n.name === 'Chapters' && n.isFolder)
      const localSettingsNode = newNovelNodes.find(n => n.name === 'Settings' && n.isFolder)
      
      pathMap.set(novelName, newNovel.id)
      if (localChaptersNode) pathMap.set(`${novelName}/Chapters`, localChaptersNode.id)
      if (localSettingsNode) pathMap.set(`${novelName}/Settings`, localSettingsNode.id)
      
      const filesToDownload = rawTree.filter(node => node.type === 'blob')
      pullProgressMax.value = filesToDownload.length
      pullProgressCurrent.value = 0
      
      const sortedTree = [...rawTree].sort((a, b) => a.path.split('/').length - b.path.split('/').length)
      
      for (const node of sortedTree) {
        const pathParts = node.path.split('/')
        const nodeName = pathParts[pathParts.length - 1]
        
        if (node.path === `${novelName}/Chapters` || node.path === `${novelName}/Settings`) {
          continue;
        }
        
        const parentPath = pathParts.slice(0, pathParts.length - 1).join('/')
        const localParentId = pathMap.get(parentPath) || newNovel.id
        
        const isFolder = node.type === 'tree'
        const isSetting = node.path.startsWith(`${novelName}/Settings`)
        
        if (isFolder) {
          const localNode = await novelsStore.createNode(nodeName, localParentId, true, isSetting)
          pathMap.set(node.path, localNode.id)
        } else {
          pullCurrentFileName.value = `[${novelName}] ${nodeName} 다운로드 중...`
          const fileContent = await githubStore.downloadFileRaw(node.path)
          const localNode = await novelsStore.createNode(nodeName, localParentId, false, isSetting, fileContent)
          pathMap.set(node.path, localNode.id)
          
          pullProgressCurrent.value++
        }
      }
    } else {
      // 파일 단위 스마트 동기화
      if (!isBulk) {
        if (!confirm(`'${novelName}' 소설을 파일 단위로 동기화하시겠습니까?\n` + 
                     `- 원격에 새로 추가된 파일/폴더는 로컬에 자동 복구됩니다.\n` +
                     `- 양쪽 내용이 충돌되는 파일은 기존 로컬 파일 옆에 '[파일명] (클라우드 복제).md' 로 안전하게 분기되어 생성됩니다.`)) {
          return false
        }
      }
      
      newNovel = existingNovel
      const localNodes = await localStore.getAllNodes()
      const thisNovelNodes = localNodes.filter(n => n.novelId === newNovel.id)
      
      const nodeMap = new Map()
      thisNovelNodes.forEach(node => nodeMap.set(node.id, node))
      
      function getLocalNodePath(node) {
        const pathSegments = []
        let current = node
        while (current) {
          pathSegments.unshift(current.name)
          current = current.parentId ? nodeMap.get(current.parentId) : null
        }
        return `${novelName}/${pathSegments.join('/')}`
      }
      
      pathMap.set(novelName, newNovel.id)
      thisNovelNodes.forEach(node => {
        const path = getLocalNodePath(node)
        pathMap.set(path, node.id)
      })
      
      const remoteFiles = rawTree.filter(node => node.type === 'blob')
      let downloadCount = 0
      
      for (const rFile of remoteFiles) {
        const localId = pathMap.get(rFile.path)
        if (!localId) {
          downloadCount++
        } else {
          const localNode = nodeMap.get(localId)
          if (localNode) {
            const localSha = await calculateGitBlobSha(localNode.content || '')
            if (localSha !== rFile.sha) {
              downloadCount++
            }
          }
        }
      }
      
      pullProgressMax.value = downloadCount
      pullProgressCurrent.value = 0
      
      const sortedTree = [...rawTree].sort((a, b) => a.path.split('/').length - b.path.split('/').length)
      
      for (const node of sortedTree) {
        const pathParts = node.path.split('/')
        const nodeName = pathParts[pathParts.length - 1]
        
        if (node.path === `${novelName}/Chapters` || node.path === `${novelName}/Settings`) {
          continue;
        }
        
        const parentPath = pathParts.slice(0, pathParts.length - 1).join('/')
        const localParentId = pathMap.get(parentPath) || newNovel.id
        
        const isFolder = node.type === 'tree'
        const isSetting = node.path.startsWith(`${novelName}/Settings`)
        const localNodeId = pathMap.get(node.path)
        
        if (isFolder) {
          if (!localNodeId) {
            const localNode = await novelsStore.createNode(nodeName, localParentId, true, isSetting)
            pathMap.set(node.path, localNode.id)
            nodeMap.set(localNode.id, localNode)
          }
        } else {
          if (!localNodeId) {
            pullCurrentFileName.value = `[${novelName}] 신규 ${nodeName} 다운로드 중...`
            const fileContent = await githubStore.downloadFileRaw(node.path)
            const localNode = await novelsStore.createNode(nodeName, localParentId, false, isSetting, fileContent)
            pathMap.set(node.path, localNode.id)
            nodeMap.set(localNode.id, localNode)
            pullProgressCurrent.value++
          } else {
            const localNode = nodeMap.get(localNodeId)
            if (localNode) {
              const localSha = await calculateGitBlobSha(localNode.content || '')
              if (localSha !== node.sha) {
                const cleanName = nodeName.replace(/\.md$/i, '')
                const cloneName = `${cleanName} (클라우드 복제).md`
                
                pullCurrentFileName.value = `[${novelName}] 수정본 ${nodeName} 분기 중...`
                const fileContent = await githubStore.downloadFileRaw(node.path)
                await novelsStore.createNode(cloneName, localParentId, false, isSetting, fileContent)
                pullProgressCurrent.value++
              }
            }
          }
        }
      }
    }
    
    await novelsStore.selectNovel(newNovel)
    return true
  } catch (e) {
    console.error(`[${novelName}] 동기화 중 에러:`, e)
    return false
  }
}


async function openPullModal() {
  pullModal.value = true
  isFetchingRemote.value = true
  remoteNovels.value = []
  remoteNovelsStatus.value = {}
  selectedRemoteNovels.value = []
  
  try {
    const list = await githubStore.fetchRemoteNovels()
    remoteNovels.value = list
    
    // 각 소설별 일치 상태 비비동기 사전 조회 (HMR 및 레이아웃 갱신)
    for (const name of list) {
      try {
        const rawTree = await githubStore.fetchNovelTree(name)
        const status = await checkNovelSyncStatus(name, rawTree)
        remoteNovelsStatus.value[name] = status
      } catch (err) {
        remoteNovelsStatus.value[name] = 'different'
      }
    }
  } catch (e) {
    console.error('원격 소설 페치 실패:', e)
    alert('🚨 클라우드 소설 목록을 불러오지 못했습니다: ' + e.message)
  } finally {
    isFetchingRemote.value = false
  }
}


// 특정 소설 클라우드로부터 안전하게 가져오기 (Pull - 옵션 3 고도화)
// 특정 소설 클라우드로부터 안전하게 가져오기 (Pull - 파일 단위 스마트 분기 병합 방식)
async function pullNovelFromGithub(novelName) {
  if (isPulling.value) return
  
  isPulling.value = true
  pullProgressCurrent.value = 0
  pullProgressMax.value = 0
  pullCurrentFileName.value = '원격 트리 분석 중...'

  try {
    // 1. 깃허브에서 원격 트리 조회
    const rawTree = await githubStore.fetchNovelTree(novelName)
    
    // 2. 동기화 상태 실시간 검증
    const currentStatus = await checkNovelSyncStatus(novelName, rawTree)
    
    if (currentStatus === 'synced') {
      alert(`ℹ️ '${novelName}' 소설은 이미 클라우드와 로컬의 내용이 100% 일치하는 최신 상태입니다. 추가로 가져올 필요가 없습니다.`);
      isPulling.value = false;
      pullModal.value = false;
      return;
    }
    
    // 로컬에 해당 소설이 존재하는지 여부 확인
    const existingNovel = novelsStore.novels.find(n => n.name === novelName)
    let newNovel;
    const pathMap = new Map()
    
    if (!existingNovel) {
      // A. 로컬에 소설이 아예 없는 경우 ➡️ 새로 가져오기 진행
      newNovel = await novelsStore.createNovel(novelName)
      
      const newNovelNodes = novelsStore.nodes.filter(n => n.novelId === newNovel.id)
      const localChaptersNode = newNovelNodes.find(n => n.name === 'Chapters' && n.isFolder)
      const localSettingsNode = newNovelNodes.find(n => n.name === 'Settings' && n.isFolder)
      
      pathMap.set(novelName, newNovel.id)
      if (localChaptersNode) pathMap.set(`${novelName}/Chapters`, localChaptersNode.id)
      if (localSettingsNode) pathMap.set(`${novelName}/Settings`, localSettingsNode.id)
      
      // 다운로드할 파일 목록 카운트 설정
      const filesToDownload = rawTree.filter(node => node.type === 'blob')
      pullProgressMax.value = filesToDownload.length
      
      // 경로 깊이 순 정렬
      const sortedTree = [...rawTree].sort((a, b) => a.path.split('/').length - b.path.split('/').length)
      
      // 노드 생성 루프
      for (const node of sortedTree) {
        const pathParts = node.path.split('/')
        const nodeName = pathParts[pathParts.length - 1]
        
        if (node.path === `${novelName}/Chapters` || node.path === `${novelName}/Settings`) {
          continue;
        }
        
        const parentPath = pathParts.slice(0, pathParts.length - 1).join('/')
        const localParentId = pathMap.get(parentPath) || newNovel.id
        
        const isFolder = node.type === 'tree'
        const isSetting = node.path.startsWith(`${novelName}/Settings`)
        
        if (isFolder) {
          const localNode = await novelsStore.createNode(nodeName, localParentId, true, isSetting)
          pathMap.set(node.path, localNode.id)
        } else {
          pullCurrentFileName.value = `${nodeName} 다운로드 중...`
          const fileContent = await githubStore.downloadFileRaw(node.path)
          const localNode = await novelsStore.createNode(nodeName, localParentId, false, isSetting, fileContent)
          pathMap.set(node.path, localNode.id)
          
          pullProgressCurrent.value++
        }
      }
    } else {
      // B. 로컬에 동일 소설이 존재하는 경우 ➡️ [파일 단위 스마트 분기 동기화] 실행!
      if (!confirm(`'${novelName}' 소설을 파일 단위로 동기화하시겠습니까?\n` + 
                   `- 원격에 새로 추가된 파일/폴더는 로컬에 자동 복구됩니다.\n` +
                   `- 양쪽 내용이 충돌되는 파일은 기존 로컬 파일 옆에 '[파일명] (클라우드 복제).md' 로 안전하게 분기되어 생성됩니다.`)) {
        isPulling.value = false;
        return;
      }
      
      newNovel = existingNovel
      
      // 로컬 노드 전체 로드하여 경로 사전(pathMap) 구축
      const localNodes = await localStore.getAllNodes()
      const thisNovelNodes = localNodes.filter(n => n.novelId === newNovel.id)
      
      const nodeMap = new Map()
      thisNovelNodes.forEach(node => nodeMap.set(node.id, node))
      
      // 상대 경로 계산 헬퍼 함수
      function getLocalNodePath(node) {
        const pathSegments = []
        let current = node
        while (current) {
          pathSegments.unshift(current.name)
          current = current.parentId ? nodeMap.get(current.parentId) : null
        }
        return `${novelName}/${pathSegments.join('/')}`
      }
      
      // 경로 사전 구축
      pathMap.set(novelName, newNovel.id)
      thisNovelNodes.forEach(node => {
        const path = getLocalNodePath(node)
        pathMap.set(path, node.id)
      })
      
      // 신규 파일 또는 변경된 파일 대상 다운로드 카운트 세기
      const remoteFiles = rawTree.filter(node => node.type === 'blob')
      let downloadCount = 0
      
      for (const rFile of remoteFiles) {
        const localId = pathMap.get(rFile.path)
        if (!localId) {
          downloadCount++ // 신규 파일
        } else {
          const localNode = nodeMap.get(localId)
          if (localNode) {
            const localSha = await calculateGitBlobSha(localNode.content || '')
            if (localSha !== rFile.sha) {
              downloadCount++ // 변경된 파일
            }
          }
        }
      }
      
      pullProgressMax.value = downloadCount
      
      // 경로 깊이 순 정렬
      const sortedTree = [...rawTree].sort((a, b) => a.path.split('/').length - b.path.split('/').length)
      
      // 파일 단위 동기화 루프
      for (const node of sortedTree) {
        const pathParts = node.path.split('/')
        const nodeName = pathParts[pathParts.length - 1]
        
        if (node.path === `${novelName}/Chapters` || node.path === `${novelName}/Settings`) {
          continue;
        }
        
        const parentPath = pathParts.slice(0, pathParts.length - 1).join('/')
        const localParentId = pathMap.get(parentPath) || newNovel.id
        
        const isFolder = node.type === 'tree'
        const isSetting = node.path.startsWith(`${novelName}/Settings`)
        const localNodeId = pathMap.get(node.path)
        
        if (isFolder) {
          // 1) 폴더 노드인 경우
          if (!localNodeId) {
            // 로컬에 없는 폴더는 새로 생성
            const localNode = await novelsStore.createNode(nodeName, localParentId, true, isSetting)
            pathMap.set(node.path, localNode.id)
            nodeMap.set(localNode.id, localNode)
          }
        } else {
          // 2) 파일 노드인 경우
          if (!localNodeId) {
            // 로컬에 없는 신규 파일 ➡️ 원본 이름으로 새로 생성
            pullCurrentFileName.value = `신규 파일 ${nodeName} 다운로드 중...`
            const fileContent = await githubStore.downloadFileRaw(node.path)
            const localNode = await novelsStore.createNode(nodeName, localParentId, false, isSetting, fileContent)
            pathMap.set(node.path, localNode.id)
            nodeMap.set(localNode.id, localNode)
            pullProgressCurrent.value++
          } else {
            // 로컬에 이미 존재하는 파일 ➡️ 내용 해시 비교
            const localNode = nodeMap.get(localNodeId)
            if (localNode) {
              const localSha = await calculateGitBlobSha(localNode.content || '')
              
              if (localSha !== node.sha) {
                // 해시 불일치 (충돌) ➡️ [파일명] (클라우드 복제).md 이름으로 안전하게 분기 생성
                const cleanName = nodeName.replace(/\.md$/i, '')
                const cloneName = `${cleanName} (클라우드 복제).md`
                
                pullCurrentFileName.value = `수정본 ${nodeName} 분기 다운로드 중...`
                const fileContent = await githubStore.downloadFileRaw(node.path)
                
                // 동일한 부모 폴더 아래에 복제 파일 노드 생성
                await novelsStore.createNode(cloneName, localParentId, false, isSetting, fileContent)
                pullProgressCurrent.value++
              }
            }
          }
        }
      }
    }
    
    // 6. 새로고침 및 선택 완료
    await novelsStore.selectNovel(newNovel)
    alert(`🎉 소설 '${targetNovelName}' 파일 동기화 복구가 완료되었습니다!`)
    pullModal.value = false
  } catch (err) {
    console.error('소설 가져오기 실패:', err)
    alert('🚨 소설 가져오기 중 오류가 발생했습니다: ' + err.message)
  } finally {
    isPulling.value = false
  }
}



function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// === 소설 내보내기 (Export) 기능군 ===
const exportModal = ref(false)
const isExporting = ref(false)

// 1. 단일 파일 내보내기 (옵션 A)
function exportSingleFile(source) {
  const isLeft = source === 'left'
  const file = isLeft ? activeFile.value : activeSecondaryFile.value
  const content = isLeft ? editorContent.value : secondaryContent.value
  
  if (!file) {
    alert('다운로드할 파일이 열려있지 않습니다.')
    return
  }
  
  const fileName = file.name.endsWith('.md') ? file.name : `${file.name}.md`
  const blob = new Blob([content || ''], { type: 'text/markdown;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', fileName)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// JSZip CDN 로드 헬퍼
function loadJSZip() {
  return new Promise((resolve, reject) => {
    if (window.JSZip) return resolve(window.JSZip)
    const script = document.createElement('script')
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
    script.onload = () => resolve(window.JSZip)
    script.onerror = (e) => reject(new Error('JSZip 라이브러리를 로드하지 못했습니다.'))
    document.head.appendChild(script)
  })
}

// 2. 소설 전체 구조 ZIP 내보내기 (옵션 B)
async function exportNovelZip() {
  if (!selectedNovel.value) {
    alert('내보낼 소설을 선택해 주세요.')
    return
  }
  
  isExporting.value = true
  try {
    const JSZip = await loadJSZip()
    const zip = new JSZip()
    
    // 현재 소설의 모든 노드 가져오기
    const novelNodes = novelsStore.nodes.filter(n => n.novelId === selectedNovel.value)
    
    // 노드 ID 맵을 만들어 부모 관계 추적을 빠르게 함
    const nodeMap = new Map()
    novelNodes.forEach(node => nodeMap.set(node.id, node))
    
    // 노드의 ZIP 내 경로 계산 함수 (재귀)
    function getNodePath(node) {
      const pathSegments = []
      let current = node
      while (current) {
        pathSegments.unshift(current.name)
        current = current.parentId ? nodeMap.get(current.parentId) : null
      }
      return pathSegments.join('/')
    }
    
    // ZIP에 파일 및 폴더 추가
    for (const node of novelNodes) {
      const nodePath = getNodePath(node)
      if (node.isFolder) {
        // 폴더 노드 생성 (경로 끝에 /를 붙임)
        zip.folder(nodePath)
      } else {
        // 파일 노드 생성 (본문 포함)
        const fileContent = node.content || ''
        const fullPath = nodePath.endsWith('.md') ? nodePath : `${nodePath}.md`
        zip.file(fullPath, fileContent)
      }
    }
    
    // ZIP 파일 생성 및 다운로드
    const contentBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(contentBlob)
    
    const activeNovel = novelsStore.novels.find(n => n.id === selectedNovel.value)
    const novelName = activeNovel ? activeNovel.name : '소설_백업'
    
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `${novelName}_backup.zip`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    
    exportModal.value = false
  } catch (err) {
    console.error('ZIP 내보내기 실패:', err)
    alert('🚨 ZIP 내보내기 중 오류가 발생했습니다: ' + err.message)
  } finally {
    isExporting.value = false
  }
}

// 3. 전체 원고 마크다운 합본 내보내기 (옵션 C)
// 4. 챕터별(첫 번째 폴더 기준) 원고 합본 패키지 내보내기 (옵션 D)
async function exportNovelChaptersZip() {
  if (!selectedNovel.value) {
    alert('내보낼 소설을 선택해 주세요.')
    return
  }
  
  isExporting.value = true
  try {
    const JSZip = await loadJSZip()
    const zip = new JSZip()
    
    const activeNovel = novelsStore.novels.find(n => n.id === selectedNovel.value)
    const novelName = activeNovel ? activeNovel.name : '소설'
    
    const novelNodes = novelsStore.nodes.filter(n => n.novelId === selectedNovel.value)
    
    // Chapters 폴더 찾기
    const chaptersRoot = novelNodes.find(n => !n.parentId && n.isFolder && n.name === 'Chapters')
    if (!chaptersRoot) {
      alert("합본을 만들기 위한 'Chapters' 폴더를 찾을 수 없습니다.")
      return
    }
    
    // DFS용 자식 맵 구축
    const childrenMap = new Map()
    novelNodes.forEach(node => {
      if (node.parentId) {
        if (!childrenMap.has(node.parentId)) {
          childrenMap.set(node.parentId, [])
        }
        childrenMap.get(node.parentId).push(node)
      }
    })
    
    // 정렬 (이름순)
    childrenMap.forEach(list => {
      list.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }))
    })
    
    // Chapters의 직속 자식들
    const topLevelNodes = childrenMap.get(chaptersRoot.id) || []
    if (topLevelNodes.length === 0) {
      alert("Chapters 폴더 내에 내보낼 원고나 폴더가 없습니다.")
      return
    }
    
    let hasChapters = false
    
    // DFS 순회 로컬 헬퍼
    function buildMergedText(rootNode, rootTitle) {
      let text = `# ${rootTitle}\n\n`
      
      function traverse(nodeId, depth = 1) {
        const children = childrenMap.get(nodeId) || []
        for (const child of children) {
          if (child.isFolder) {
            const hashCount = '#'.repeat(depth + 1)
            text += `${hashCount} ${child.name}\n\n`
            traverse(child.id, depth + 1)
          } else {
            text += `\n---\n\n`
            const hashCount = '#'.repeat(depth + 1)
            const cleanName = child.name.replace(/\.md$/i, '')
            text += `${hashCount} ${cleanName}\n\n`
            if (child.content) {
              text += `${child.content}\n\n`
            } else {
              text += `*(작성된 내용이 없습니다)*\n\n`
            }
          }
        }
      }
      
      traverse(rootNode.id, 1)
      return text
    }
    
    // 직속 자식들을 돌며 처리
    for (const node of topLevelNodes) {
      if (node.isFolder) {
        // 첫 번째 레벨의 폴더 -> 각각 개별 md 파일로 병합
        const mergedText = buildMergedText(node, node.name)
        zip.file(`${node.name}.md`, mergedText)
        hasChapters = true
      } else {
        // 첫 번째 레벨의 직속 파일 -> 개별로 그대로 zip에 넣거나, 묶음 처리
        const cleanName = node.name.replace(/\.md$/i, '')
        const fileContent = node.content || '*(작성된 내용이 없습니다)*'
        zip.file(`${cleanName}.md`, `# ${cleanName}\n\n${fileContent}`)
      }
    }
    
    if (!hasChapters) {
      // 폴더가 아예 없고 파일만 있는 경우 안내 후 전체 합본과 유사하게 단일 zip 제공
      alert("하위에 폴더가 존재하지 않아 Chapters 내 모든 개별 파일들을 ZIP으로 압축합니다.")
    }
    
    // ZIP 빌드 및 다운로드
    const contentBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(contentBlob)
    
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `${novelName}_챕터별_합본.zip`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    
    exportModal.value = false
  } catch (err) {
    console.error('챕터별 합본 내보내기 실패:', err)
    alert('🚨 챕터별 합본 내보내기 중 오류가 발생했습니다: ' + err.message)
  } finally {
    isExporting.value = false
  }
}

async function exportNovelMergedMD() {
  if (!selectedNovel.value) {
    alert('내보낼 소설을 선택해 주세요.')
    return
  }
  
  isExporting.value = true
  try {
    const activeNovel = novelsStore.novels.find(n => n.id === selectedNovel.value)
    const novelName = activeNovel ? activeNovel.name : '소설'
    
    // 1단계: 소설 제목 헤더 추가
    let mergedText = `# ${novelName}\n\n`
    
    const novelNodes = novelsStore.nodes.filter(n => n.novelId === selectedNovel.value)
    
    // Chapters 폴더 찾기
    const chaptersRoot = novelNodes.find(n => !n.parentId && n.isFolder && n.name === 'Chapters')
    if (!chaptersRoot) {
      alert("합본을 만들기 위한 'Chapters' 폴더를 찾을 수 없습니다.")
      return
    }
    
    // DFS 탐색을 위해 자식 매핑 트리 구축
    const childrenMap = new Map()
    novelNodes.forEach(node => {
      if (node.parentId) {
        if (!childrenMap.has(node.parentId)) {
          childrenMap.set(node.parentId, [])
        }
        childrenMap.get(node.parentId).push(node)
      }
    })
    
    // 각 폴더 내 노드 정렬 (이름순)
    childrenMap.forEach(list => {
      list.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }))
    })
    
    // DFS 순회 헬퍼 함수
    function traverse(nodeId, depth = 1) {
      const children = childrenMap.get(nodeId) || []
      
      for (const child of children) {
        if (child.isFolder) {
          // 폴더 노드: 깊이에 비례한 헤더 부여
          const hashCount = '#'.repeat(depth + 1)
          mergedText += `${hashCount} ${child.name}\n\n`
          
          // 하위 노드 재귀 탐색
          traverse(child.id, depth + 1)
        } else {
          // 파일 노드: 구분선 및 파일명 헤더 기입
          mergedText += `\n---\n\n`
          const hashCount = '#'.repeat(depth + 1)
          const cleanName = child.name.replace(/\.md$/i, '')
          mergedText += `${hashCount} ${cleanName}\n\n`
          
          // 본문 삽입
          if (child.content) {
            mergedText += `${child.content}\n\n`
          } else {
            mergedText += `*(작성된 내용이 없습니다)*\n\n`
          }
        }
      }
    }
    
    // Chapters 하위 순회 시작
    traverse(chaptersRoot.id, 1)
    
    // 파일 다운로드 실행
    const blob = new Blob([mergedText], { type: 'text/markdown;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `${novelName}_합본.md`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    
    exportModal.value = false
  } catch (err) {
    console.error('합본 내보내기 실패:', err)
    alert('🚨 합본 내보내기 중 오류가 발생했습니다: ' + err.message)
  } finally {
    isExporting.value = false
  }
}


</script>

<style>
/* html, body, v-application의 전체 스크롤바를 원천 차단하여 겹침 방지 */
html, body, .v-application {
  height: 100vh !important;
  overflow: hidden !important;
}

/* Vuetify v-main 영역의 스크롤을 완전히 격리하여 듀얼 에디터가 각자 스크롤되도록 고정 */
.v-main {
  height: 100vh !important;
  overflow: hidden !important;
}
.v-main__wrap {
  height: 100% !important;
  overflow: hidden !important;
  display: flex;
  flex-direction: column;
}
</style>

