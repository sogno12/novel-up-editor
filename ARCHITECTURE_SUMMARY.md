# 🏗️ Project Architecture Summary

> 이 파일은 자동 생성되었습니다. AI에게 프로젝트 구조를 설명하는 용도로 사용하세요.

### 📄 src/components/EditorPane.vue
- `handleOutsideClick(e)`: 
- `onScroll()`: 
- `goToNextEpisode(save=false)`: 
- `scrollToTop()`: 
- `scrollToBottom()`: 
- `togglePreview()`: 
- `onInput(e)`: 
- `resizeTextarea()`: 
- `copyMarkdown()`: 
- `startEditTitle()`: 
- `commitTitle()`: 
- `cancelTitle()`: 
- `closeFile()`: 
- `getSyncIcon(status)`: 
- `getSyncTitle(status)`: 
- `triggerSyncAction()`: 
- `toggleWritingType()`: 
- `initSession(content)`: 
- `generateAndSaveLog(fileInfo,saveType='manual')`: 
- `formatTime(date)`: 
- `displayName(name)`: 

### 📄 src/components/GlobalDialog.vue
- `handleBackdropClick()`: 

### 📄 src/components/LogDashboard.vue
- `toggleDate(dateStr)`: 
- `startEditMinutes(log)`: 
- `commitEditMinutes(logId)`: 
- `cancelEditMinutes()`: 
- `toggleWritingType(log)`: 
- `formatDate(dateStr)`: 
- `formatTimeOnly(dateStr)`: 
- `getCharDiffText(log)`: 
- `getCharDiffClass(log)`: 
- `formatDateStr(d)`: 

### 📄 src/components/LoginScreen.vue
- `handleLogin()`: 

### 📄 src/components/PinSetupModal.vue
- `pressKey(num)`: 
- `deleteKey()`: 
- `processSubmit()`: 

### 📄 src/components/PinUnlockModal.vue
- `pressKey(num)`: 
- `deleteKey()`: 
- `goBack()`: 
- `processUnlock()`: 

### 📄 src/components/ProfileSelectionScreen.vue
- `selectProfile(profile)`: 
- `addNewAccount()`: 

### 📄 src/components/SearchPanel.vue
- `displayName(name)`: 
- `highlight(text,query)`: 
- `performSearch()`: 
- `openFile(resultItem)`: 

### 📄 src/components/SettingsModal.vue
- `onHexInput(key,val)`: 
- `resetCustomColors()`: 

### 📄 src/components/sidebar/ChapterTab.vue
- `closeNewFileModal()`: 
- `clearImportSelection()`: 
- `getFilesByFolder(folderId)`: 
- `toggleFolder(folderId)`: 
- `displayName(name)`: 
- `getSyncIcon(status)`: 
- `getSyncTitle(status)`: 
- `startRename(file)`: 
- `commitRename(file)`: 
- `cancelRename()`: 
- `selectImportTarget(isDirectory)`: 
- `handleConfirmModalAction()`: 
- `executeImport()`: 
- `handleFileClick(file)`: 
- `createFile()`: 

### 📄 src/components/sidebar/NovelSelector.vue
- `startRename()`: 
- `commitRename()`: 
- `cancelRename()`: 
- `selectNovel(novel)`: 
- `handleOutsideClick(e)`: 

### 📄 src/components/sidebar/SettingsTab.vue
- `getSettingFilesByFolder(folderId)`: 
- `toggleFolder(folderId)`: 
- `displayName(name)`: 
- `startRename(file)`: 
- `commitRename(file)`: 
- `cancelRename()`: 
- `handleFileClick(file)`: 
- `saveQuickMemo()`: 
- `createSettingFile()`: 

### 📄 src/components/Sidebar.vue
- `openWideWithTab(tab)`: 
- `openNewNovelModal()`: 
- `closeNewNovelModal()`: 
- `confirmGlobalPush()`: 
- `confirmPullAll()`: 
- `doPullAllRemote()`: 
- `handleOutsideClick(e)`: 
- `displayName(name)`: 
- `refreshAll()`: 
- `prevEpisode()`: 
- `nextEpisode()`: 
- `handleCreateNovel()`: 
- `selectFilesForNewNovel(isDirectory)`: 
- `handleImportClick(isDirectory)`: 
- `getUniqueNovelName(baseName)`: 
- `proceedFolderImport()`: 
- `confirmDelete(file)`: 
- `confirmDeleteNovel(novel)`: 
- `handleLogout()`: 
- `handleSyncAction(file)`: 
- `doSyncAction(mode)`: 
- `selectNovel(novel)`: 

### 📄 src/components/TokenExpiredModal.vue
- `handleKeepOffline()`: 
- `handleRelogin()`: 

### 📄 src/components/sidebar/ChapterTab.vue
- `closeNewFileModal()`: 
- `clearImportSelection()`: 
- `getFilesByFolder(folderId)`: 
- `toggleFolder(folderId)`: 
- `displayName(name)`: 
- `getSyncIcon(status)`: 
- `getSyncTitle(status)`: 
- `startRename(file)`: 
- `commitRename(file)`: 
- `cancelRename()`: 
- `selectImportTarget(isDirectory)`: 
- `handleConfirmModalAction()`: 
- `executeImport()`: 
- `handleFileClick(file)`: 
- `createFile()`: 

### 📄 src/components/sidebar/NovelSelector.vue
- `startRename()`: 
- `commitRename()`: 
- `cancelRename()`: 
- `selectNovel(novel)`: 
- `handleOutsideClick(e)`: 

### 📄 src/components/sidebar/SettingsTab.vue
- `getSettingFilesByFolder(folderId)`: 
- `toggleFolder(folderId)`: 
- `displayName(name)`: 
- `startRename(file)`: 
- `commitRename(file)`: 
- `cancelRename()`: 
- `handleFileClick(file)`: 
- `saveQuickMemo()`: 
- `createSettingFile()`: 

### 📄 src/composables/useAutoLock.js
- `useAutoLock()`: 
- `updateActivity()`: 
- `checkIdle()`: 
- `setupListeners()`: 
- `clearListeners()`: 

### 📄 src/composables/useDragAndDrop.js
- `useDragAndDrop(driveStore)`: 
- `onFileDragStart(event,file,renamingIdValue,isLockedValue=false)`: 
- `onDragEnd()`: 
- `onFolderDragOver(event,folderId)`: 
- `onFolderDragLeave(event,folderId)`: 
- `onDropToFolder(event,targetFolderId)`: 

### 📄 src/composables/useEditorPane.js
- `useEditorPane(defaults={})`: 
- `openFile(file)`: 
- `updateContent(val)`: 
- `saveFile(saveType='manual')`: 
- `_startLocalAutoSave()`: 
- `setFont(f)`: 
- `setFontSize(s)`: 
- `setEditorAlign(a)`: 
- `reset()`: 

### 📄 src/stores/auth.js
- `urlToBase64(url)`: 
- `initGIS()`: 
- `_setupClient()`: 
- `enterDevMode()`: 
- `initAuth()`: 
- `login()`: 
- `_fetchProfile()`: 
- `checkSyncQueueBeforeLogout()`: 
- `switchProfile()`: 
- `logout()`: 
- `expireSession()`: 

### 📄 src/stores/drive.js
- `authHeader()`: 
- `enqueue(fileId)`: 
- `fetchWithAuth(url,options={})`: 
- `generateLocalId()`: 
- `findOrCreateRootFolder()`: 
- `listNovelsLocal()`: 
- `listNovelsRemote()`: 
- `listNovels()`: 
- `_dumpLocalFileTree(triggerLabel)`: 
- `_cleanupOrphans()`: 
- `selectNovel(novel)`: 
- `listFiles(folderId)`: 
- `getFileContent(fileId)`: 
- `createNovel(name)`: 
- `getOrCreateLogFile()`: 
- `readLogFile(fileId)`: 
- `updateLogFile(fileId,logs)`: 
- `createFile(name,options={})`: 
- `renameFile(fileId,newName)`: 
- `deleteFile(fileId)`: 
- `deleteFileDirect(fileId)`: 
- `moveFile(fileId,newChapterId)`: 
- `deleteNovel(novelId)`: 
- `pushNovel(novel)`: 
- `renameNovel(novelId,newName)`: 
- `pushFile(file,skipLogUpload=false)`: 
- `_doPushFile(file,skipLogUpload)`: 
- `pullFile(file)`: 
- `updateFile(fileId,content)`: 
- `resetStore()`: 
- `enqueueImportedFiles(novelId,importedFilesArray,targetChapterId=null)`: 
- `promise(async()`: 

### 📄 src/stores/local.js
- `getAllProfiles()`: 
- `addProfile(profileData)`: 
- `getProfile(id)`: 
- `mountUserDatabase(profileId,rawPin)`: 
- `unmountUserDatabase()`: 
- `saveFileLocal(file)`: 
- `getFileLocal(fileId)`: 
- `getAllFilesLocal()`: 
- `saveNovelsLocal(novelsList)`: 
- `getNovelsLocal()`: 
- `saveLogsLocal(logs)`: 
- `getLogsLocal()`: 
- `deleteFileLocal(fileId)`: 
- `wipeAllData()`: 

### 📄 src/stores/pane.js
- `makeDefaults()`: 
- `setActivePane(side)`: 
- `toggleSplit()`: 
- `openInActive(file)`: 
- `handleResize()`: 
- `toggleSidebar()`: 
- `saveAllDirtyFiles()`: 
- `resetPanes()`: 

### 📄 src/stores/settings.js
- `applyAll()`: 
- `applyTheme(t)`: 
- `buildCustomVars()`: 
- `applyFont(f)`: 
- `applyFontSize(s)`: 
- `applyEditorWidth(w)`: 
- `applyEditorAlign(a)`: 
- `setLineHeight(h)`: 
- `setParagraphSpacing(p)`: 
- `setEditorPadding(p)`: 
- `setTheme(t)`: 
- `setCustomColor(varName,value)`: 
- `setFont(f)`: 
- `setFontSize(s)`: 
- `setEditorWidth(w)`: 
- `setEditorAlign(a)`: 
- `setAutosaveEnabled(e)`: 
- `setAutosaveMinutes(m)`: 
- `setAutoLockTimeout(m)`: 
- `save()`: 
- `saved(()`: 

### 📄 src/stores/syncQueue.js
- `hydrateQueue()`: 
- `enqueue(fileId)`: 
- `processQueue()`: 
- `handleUpload(fileId,driveStore)`: 

### 📄 src/stores/uiStore.js
- `showAlert(msg,msgTitle='알림')`: 
- `showConfirm({title:t='확인',message:m,confirmLabel:cl='확인',danger:d=false})`: 
- `resolveConfirm(result)`: 
- `showLoading(msg='데이터를처리하는중...')`: 
- `hideDialog(force=false)`: 
- `_close()`: 

### 📄 src/utils/crypto.js
- `hashPin(pin)`: 
- `encryptData(data,key)`: 
- `decryptData(ciphertext,key)`: 

### 📄 src/utils/encoding.js
- `readFileWithEncodingFallback(file)`: 

### 📄 src/utils/fileImport.js
- `importViaTauri(isDirectory=false)`: 
- `importViaWeb(isDirectory=false)`: 
- `openLocalImportDialog(isDirectory=false)`: 
- `isTauri()`: 

### 📄 src/components/EditorPane.vue
- `handleOutsideClick(e)`: 
- `onScroll()`: 
- `goToNextEpisode(save=false)`: 
- `scrollToTop()`: 
- `scrollToBottom()`: 
- `togglePreview()`: 
- `onInput(e)`: 
- `resizeTextarea()`: 
- `copyMarkdown()`: 
- `startEditTitle()`: 
- `commitTitle()`: 
- `cancelTitle()`: 
- `closeFile()`: 
- `getSyncIcon(status)`: 
- `getSyncTitle(status)`: 
- `triggerSyncAction()`: 
- `toggleWritingType()`: 
- `initSession(content)`: 
- `generateAndSaveLog(fileInfo,saveType='manual')`: 
- `formatTime(date)`: 
- `displayName(name)`: 

### 📄 src/components/GlobalDialog.vue
- `handleBackdropClick()`: 

### 📄 src/components/LogDashboard.vue
- `toggleDate(dateStr)`: 
- `startEditMinutes(log)`: 
- `commitEditMinutes(logId)`: 
- `cancelEditMinutes()`: 
- `toggleWritingType(log)`: 
- `formatDate(dateStr)`: 
- `formatTimeOnly(dateStr)`: 
- `getCharDiffText(log)`: 
- `getCharDiffClass(log)`: 
- `formatDateStr(d)`: 

### 📄 src/components/LoginScreen.vue
- `handleLogin()`: 

### 📄 src/components/PinSetupModal.vue
- `pressKey(num)`: 
- `deleteKey()`: 
- `processSubmit()`: 

### 📄 src/components/PinUnlockModal.vue
- `pressKey(num)`: 
- `deleteKey()`: 
- `goBack()`: 
- `processUnlock()`: 

### 📄 src/components/ProfileSelectionScreen.vue
- `selectProfile(profile)`: 
- `addNewAccount()`: 

### 📄 src/components/SearchPanel.vue
- `displayName(name)`: 
- `highlight(text,query)`: 
- `performSearch()`: 
- `openFile(resultItem)`: 

### 📄 src/components/SettingsModal.vue
- `onHexInput(key,val)`: 
- `resetCustomColors()`: 

### 📄 src/components/sidebar/ChapterTab.vue
- `closeNewFileModal()`: 
- `clearImportSelection()`: 
- `getFilesByFolder(folderId)`: 
- `toggleFolder(folderId)`: 
- `displayName(name)`: 
- `getSyncIcon(status)`: 
- `getSyncTitle(status)`: 
- `startRename(file)`: 
- `commitRename(file)`: 
- `cancelRename()`: 
- `selectImportTarget(isDirectory)`: 
- `handleConfirmModalAction()`: 
- `executeImport()`: 
- `handleFileClick(file)`: 
- `createFile()`: 

### 📄 src/components/sidebar/NovelSelector.vue
- `startRename()`: 
- `commitRename()`: 
- `cancelRename()`: 
- `selectNovel(novel)`: 
- `handleOutsideClick(e)`: 

### 📄 src/components/sidebar/SettingsTab.vue
- `getSettingFilesByFolder(folderId)`: 
- `toggleFolder(folderId)`: 
- `displayName(name)`: 
- `startRename(file)`: 
- `commitRename(file)`: 
- `cancelRename()`: 
- `handleFileClick(file)`: 
- `saveQuickMemo()`: 
- `createSettingFile()`: 

### 📄 src/components/Sidebar.vue
- `openWideWithTab(tab)`: 
- `openNewNovelModal()`: 
- `closeNewNovelModal()`: 
- `confirmGlobalPush()`: 
- `confirmPullAll()`: 
- `doPullAllRemote()`: 
- `handleOutsideClick(e)`: 
- `displayName(name)`: 
- `refreshAll()`: 
- `prevEpisode()`: 
- `nextEpisode()`: 
- `handleCreateNovel()`: 
- `selectFilesForNewNovel(isDirectory)`: 
- `handleImportClick(isDirectory)`: 
- `getUniqueNovelName(baseName)`: 
- `proceedFolderImport()`: 
- `confirmDelete(file)`: 
- `confirmDeleteNovel(novel)`: 
- `handleLogout()`: 
- `handleSyncAction(file)`: 
- `doSyncAction(mode)`: 
- `selectNovel(novel)`: 

### 📄 src/components/TokenExpiredModal.vue
- `handleKeepOffline()`: 
- `handleRelogin()`: 

### 📄 src/composables/useAutoLock.js
- `useAutoLock()`: 
- `updateActivity()`: 
- `checkIdle()`: 
- `setupListeners()`: 
- `clearListeners()`: 

### 📄 src/composables/useDragAndDrop.js
- `useDragAndDrop(driveStore)`: 
- `onFileDragStart(event,file,renamingIdValue,isLockedValue=false)`: 
- `onDragEnd()`: 
- `onFolderDragOver(event,folderId)`: 
- `onFolderDragLeave(event,folderId)`: 
- `onDropToFolder(event,targetFolderId)`: 

### 📄 src/composables/useEditorPane.js
- `useEditorPane(defaults={})`: 
- `openFile(file)`: 
- `updateContent(val)`: 
- `saveFile(saveType='manual')`: 
- `_startLocalAutoSave()`: 
- `setFont(f)`: 
- `setFontSize(s)`: 
- `setEditorAlign(a)`: 
- `reset()`: 

### 📄 src/stores/auth.js
- `urlToBase64(url)`: 
- `initGIS()`: 
- `_setupClient()`: 
- `enterDevMode()`: 
- `initAuth()`: 
- `login()`: 
- `_fetchProfile()`: 
- `checkSyncQueueBeforeLogout()`: 
- `switchProfile()`: 
- `logout()`: 
- `expireSession()`: 

### 📄 src/stores/drive.js
- `authHeader()`: 
- `enqueue(fileId)`: 
- `fetchWithAuth(url,options={})`: 
- `generateLocalId()`: 
- `findOrCreateRootFolder()`: 
- `listNovelsLocal()`: 
- `listNovelsRemote()`: 
- `listNovels()`: 
- `_dumpLocalFileTree(triggerLabel)`: 
- `_cleanupOrphans()`: 
- `selectNovel(novel)`: 
- `listFiles(folderId)`: 
- `getFileContent(fileId)`: 
- `createNovel(name)`: 
- `getOrCreateLogFile()`: 
- `readLogFile(fileId)`: 
- `updateLogFile(fileId,logs)`: 
- `createFile(name,options={})`: 
- `renameFile(fileId,newName)`: 
- `deleteFile(fileId)`: 
- `deleteFileDirect(fileId)`: 
- `moveFile(fileId,newChapterId)`: 
- `deleteNovel(novelId)`: 
- `pushNovel(novel)`: 
- `renameNovel(novelId,newName)`: 
- `pushFile(file,skipLogUpload=false)`: 
- `_doPushFile(file,skipLogUpload)`: 
- `pullFile(file)`: 
- `updateFile(fileId,content)`: 
- `resetStore()`: 
- `enqueueImportedFiles(novelId,importedFilesArray,targetChapterId=null)`: 
- `promise(async()`: 

### 📄 src/stores/local.js
- `getAllProfiles()`: 
- `addProfile(profileData)`: 
- `getProfile(id)`: 
- `mountUserDatabase(profileId,rawPin)`: 
- `unmountUserDatabase()`: 
- `saveFileLocal(file)`: 
- `getFileLocal(fileId)`: 
- `getAllFilesLocal()`: 
- `saveNovelsLocal(novelsList)`: 
- `getNovelsLocal()`: 
- `saveLogsLocal(logs)`: 
- `getLogsLocal()`: 
- `deleteFileLocal(fileId)`: 
- `wipeAllData()`: 

### 📄 src/stores/pane.js
- `makeDefaults()`: 
- `setActivePane(side)`: 
- `toggleSplit()`: 
- `openInActive(file)`: 
- `handleResize()`: 
- `toggleSidebar()`: 
- `saveAllDirtyFiles()`: 
- `resetPanes()`: 

### 📄 src/stores/settings.js
- `applyAll()`: 
- `applyTheme(t)`: 
- `buildCustomVars()`: 
- `applyFont(f)`: 
- `applyFontSize(s)`: 
- `applyEditorWidth(w)`: 
- `applyEditorAlign(a)`: 
- `setLineHeight(h)`: 
- `setParagraphSpacing(p)`: 
- `setEditorPadding(p)`: 
- `setTheme(t)`: 
- `setCustomColor(varName,value)`: 
- `setFont(f)`: 
- `setFontSize(s)`: 
- `setEditorWidth(w)`: 
- `setEditorAlign(a)`: 
- `setAutosaveEnabled(e)`: 
- `setAutosaveMinutes(m)`: 
- `setAutoLockTimeout(m)`: 
- `save()`: 
- `saved(()`: 

### 📄 src/stores/syncQueue.js
- `hydrateQueue()`: 
- `enqueue(fileId)`: 
- `processQueue()`: 
- `handleUpload(fileId,driveStore)`: 

### 📄 src/stores/uiStore.js
- `showAlert(msg,msgTitle='알림')`: 
- `showConfirm({title:t='확인',message:m,confirmLabel:cl='확인',danger:d=false})`: 
- `resolveConfirm(result)`: 
- `showLoading(msg='데이터를처리하는중...')`: 
- `hideDialog(force=false)`: 
- `_close()`: 

### 📄 src/utils/crypto.js
- `hashPin(pin)`: 
- `encryptData(data,key)`: 
- `decryptData(ciphertext,key)`: 

### 📄 src/utils/encoding.js
- `readFileWithEncodingFallback(file)`: 

### 📄 src/utils/fileImport.js
- `importViaTauri(isDirectory=false)`: 
- `importViaWeb(isDirectory=false)`: 
- `openLocalImportDialog(isDirectory=false)`: 
- `isTauri()`: 

