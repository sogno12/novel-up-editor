<template>
  <!-- 모바일 백드롭 -->
  <div v-if="pane.isMobile && pane.isSidebarOpen" class="sidebar-backdrop" @click="pane.toggleSidebar()"></div>

  <aside class="sidebar" :class="{
    collapsed: editor.isFocusMode,
    'is-loading': drive.isLoading || drive.isLoadingFiles,
    'is-mobile': pane.isMobile,
    'is-open': pane.isSidebarOpen,
    'is-thin': !pane.isMobile && !pane.isSidebarOpen
  }">
    <!-- Header -->
    <div class="sidebar-header" :class="{ 'header-thin': !pane.isMobile && !pane.isSidebarOpen }">
      <!-- Thin Bar 모드일 때만 보이는 토글 버튼 -->
      <button v-if="!pane.isMobile && !pane.isSidebarOpen" class="btn-icon sidebar-toggle-btn"
        @click="pane.toggleSidebar()" title="사이드바 열기">☰</button>

      <div v-else class="sidebar-title">
        <span class="sidebar-icon">📚</span>
        <span class="sidebar-name">Novel Up</span>
        <button class="btn-icon" @click="handleImportClick(false)" title="파일 단위로 통째로 가져오기"
          :disabled="drive.isLoadingFiles">📄</button>
        <button class="btn-icon" @click="handleImportClick(true)" title="폴더 통째로 가져오기" :disabled="drive.isLoadingFiles"
          style="margin-right: 4px;">📁</button>
      </div>
      <div v-if="pane.isMobile || pane.isSidebarOpen" style="display:flex;gap:2px;align-items:center;">
        <button class="btn-icon" @click="refreshAll" :disabled="drive.isLoading || drive.isLoadingFiles"
          title="드라이브로부터 받기">
          <span :class="{ spin: drive.isLoading || drive.isLoadingFiles }">☁️</span>
        </button>
        <button class="btn-icon" @click="pane.toggleSidebar()" title="사이드바 닫기"
          style="font-size: 14px; margin-left: 4px;">
          {{ pane.isMobile ? '✕' : '❮' }}
        </button>
      </div>
    </div>

    <!-- 에러 배너 -->
    <div class="error-banner" v-if="drive.error">
      ⚠ {{ drive.error }}
      <button class="btn-icon" style="font-size:11px;padding:3px" @click="drive.error = null">✕</button>
    </div>

    <!-- 소설 선택 드롭다운 -->
    <div class="novel-selector" v-if="drive.novels.length > 0" ref="dropdownRef">
      <div class="novel-selector-row">
        <div class="novel-dropdown" @click="showNovelDropdown = !showNovelDropdown">
          <span class="novel-current-icon">📖</span>
          <span class="novel-current-name">{{ drive.currentNovel?.name || '소설 선택' }}</span>
          <span class="novel-arrow">{{ showNovelDropdown ? '▲' : '▼' }}</span>
        </div>
        <button class="btn-icon" @click="showNewNovelModal = true" title="새 소설 만들기"
          :disabled="drive.isLoading || drive.isLoadingFiles">＋</button>
        <button class="btn-icon novel-delete-btn" v-if="drive.currentNovel"
          @click.stop="confirmDeleteNovel(drive.currentNovel)" title="이 소설 삭제">✕</button>
      </div>
      <!-- 드롭다운 목록 -->
      <div class="novel-dropdown-list" v-if="showNovelDropdown">
        <div v-for="novel in drive.novels" :key="novel.id" class="novel-option"
          :class="{ active: drive.currentNovel?.id === novel.id }" @click="selectNovel(novel)">
          <span>📄</span>
          <span>{{ novel.name }}</span>
          <span v-if="drive.currentNovel?.id === novel.id" class="novel-check">✓</span>
        </div>
      </div>
    </div>

    <!-- 소설 없을 때 -->
    <div class="sidebar-empty-novels" v-else-if="!drive.isLoading">
      <p>소설이 없습니다</p>
      <button class="btn btn-primary" style="font-size:13px;margin-top:10px" @click="showNewNovelModal = true">
        첫 소설 만들기 ＋
      </button>
    </div>

    <!-- 🔄 동기화 배너 (탭 위에 항상 표시) -->
    <div class="sync-banner"
      v-if="drive.currentNovel && (localUnsyncedFiles.length > 0 || remoteNewerFiles.length > 0)">
      <button v-if="localUnsyncedFiles.length > 0" class="btn btn-primary sync-all-btn" @click="confirmSyncAll"
        title="모든 로컬 변경사항을 구글 드라이브에 업로드합니다">
        ☁️⬆️ {{ localUnsyncedFiles.length }}개 업로드 대기
      </button>
      <button v-if="remoteNewerFiles.length > 0" class="btn btn-primary sync-all-btn" @click="confirmPullAll"
        title="모든 구글 드라이브의 새 내용을 다운로드합니다" style="background-color: var(--accent-glow); border-color: transparent;">
        ☁️⬇️ {{ remoteNewerFiles.length }}개 다운로드 대기
      </button>
    </div>

    <!-- 🌟 최상단 탭 네비게이션 (소설 선택 시에만 보임) -->
    <div class="sidebar-tabs" v-if="drive.currentNovel">
      <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'chapters' }"
        @click="currentSidebarTab = 'chapters'">📖 목차</button>
      <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'settings' }"
        @click="currentSidebarTab = 'settings'">📚 설정집</button>
      <button class="sidebar-tab" :class="{ active: currentSidebarTab === 'search' }"
        @click="currentSidebarTab = 'search'">🔍 검색</button>
    </div>

    <!-- =============== [TAB: 목차] =============== -->
    <template v-if="drive.currentNovel && currentSidebarTab === 'chapters'">
      <!-- 구분선 + 화 추가 버튼 -->
      <div class="chapter-header">
        <span class="chapter-label">화 목록</span>
        <div class="chapter-actions">
          <button class="btn-icon" @click="showNewFileModal = true" title="새 화/폴더 추가">＋</button>
          <button class="btn-icon split-pane-btn" @click="pane.toggleSplit()"
            :title="pane.splitEnabled ? '분할창 끄기' : '분할창 켜기'" :class="{ 'split-active': pane.splitEnabled }">⊞</button>
        </div>
      </div>

      <!-- 화 목록 본문 -->
      <div class="sidebar-files">
        <div v-if="drive.isLoadingFiles" class="sidebar-loading">
          <span class="spin">⟳</span> 불러오는 중...
        </div>
        <div v-else-if="drive.currentNovel && drive.files.length === 0" class="sidebar-empty">
          화가 없습니다.<br />
          <button class="btn btn-ghost" style="margin-top:12px;font-size:13px" @click="showNewFileModal = true">첫 화 만들기
            ＋</button>
        </div>
        <!-- 동기화 진행 상황 표시 -->
        <div v-if="syncQueue.isSyncing" class="sidebar-loading"
          style="font-size: 11px; padding: 8px; color: var(--accent);">
          <span class="spin">⟳</span> 백그라운드 구글 업로드 중... ({{ syncQueue.queue.length }}개 남음)
        </div>

        <!-- 1-Depth 폴더 구조 렌더링 시작 -->
        <template v-for="folder in visibleFolders" :key="folder.id">
          <div class="folder-header" @click="toggleFolder(folder.id)" :class="{ active: openFolders[folder.id] }">
            <span class="folder-icon">{{ openFolders[folder.id] ? '📂' : '📁' }}</span>
            <span class="folder-name">{{ folder.name }}</span>
            <span class="folder-count">({{ getFilesByFolder(folder.id).length }})</span>
            <span class="folder-chevron">{{ openFolders[folder.id] ? '▼' : '▶' }}</span>
          </div>

          <div v-if="openFolders[folder.id]" class="folder-content">
            <div v-if="getFilesByFolder(folder.id).length === 0" class="folder-empty">
              비어있음
            </div>
            <div v-for="(file, idx) in getFilesByFolder(folder.id)" :key="file.id" class="file-item file-indented"
              :class="{ active: activeFile?.id === file.id, 'is-renaming': renamingId === file.id }"
              @click="handleFileClick(file)">
              <!-- 인라인 파일명 수정 -->
              <input v-if="renamingId === file.id" :ref="el => { if (el) renameInputRef = el }" v-model="renameDraft"
                class="file-rename-input" @click.stop @keyup.enter="commitRename(file)" @keyup.esc="cancelRename"
                @blur="commitRename(file)" />
              <span v-else class="file-name">{{ displayName(file.name) }}</span>

              <!-- 동기화 상태 뱃지 -->
              <!-- 🛠️ [FIX Bug 5] local_unsynced 뱃지도 표시하여 잠금 후에도 미동기화 상태 확인 가능 -->
              <span
                v-if="file.syncStatus === 'local_unsynced' || (auth.isLoggedIn && (file.syncStatus === 'remote_newer' || file.syncStatus === 'conflict'))"
                class="sync-badge" :class="'status-' + file.syncStatus" @click.stop="handleSyncAction(file)"
                :title="getSyncTitle(file.syncStatus)">
                {{ getSyncIcon(file.syncStatus) }}
              </span>

              <button class="btn-icon file-rename" @click.stop="startRename(file)" title="파일명 수정">✎</button>
              <button class="btn-icon file-delete" @click.stop="confirmDelete(file)"
                :disabled="isDeletingId === file.id" title="삭제">
                <span v-if="isDeletingId === file.id" class="spin" style="font-size:10px">⟳</span>
                <span v-else>✕</span>
              </button>
            </div>
          </div>
        </template>

        <!-- Root level files -->
        <div v-for="(file, idx) in uncategorizedFiles" :key="file.id" class="file-item"
          :class="{ active: activeFile?.id === file.id, 'is-renaming': renamingId === file.id }"
          @click="handleFileClick(file)">
          <!-- 인라인 파일명 수정 -->
          <input v-if="renamingId === file.id" :ref="el => { if (el) renameInputRef = el }" v-model="renameDraft"
            class="file-rename-input" @click.stop @keyup.enter="commitRename(file)" @keyup.esc="cancelRename"
            @blur="commitRename(file)" />
          <span v-else class="file-name">{{ displayName(file.name) }}</span>

          <!-- 🛠️ [FIX Bug 5] 루트 파일에도 local_unsynced 뱃지 표시 -->
          <span
            v-if="file.syncStatus === 'local_unsynced' || (auth.isLoggedIn && (file.syncStatus === 'remote_newer' || file.syncStatus === 'conflict'))"
            class="sync-badge" :class="'status-' + file.syncStatus" @click.stop="handleSyncAction(file)"
            :title="getSyncTitle(file.syncStatus)">
            {{ getSyncIcon(file.syncStatus) }}
          </span>

          <button class="btn-icon file-rename" @click.stop="startRename(file)" title="파일명 수정">✎</button>
          <button class="btn-icon file-delete" @click.stop="confirmDelete(file)" :disabled="isDeletingId === file.id"
            title="삭제">
            <span v-if="isDeletingId === file.id" class="spin" style="font-size:10px">⟳</span>
            <span v-else>✕</span>
          </button>
        </div>

      </div>

      <!-- 이전/다음 편 네비게이션 -->
      <div class="sidebar-nav" v-if="activeFile && drive.files.length > 1">
        <button class="btn btn-ghost nav-btn" @click="prevEpisode" :disabled="currentIdx <= 0 || isLocked">← 이전
          편</button>
        <button class="btn btn-ghost nav-btn" @click="nextEpisode"
          :disabled="currentIdx >= drive.files.length - 1 || isLocked">다음 편 →</button>
      </div>
    </template>

    <!-- =============== [TAB: 설정집] =============== -->
    <template v-else-if="drive.currentNovel && currentSidebarTab === 'settings'">
      <div class="chapter-header">
        <span class="chapter-label">설정집 & 메모</span>
        <div class="chapter-actions">
          <button class="btn-icon" @click="showNewSettingModal = true" title="새 설정 문서">＋</button>
        </div>
      </div>

      <div class="sidebar-files">

        <!-- 설정 폴더 아코디언 -->
        <template v-for="folder in visibleSettingFolders" :key="folder.id">
          <div class="folder-header" @click="toggleFolder(folder.id)">
            <span class="folder-icon">{{ openFolders[folder.id] ? '📂' : '📁' }}</span>
            <span class="folder-name">{{ folder.name }}</span>
            <span class="folder-actions">
              <button class="btn-icon file-delete" @click.stop="confirmDelete(folder)"
                :disabled="isDeletingId === folder.id" title="삭제">✕</button>
            </span>
          </div>

          <div class="folder-content" v-show="openFolders[folder.id]">
            <div v-for="file in getSettingFilesByFolder(folder.id)" :key="file.id" class="file-item"
              :class="{ active: activeFile?.id === file.id }" @click="handleFileClick(file)">
              <span class="file-icon">📘</span>
              <span class="file-name">{{ displayName(file.name) }}</span>
              <span v-if="auth.isLoggedIn && (file.syncStatus === 'conflict')" class="sync-badge status-conflict"
                @click.stop="handleSyncAction(file)" title="충돌">⚠️</span>
              <button class="btn-icon file-delete" @click.stop="confirmDelete(file)"
                :disabled="isDeletingId === file.id" title="삭제">✕</button>
            </div>
          </div>
        </template>

        <!-- 루트 설정 문서 목록 -->
        <div v-for="file in uncategorizedSettingsFiles" :key="file.id" class="file-item"
          :class="{ active: activeFile?.id === file.id }" @click="handleFileClick(file)">
          <span class="file-icon">📘</span>
          <span class="file-name">{{ displayName(file.name) }}</span>

          <!-- 설정 파일은 로컬 저장 우선이므로 동기화 뱃지는 로컬에서 충돌날 때만 (추후 세분화 가능) -->
          <span v-if="auth.isLoggedIn && (file.syncStatus === 'conflict')" class="sync-badge status-conflict"
            @click.stop="handleSyncAction(file)" title="충돌">⚠️</span>

          <button class="btn-icon file-delete" @click.stop="confirmDelete(file)" :disabled="isDeletingId === file.id"
            title="삭제">✕</button>
        </div>

        <div v-if="visibleSettingFolders.length === 0 && uncategorizedSettingsFiles.length === 0" class="sidebar-empty">
          설정 문서가 없습니다.
        </div>
      </div>

      <!-- 퀵 메모 패널 (하단 고정) -->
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
    </template>

    <!-- =============== [TAB: 검색] =============== -->
    <template v-else-if="drive.currentNovel && currentSidebarTab === 'search'">
      <SearchPanel />
    </template>

    <!-- 하단 유저 바 (온라인 / 오프라인 상태 분리) -->
    <div class="sidebar-footer">
      <template v-if="auth.userProfile">
        <!-- 유저 메뉴 팝업 -->
        <div class="user-menu-popup" v-if="showUserMenu">
          <button class="user-menu-item" @click="emit('open-logs'); showUserMenu = false">
            <span>📊</span> 통계/이력
          </button>
          <button class="user-menu-item" @click="emit('open-settings'); showUserMenu = false">
            <span>⚙</span> 설정
          </button>
          <div class="user-menu-divider"></div>
          <button class="user-menu-item" @click="auth.switchProfile(); showUserMenu = false">
            <span>🔄</span> 잠금 및 계정 전환
          </button>
          <button class="user-menu-item danger" @click="showLogoutModal = true; showUserMenu = false">
            <span>⏻</span> 로그아웃
          </button>
        </div>
        <div class="user-bottom" @click="showUserMenu = !showUserMenu" ref="userMenuRef">
          <img :src="auth.userProfile.picture" :alt="auth.userProfile.name" class="user-avatar" />
          <div class="user-info">
            <span class="user-name-bottom">{{ auth.userProfile.name }}</span>
            <span class="user-email">{{ auth.userProfile.email }}</span>
          </div>
          <span class="user-chevron">⋯</span>
        </div>
      </template>
      <template v-else>
        <!-- 오프라인 모드 상태바 -->
        <div class="user-bottom offline-bottom" @click="auth.login()">
          <div class="offline-icon">🚫</div>
          <div class="user-info">
            <span class="user-name-bottom" style="color:var(--text-muted)">오프라인 모드</span>
            <span class="user-email" style="color:var(--accent-soft)">동기화 켜기 (재연동)</span>
          </div>
        </div>
      </template>
    </div>
  </aside>

  <!-- 새 소설 모달 -->
  <div class="modal-backdrop" v-if="showNewNovelModal" @click.self="showNewNovelModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">새 소설 만들기</span>
        <button class="btn-icon" @click="showNewNovelModal = false">✕</button>
      </div>
      <input v-model="newNovelName" class="input" placeholder="소설 제목 (예: 환생소설, 판타지물)" @keyup.enter="createNovel" />
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showNewNovelModal = false" :disabled="drive.isLoading">취소</button>
        <button class="btn btn-primary" @click="createNovel" :disabled="!newNovelName.trim() || drive.isLoading">
          <span v-if="drive.isLoading">생성 중...</span>
          <span v-else>만들기</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 새 화/폴더 모달 -->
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
          :placeholder="newItemsType === 'folder' ? '폴더명 (예: 1장, 프롤로그)' : '파일명 (예: 1화_만남)'" @keyup.enter="createFile" />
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
        <button class="btn btn-primary" @click="createSettingFile" :disabled="!newSettingName.trim() || isCreating">
          <span v-if="isCreating" class="spin">⟳</span>
          <span v-else>만들기</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 화 삭제 확인 -->
  <div class="modal-backdrop" v-if="deleteTarget" @click.self="deleteTarget = null">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">화 삭제</span>
        <button class="btn-icon" @click="deleteTarget = null">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        <strong style="color:var(--text-primary)">{{ displayName(deleteTarget.name) }}</strong>을(를)<br />
        삭제하면 Google Drive에서도 제거됩니다. 계속할까요?
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="deleteTarget = null" :disabled="!!isDeletingId">취소</button>
        <button class="btn btn-danger" @click="doDelete" :disabled="!!isDeletingId">
          <span v-if="isDeletingId" class="spin">⟳</span>
          <span v-else>삭제</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 소설 삭제 확인 -->
  <div class="modal-backdrop" v-if="deleteNovelTarget" @click.self="deleteNovelTarget = null">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">⚠️ 소설 삭제</span>
        <button class="btn-icon" @click="deleteNovelTarget = null">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        <strong style="color:var(--text-primary)">{{ deleteNovelTarget?.name }}</strong> 폴더와<br />
        <span style="color:var(--danger)">안에 있는 모든 화 파일이 삭제됩니다.</span><br />
        정말 삭제하시겠습니까?
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="deleteNovelTarget = null" :disabled="!!isDeletingId">취소</button>
        <button class="btn btn-danger" @click="doDeleteNovel" :disabled="!!isDeletingId">
          <span v-if="isDeletingId" class="spin">⟳</span>
          <span v-else>완전 삭제</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 폴더 가져오기 모달 -->
  <div class="modal-backdrop" v-if="showImportFolderModal" @click.self="showImportFolderModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">폴더 가져오기</span>
        <button class="btn-icon" @click="showImportFolderModal = false">✕</button>
      </div>

      <div style="margin-bottom: 20px; display: flex; flex-direction: column; gap: 12px;">
        <label class="radio-label">
          <input type="radio" v-model="importFolderMode" value="new" />
          <span>새 소설로 만들기</span>
        </label>

        <div v-if="importFolderMode === 'new'" style="padding-left: 24px;">
          <input v-model="importFolderNewNovelName" class="input" placeholder="새 소설 이름 입력"
            @keyup.enter="proceedFolderImport" />
        </div>

        <label class="radio-label">
          <input type="radio" v-model="importFolderMode" value="current" :disabled="!drive.currentNovel" />
          <span>현재 소설({{ drive.currentNovel?.name || '없음' }})에 추가하기</span>
        </label>
      </div>

      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showImportFolderModal = false" :disabled="drive.isLoading">취소</button>
        <button class="btn btn-primary" @click="proceedFolderImport"
          :disabled="isImportFolderDisabled || drive.isLoading">
          <span v-if="drive.isLoading">처리 중...</span>
          <span v-else>폴더 선택</span>
        </button>
      </div>
    </div>
  </div>



  <!-- 로그아웃 확인 -->
  <div class="modal-backdrop" v-if="showLogoutModal" @click.self="showLogoutModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">로그아웃</span>
        <button class="btn-icon" @click="showLogoutModal = false">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        정말 이 기기에서 계정을 <strong>영구 삭제</strong>하시겠습니까?<br />
        <span style="font-size:12px;color:var(--danger)">주의: 모든 오프라인 로컬 데이터가 즉시 삭제됩니다!</span>
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showLogoutModal = false">취소</button>
        <button class="btn btn-danger" @click="doLogout">로그아웃</button>
      </div>
    </div>
  </div>

  <!-- 동기화 액션 모달 (Push/Pull/Conflict) -->
  <div class="modal-backdrop" v-if="syncTarget" @click.self="syncTarget = null">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">{{ syncModalTitle }}</span>
        <button class="btn-icon" @click="syncTarget = null">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7" v-html="syncModalText"></p>

      <!-- 충돌 해결용 추가 액션 버튼들 -->
      <div class="modal-footer stack-footer" v-if="syncTarget.syncStatus === 'conflict'">
        <button class="btn btn-primary" @click="doSyncAction('push-force')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span><span v-else>내 로컬 채택 (내용 보존)</span>
        </button>
        <button class="btn btn-danger" @click="doSyncAction('pull-force')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span><span v-else>구글 문서로 덮어쓰기</span>
        </button>
        <button class="btn btn-secondary" @click="doSyncAction('duplicate')" :disabled="isSyncing">사본으로 따로 저장
          (안전)</button>
        <button class="btn btn-ghost" @click="syncTarget = null" :disabled="isSyncing">취소</button>
      </div>
      <!-- 일반 Push / Pull 액션 버튼 -->
      <div class="modal-footer" v-else>
        <button class="btn btn-ghost" @click="syncTarget = null" :disabled="isSyncing">취소</button>
        <button class="btn btn-primary" @click="doSyncAction('normal')" :disabled="isSyncing">
          <span v-if="isSyncing" class="spin">⟳</span>
          <span v-else>{{ syncTarget.syncStatus === 'local_unsynced' ? '업로드(Push)' : '다운로드(Pull)' }}</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 일괄 동기화(Push All) 재확인 모달 -->
  <div class="modal-backdrop" v-if="showSyncAllModal" @click.self="showSyncAllModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">일괄 클라우드 업로드</span>
        <button class="btn-icon" @click="showSyncAllModal = false">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        현재 로컬에만 저장된 내용 <strong style="color:var(--accent)">{{ localUnsyncedFiles.length }}개</strong>의 파일을<br />구글
        드라이브에 모두 반영하시겠습니까?
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showSyncAllModal = false" :disabled="isSyncingAll">취소</button>
        <button class="btn btn-primary" @click="doSyncAllLocal" :disabled="isSyncingAll">
          <span v-if="isSyncingAll" class="spin">⟳</span>
          <span v-else>모두 업로드</span>
        </button>
      </div>
    </div>
  </div>

  <!-- 일괄 클라우드 다운로드(Pull All) 재확인 모달 -->
  <div class="modal-backdrop" v-if="showPullAllModal" @click.self="showPullAllModal = false">
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">일괄 클라우드 다운로드</span>
        <button class="btn-icon" @click="showPullAllModal = false">✕</button>
      </div>
      <p style="color:var(--text-secondary);line-height:1.7">
        클라우드에 있는 새로운 내용 <strong style="color:var(--accent)">{{ remoteNewerFiles.length }}개</strong>의 파일을<br />로컬 기기로 모두
        다운로드하시겠습니까?
      </p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="showPullAllModal = false" :disabled="isPullingAll">취소</button>
        <button class="btn btn-primary" @click="doPullAllRemote" :disabled="isPullingAll">
          <span v-if="isPullingAll" class="spin">⟳</span>
          <span v-else>모두 다운로드</span>
        </button>
      </div>
    </div>
  </div>

</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useAlertStore } from '../stores/alertStore'
import { useDriveStore } from '../stores/drive'
import { useEditorStore } from '../stores/editor'
import { usePaneStore } from '../stores/pane'
import { useSyncQueueStore } from '../stores/syncQueue'
import { openLocalImportDialog } from '../utils/fileImport'
import SearchPanel from './SearchPanel.vue'

const emit = defineEmits(['open-settings', 'open-logs'])
const auth = useAuthStore()
const drive = useDriveStore()
const editor = useEditorStore()
const pane = usePaneStore()
const syncQueue = useSyncQueueStore()
const alertStore = useAlertStore()

const currentSidebarTab = ref('chapters') // 'chapters' | 'settings' | 'search'

// 로딩 중이면 조작 잠금
const isLocked = computed(() => drive.isLoading || drive.isLoadingFiles)

const showNewNovelModal = ref(false)
const showNewFileModal = ref(false)
const showNewSettingModal = ref(false)
const showLogoutModal = ref(false)
const showNovelDropdown = ref(false)
const showUserMenu = ref(false)
const newNovelName = ref('')
const newFileName = ref('')

const newSettingName = ref('')
const newSettingType = ref('file') // 'file' | 'folder'
const selectedSettingFolderId = ref(null)

const deleteTarget = ref(null)
const deleteNovelTarget = ref(null)

const quickMemoDraft = ref('')
const isSavingMemo = ref(false)

// 폴더 가져오기용 ref들
const showImportFolderModal = ref(false)
const importFolderMode = ref('new') // 'new' | 'current'
const importFolderNewNovelName = ref('')
const isImportFolderDisabled = computed(() => {
  if (importFolderMode.value === 'new') {
    return !importFolderNewNovelName.value.trim()
  }
  return !drive.currentNovel
})

const dropdownRef = ref(null)
const userMenuRef = ref(null)
const isCreating = ref(false)  // 새 파일/소설 생성 중 이중 클릭 방지
const isDeletingId = ref(null) // 삭제 중인 파일 ID

const syncTarget = ref(null)
const isSyncing = ref(false)

const showSyncAllModal = ref(false)
const isSyncingAll = ref(false)
const showPullAllModal = ref(false)
const isPullingAll = ref(false)

const openFolders = ref({}) // 접었다 펴는 상태 관리용 저장소

// 1-depth 폴더 목록 추출 (_Settings 폴더 및 설정집 폴더는 가림)
// 🛠️ [FIX Bug 2/9] isSetting 폴더가 목차 탭에 노출되던 버그 수정
const visibleFolders = computed(() => {
  return drive.files.filter(f => f.isFolder && f.name !== '_Settings' && !f.isSetting)
})

// 특정 폴더 소속 파일 리스트 반환
function getFilesByFolder(folderId) {
  return drive.files.filter(f => !f.isFolder && f.chapterId === folderId && !f.isSetting)
}

// 챕터 분류가 안된 마크다운 파일 리스트 추출 (단락 없음)
const uncategorizedFiles = computed(() => {
  return drive.files.filter(f => !f.isFolder && !f.chapterId && !f.isSetting)
})

const settingsFiles = computed(() => {
  return drive.files.filter(f => !f.isFolder && f.isSetting)
})

const visibleSettingFolders = computed(() => {
  return drive.files.filter(f => f.isFolder && f.isSetting && f.name !== '_Settings')
})

function getSettingFilesByFolder(folderId) {
  return drive.files.filter(f => !f.isFolder && f.isSetting && f.chapterId === folderId)
}

const uncategorizedSettingsFiles = computed(() => {
  return drive.files.filter(f => !f.isFolder && f.isSetting && !f.chapterId)
})

function toggleFolder(folderId) {
  openFolders.value[folderId] = !openFolders.value[folderId]
}

const localUnsyncedFiles = computed(() => {
  return drive.files.filter(f => f.syncStatus === 'local_unsynced')
})

const remoteNewerFiles = computed(() => {
  return drive.files.filter(f => f.syncStatus === 'remote_newer')
})

function confirmSyncAll() {
  syncTarget.value = null // 🛠️ [FIX Bug 8] 개별 모달과 겹침 방지
  showSyncAllModal.value = true
}

function confirmPullAll() {
  syncTarget.value = null // 🛠️ [FIX Bug 8] 개별 모달과 겹침 방지
  showPullAllModal.value = true
}

async function doSyncAllLocal() {
  if (isSyncingAll.value) return
  isSyncingAll.value = true
  try {
    // 🛠️ [FIX Bug 6/7] 폴더를 파일보다 먼저 push하여 chapterId 참조 오류 방지
    const filesToSync = [...localUnsyncedFiles.value]
      .sort((a, b) => (a.isFolder ? -1 : 1) - (b.isFolder ? -1 : 1))
    for (const file of filesToSync) {
      await drive.pushFile(file, true) // 일괄 동기화 중에는 개별 로그 업로드 생략
    }

    // 모든 원고 파일 업로드 완료 후, 마지막에 로그 파일 딱 한 번만 통합 업로드
    if (filesToSync.length > 0) {
      const logStore = (await import('../stores/logStore')).useLogStore()
      await logStore.uploadToDrive()
    }

    showSyncAllModal.value = false
  } catch (error) {
    console.error('일괄 업로드 실패:', error)
    if (error.message.includes('동기화 로그인') || error.message.includes('TOKEN_EXPIRED')) {
      auth.isExpired = true
    } else {
      alertStore.showAlert('업로드 중 오류가 발생했습니다: ' + error.message, '업로드 오류')
    }
  } finally {
    isSyncingAll.value = false
  }
}

async function doPullAllRemote() {
  if (isPullingAll.value) return
  isPullingAll.value = true
  try {
    const filesToPull = [...remoteNewerFiles.value]
    for (const file of filesToPull) {
      await drive.pullFile(file)
      if (pane.leftPane.currentFile?.id === file.id) await pane.leftPane.openFile(file)
      if (pane.rightPane.currentFile?.id === file.id) await pane.rightPane.openFile(file)
    }
    showPullAllModal.value = false
  } catch (error) {
    console.error('일괄 다운로드 실패:', error)
    if (error.message.includes('동기화 로그인') || error.message.includes('TOKEN_EXPIRED')) {
      auth.isExpired = true
    } else {
      alertStore.showAlert('다운로드 중 오류가 발생했습니다: ' + error.message, '다운로드 오류')
    }
  } finally {
    isPullingAll.value = false
  }
}

// 드롭다운 외부 클릭 시 닫기
function handleOutsideClick(e) {
  if (dropdownRef.value && !dropdownRef.value.contains(e.target)) {
    showNovelDropdown.value = false
  }
  if (userMenuRef.value && !userMenuRef.value.closest('.sidebar-footer')?.contains(e.target)) {
    showUserMenu.value = false
  }
}
onMounted(() => document.addEventListener('mousedown', handleOutsideClick))
onUnmounted(() => document.removeEventListener('mousedown', handleOutsideClick))

const activeFile = computed(() => {
  if (pane.splitEnabled && pane.activePane === 'right') return pane.rightPane.currentFile
  return pane.leftPane.currentFile
})

const currentIdx = computed(() =>
  drive.files.findIndex(f => f.id === activeFile.value?.id)
)

function displayName(name) { return name.replace(/\.md$/, '') }

async function selectNovel(novel) {
  console.log('selectNovel', novel)
  showNovelDropdown.value = false
  await drive.selectNovel(novel)
  if (pane.leftPane.currentFile && !drive.files.find(f => f.id === pane.leftPane.currentFile.id)) {
    pane.leftPane.currentFile = null
    pane.leftPane.content = ''
  }
  if (pane.rightPane.currentFile && !drive.files.find(f => f.id === pane.rightPane.currentFile.id)) {
    pane.rightPane.currentFile = null
    pane.rightPane.content = ''
  }
}

async function handleFileClick(file) {
  if (isLocked.value) return
  if (renamingId.value === file.id) return
  await pane.openInActive(file)
  if (pane.isMobile) {
    pane.isSidebarOpen = false
  }
}

async function openFile(file) { await handleFileClick(file) }

// ─── 파일명 인라인 수정 ───
const renamingId = ref(null)
const renameDraft = ref('')
let renameInputRef = null

function startRename(file) {
  if (isLocked.value) return
  renamingId.value = file.id
  renameDraft.value = displayName(file.name)
  nextTick(() => renameInputRef?.select())
}

async function commitRename(file) {
  if (renamingId.value !== file.id) return
  renamingId.value = null
  const newName = renameDraft.value.trim()
  if (!newName || newName === displayName(file.name)) return
  await drive.renameFile(file.id, newName)
  // 현재 열린 파일이면 패널의 currentFile.name도 갱신
  const updatedName = newName.endsWith('.md') ? newName : newName + '.md'
  if (pane.leftPane.currentFile?.id === file.id) {
    pane.leftPane.currentFile = { ...pane.leftPane.currentFile, name: updatedName }
  }
  if (pane.rightPane.currentFile?.id === file.id) {
    pane.rightPane.currentFile = { ...pane.rightPane.currentFile, name: updatedName }
  }
}

function cancelRename() { renamingId.value = null }

async function refreshAll() {
  console.log('[Sidebar] refreshAll()')
  try {
    await drive.listNovelsRemote()
  } catch (e) {
    if (e.message === 'TOKEN_EXPIRED') {
      auth.isExpired = true
    } else {
      console.error(e)
    }
  }
}

async function prevEpisode() {
  if (currentIdx.value > 0) await openFile(drive.files[currentIdx.value - 1])
}
async function nextEpisode() {
  if (currentIdx.value < drive.files.length - 1) await openFile(drive.files[currentIdx.value + 1])
}

async function createNovel() {
  if (!newNovelName.value.trim()) return
  try {
    drive.isLoading = true
    const novel = await drive.createNovel(newNovelName.value.trim())
    newNovelName.value = ''
    showNewNovelModal.value = false
    const created = drive.novels.find(n => n.id === novel.id)
    if (created) await selectNovel(created)
  } catch (error) {
    console.error('Error creating novel:', error)
  } finally {
    drive.isLoading = false
  }
}

const newItemsType = ref('file') // 'file' | 'folder'
const selectedFolderId = ref(null)

async function createFile() {
  if (!newFileName.value.trim() || isCreating.value) return
  isCreating.value = true
  try {
    let folderInfo = null
    // 선택된 챕터가 있다면 메타데이터용 정보 추출
    if (newItemsType.value === 'file' && selectedFolderId.value) {
      folderInfo = visibleFolders.value.find(f => f.id === selectedFolderId.value)
    }

    const file = await drive.createFile(newFileName.value.trim(), {
      isFolder: newItemsType.value === 'folder',
      chapterId: newItemsType.value === 'folder' ? null : selectedFolderId.value,
      chapterName: folderInfo ? folderInfo.name : null
    })

    // 만약 폴더를 만들었다면, 바로 열어주는 센스
    if (file && file.isFolder) {
      openFolders.value[file.id] = true
    }

    newFileName.value = ''
    showNewFileModal.value = false

    // 일반 파일이면 열어줌
    if (!file.isFolder) {
      const created = drive.files.find(f => f.id === file.id)
      if (created) await openFile(created)
    }
  } finally {
    isCreating.value = false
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

    if (isFolder) {
      openFolders.value[file.id] = true
    } else {
      const created = drive.files.find(f => f.id === file.id)
      if (created) await openFile(created)
    }
  } finally {
    isCreating.value = false
  }
}

async function saveQuickMemo() {
  const content = quickMemoDraft.value.trim()
  if (!content || isSavingMemo.value) return
  isSavingMemo.value = true
  try {
    const now = new Date()
    // 타임스탬프 기반 고유 파일명 생성
    const timestamp = now.toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19)
    const memoFileName = `.memo_${timestamp}.json`

    const file = await drive.createFile(memoFileName, {
      isSetting: true
    })

    const localStore = (await import('../stores/local')).useLocalStore()
    file.content = content
    await localStore.saveFileLocal(file)

    quickMemoDraft.value = ''

    // 알림
    alertStore.showAlert('퀵 메모가 저장되었습니다.', '성공')
  } catch (error) {
    console.error('메모 저장 실패:', error)
    alertStore.showAlert('메모 저장에 실패했습니다.', '오류')
  } finally {
    isSavingMemo.value = false
  }
}

// ─── 대량 가져오기 로직 ───
async function handleImportClick(isDirectory) {
  if (isLocked.value) return

  if (isDirectory) {
    showImportFolderModal.value = true
    importFolderMode.value = drive.currentNovel ? 'current' : 'new'
    importFolderNewNovelName.value = ''
    return
  }

  // 파일 단위로 가져오기 (단일/복수 파일 선택) -> 현재 소설이 있어야만 가능
  if (!drive.currentNovel) {
    alertStore.showAlert('파일을 추가할 소설을 먼저 선택하거나 만들어주세요.', '알림')
    return
  }

  try {
    const importedFiles = await openLocalImportDialog(false)
    if (importedFiles && importedFiles.length > 0) {
      console.log(`[Import] ${importedFiles.length}개의 파일을 가져옵니다.`)
      await drive.enqueueImportedFiles(drive.currentNovel.id, importedFiles)
    }
  } catch (err) {
    console.error('[Import] 대량 가져오기 중 에러:', err)
  }
}

// 중복 소설명 처리 헬퍼
function getUniqueNovelName(baseName) {
  let uniqueName = baseName
  let counter = 1
  while (drive.novels.some(n => n.name === uniqueName)) {
    uniqueName = `${baseName} (${counter})`
    counter++
  }
  return uniqueName
}

async function proceedFolderImport() {
  if (isImportFolderDisabled.value || isLocked.value) return

  try {
    // 1. 임시로 창을 닫기 (다이얼로그 띄우는 중임을 위해)
    showImportFolderModal.value = false

    // 2. 파일 폴더 선택
    const importedFiles = await openLocalImportDialog(true)

    if (!importedFiles || importedFiles.length === 0) return

    drive.isLoading = true

    let targetNovelId = null

    // 3. 새 소설 모드일 경우 소설 먼저 생성
    if (importFolderMode.value === 'new') {
      const uniqueName = getUniqueNovelName(importFolderNewNovelName.value.trim())
      const novel = await drive.createNovel(uniqueName)
      targetNovelId = novel.id
      // 새 소설 선택하기
      const created = drive.novels.find(n => n.id === targetNovelId)
      if (created) await selectNovel(created)
    } else {
      targetNovelId = drive.currentNovel.id
    }

    // 4. 업로드 큐에 등록
    if (targetNovelId) {
      console.log(`[Import] ${importedFiles.length}개의 파일을 소설(${targetNovelId})로 가져옵니다.`)
      await drive.enqueueImportedFiles(targetNovelId, importedFiles)
    }

  } catch (err) {
    console.error('[Import] 폴더 가져오기 진행 중 에러:', err)
  } finally {
    drive.isLoading = false
  }
}

function confirmDelete(file) { deleteTarget.value = file }
async function doDelete() {
  const target = deleteTarget.value
  if (!target || isDeletingId.value) return
  isDeletingId.value = target.id
  try {
    await drive.deleteFile(target.id)
    // 삭제된 파일이 현재 열린 파일이면 패널 상태 초기화
    if (pane.leftPane.currentFile?.id === target.id) {
      pane.leftPane.currentFile = null
      pane.leftPane.content = ''
    }
    if (pane.rightPane.currentFile?.id === target.id) {
      pane.rightPane.currentFile = null
      pane.rightPane.content = ''
    }
  } finally {
    isDeletingId.value = null
    deleteTarget.value = null
  }
}

function confirmDeleteNovel(novel) { deleteNovelTarget.value = novel }
async function doDeleteNovel() {
  await drive.deleteNovel(deleteNovelTarget.value.id)
  // 열린 파일 패널 상태 초기화
  pane.leftPane.currentFile = null
  pane.leftPane.content = ''
  pane.rightPane.currentFile = null
  pane.rightPane.content = ''

  deleteNovelTarget.value = null

  // 남은 소설로 자동 전환
  if (drive.novels.length > 0) await selectNovel(drive.novels[0])
}

function doLogout() {
  showLogoutModal.value = false
  auth.logout()
}

// ─── 동기화 UI 로직 ───
function getSyncIcon(status) {
  if (status === 'local_unsynced') return '☁️⬆️' // Push 필요
  if (status === 'remote_newer') return '☁️⬇️' // Pull 필요
  if (status === 'conflict') return '⚠️' // 충돌
  return ''
}
function getSyncTitle(status) {
  if (status === 'local_unsynced') return '클라우드로 업로드 대기중'
  if (status === 'remote_newer') return '클라우드에 새 버전 있음'
  if (status === 'conflict') return '충돌 발생! (양쪽 모두 수정됨)'
  return '동기화됨'
}

const syncModalTitle = computed(() => {
  if (!syncTarget.value) return ''
  if (syncTarget.value.syncStatus === 'local_unsynced') return '클라우드에 업로드 (Push)'
  if (syncTarget.value.syncStatus === 'remote_newer') return '최신 내용 다운로드 (Pull)'
  return '⚠️ 충돌 해결'
})

const syncModalText = computed(() => {
  if (!syncTarget.value) return ''
  const fname = `<strong style="color:var(--text-primary)">${displayName(syncTarget.value.name)}</strong>`
  if (syncTarget.value.syncStatus === 'local_unsynced') {
    return `${fname} 파일의 로컬 변경사항을 구글 드라이브에 안전하게 반영할까요?<br><span style="font-size:12px;color:var(--text-muted)">내 로컬 내용으로 클라우드를 덮어씁니다.</span>`
  }
  if (syncTarget.value.syncStatus === 'remote_newer') {
    return `구글 드라이브에 ${fname}의 더 최신 버전이 있습니다.<br>내려받아 덮어쓰시겠습니까?<span style="font-size:12px;color:var(--warning)"><br>주의사항: 아직 저장하지 않은 현재 에디터 내용이 지워집니다!</span>`
  }
  return `구글 드라이브의 내용과 내 로컬 기기의 내용이 서로 다르게 수정되었습니다.<br>어떻게 해결하시겠습니까?`
})

function handleSyncAction(file) {
  if (isLocked.value) return
  syncTarget.value = file
}

async function doSyncAction(mode) {
  if (!syncTarget.value || isSyncing.value) return
  isSyncing.value = true
  const fileId = syncTarget.value.id
  try {
    if (mode === 'normal') {
      if (syncTarget.value.syncStatus === 'local_unsynced') {
        await drive.pushFile(syncTarget.value)
      } else if (syncTarget.value.syncStatus === 'remote_newer') {
        await drive.pullFile(syncTarget.value)
        // 만약 열려있는 파일이라면 에디터 내용 리로드
        if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
        if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
      }
    } else if (mode === 'push-force') {
      await drive.pushFile(syncTarget.value)
    } else if (mode === 'pull-force') {
      await drive.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
    } else if (mode === 'duplicate') {
      // 사본 생성 로직
      const newFileName = displayName(syncTarget.value.name) + '_내수정본.md'
      const newFile = await drive.createFile(newFileName)

      // 현재 파일의 수정본 내용을 새 파일에 즉시 복사
      const localStore = (await import('../stores/local')).useLocalStore()
      const localData = await localStore.getFileLocal(fileId)

      newFile.content = localData.content
      await localStore.saveFileLocal(newFile)

      // 사본 업로드 시에는 로그 푸시 생략 (단순 복사이므로 로그 변화 없음)
      await drive.pushFile(newFile, true)
      console.log('[Sync] duplicate 사본 저장 완료') // Added line

      // 원본은 클라우드 것으로 풀하기
      await drive.pullFile(syncTarget.value)
      if (pane.leftPane.currentFile?.id === fileId) await pane.leftPane.openFile(syncTarget.value)
      if (pane.rightPane.currentFile?.id === fileId) await pane.rightPane.openFile(syncTarget.value)
    }
  } catch (error) {
    console.error('동기화 실패:', error)
    if (error.message.includes('동기화 로그인') || error.message.includes('TOKEN_EXPIRED')) {
      auth.isExpired = true // 강제로 모달 노출 (불필요한 login() 연쇄 방지)
    } else {
      alertStore.showAlert('동기화 중 오류가 발생했습니다. ' + error.message, '동기화 오류')
    }
  } finally {
    isSyncing.value = false
    syncTarget.value = null
  }
}
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-w);
  min-width: var(--sidebar-w);
  height: 100%;
  background: var(--bg-surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  transition: width var(--transition), min-width var(--transition), opacity var(--transition);
  overflow: hidden;
  position: relative;
}

/* ─── Thin Bar (Desktop 닫힘) ─── */
.sidebar.is-thin {
  width: 50px;
  min-width: 50px;
}

.sidebar.is-thin .novel-selector,
.sidebar.is-thin .sidebar-files,
.sidebar.is-thin .sidebar-nav,
.sidebar.is-thin .chapter-header,
.sidebar.is-thin .sidebar-footer,
.sidebar.is-thin .error-banner,
.sidebar.is-thin .sidebar-empty-novels,
.sidebar.is-thin .sync-banner {
  display: none;
}

.header-thin {
  justify-content: center;
  padding: 16px 0;
}

.sidebar-toggle-btn {
  font-size: 18px;
  color: var(--text-secondary);
}

.sidebar-toggle-btn:hover {
  color: var(--text-primary);
}

/* ─── Mobile Overlay (덮어쓰기) ─── */
.sidebar.is-mobile {
  position: fixed;
  top: 0;
  left: 0;
  height: 100%;
  z-index: 1000;
  transform: translateX(-100%);
  width: var(--sidebar-w);
  border-right: none;
  box-shadow: none;
}

.sidebar.is-mobile.is-open {
  transform: translateX(0);
  box-shadow: 4px 0 15px rgba(0, 0, 0, 0.5);
}

.sidebar-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.4);
  z-index: 999;
  backdrop-filter: blur(2px);
}

.sidebar.collapsed {
  width: 0;
  min-width: 0;
  opacity: 0;
  pointer-events: none;
}

.sidebar.is-loading .novel-selector,
.sidebar.is-loading .sidebar-files,
.sidebar.is-loading .sidebar-nav,
.sidebar.is-loading .chapter-header button {
  pointer-events: none;
  opacity: 0.6;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 14px;
  border-bottom: 1px solid var(--border-soft);
  height: var(--header-h);
  flex-shrink: 0;
}

.sidebar-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sidebar-icon {
  font-size: 18px;
}

.sidebar-name {
  font-weight: 600;
  font-size: 15px;
}

.radio-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--text-primary);
  font-size: 14px;
}

.radio-label input[type="radio"] {
  accent-color: var(--accent);
  margin: 0;
  width: 16px;
  height: 16px;
}

.radio-label input[type="radio"]:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sidebar-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.user-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}

.user-name {
  font-size: 13px;
  color: var(--text-secondary);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ─── 소설 선택 드롭다운 ─── */
.novel-selector {
  position: relative;
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.novel-selector-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px 4px 0;
}

.novel-dropdown {
  flex: 1;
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
  flex: 1;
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
  padding: 24px 16px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

/* ─── 화 목록 헤더 ─── */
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

.sync-banner {
  display: flex;
  gap: 6px;
  padding: 8px 14px;
  flex-shrink: 0;
  flex-wrap: wrap;
}

.sync-banner .sync-all-btn {
  flex: 1;
}

.sync-all-btn {
  font-size: 11px;
  padding: 5px 10px;
  border-radius: 4px;
  white-space: nowrap;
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

.file-episode {
  font-size: 0.85em;
  color: var(--accent-soft);
  font-weight: 600;
  min-width: 28px;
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

.file-item:hover .file-delete {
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

/* ─── 하단 유저 바 ─── */
.sidebar-footer {
  position: relative;
  border-top: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.user-bottom {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  cursor: pointer;
  transition: background var(--transition);
}

.user-bottom:hover {
  background: var(--bg-hover);
}

.user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  flex-shrink: 0;
}

.offline-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-hover);
  font-size: 14px;
  color: var(--text-muted);
}

.offline-bottom:hover .offline-icon {
  background: var(--accent-glow);
}

.user-info {
  flex: 1;
  overflow: hidden;
}

.user-name-bottom {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-email {
  display: block;
  font-size: 11px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-chevron {
  font-size: 16px;
  color: var(--text-muted);
}

.user-menu-popup {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 8px;
  right: 8px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow);
  z-index: 200;
  animation: slideUp 0.15s ease;
  overflow: hidden;
}

.user-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 14px;
  background: transparent;
  border: none;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
  text-align: left;
}

.user-menu-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.user-menu-item.danger:hover {
  background: rgba(224, 85, 85, 0.1);
  color: var(--danger);
}

.user-menu-divider {
  height: 1px;
  background: var(--border-soft);
  margin: 2px 0;
}

.error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 12px;
  background: rgba(224, 85, 85, 0.15);
  border-bottom: 1px solid rgba(224, 85, 85, 0.3);
  color: var(--danger);
  font-size: 11px;
  line-height: 1.4;
  flex-shrink: 0;
}

.stack-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stack-footer .btn {
  width: 100%;
}

/* ─── 폴더 아코디언 관련 ─── */
.folder-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  cursor: pointer;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-soft);
  transition: background var(--transition);
  user-select: none;
}

.folder-header:hover {
  background: var(--bg-hover);
}

.folder-icon {
  font-size: 14px;
}

.folder-name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.folder-count {
  font-size: 11px;
  color: var(--text-muted);
}

.folder-chevron {
  font-size: 10px;
  color: var(--text-muted);
  width: 12px;
  text-align: center;
}

.folder-content {
  background: rgba(0, 0, 0, 0.02);
  border-bottom: 1px solid var(--border-soft);
}

html[data-theme="dark"] .folder-content {
  background: rgba(255, 255, 255, 0.015);
}

.folder-empty {
  padding: 10px 14px 10px 34px;
  font-size: 12px;
  color: var(--text-muted);
  font-style: italic;
}

.file-indented {
  padding-left: 32px !important;
}

.root-header {
  margin-top: 4px;
  border-top: 1px dashed var(--border-soft);
  background: transparent;
}

.root-header .folder-name {
  color: var(--text-secondary);
  font-weight: 500;
}

/* ─── 탭 네비게이션 ─── */
.sidebar-tabs {
  display: flex;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-soft);
  flex-shrink: 0;
}

.sidebar-tab {
  flex: 1;
  background: transparent;
  border: none;
  padding: 10px 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  transition: all var(--transition);
  border-bottom: 2px solid transparent;
}

.sidebar-tab:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}

.sidebar-tab.active {
  color: var(--accent);
  border-bottom-color: var(--accent);
  background: var(--bg-hover);
}

/* ─── 퀵 메모 패널 ─── */
.quick-memo-panel {
  padding: 12px;
  border-top: 1px solid var(--border-soft);
  background: var(--bg-surface);
  flex-shrink: 0;
}

.quick-memo-header {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.quick-memo-input {
  width: 100%;
  height: 80px;
  resize: none;
  background: var(--bg-base);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 8px;
  font-size: 12px;
  color: var(--text-primary);
  font-family: var(--font-family-prose);
  outline: none;
  transition: border-color var(--transition);
}

.quick-memo-input:focus {
  border-color: var(--accent);
}
</style>
