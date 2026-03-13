import { ref } from 'vue'

export function useDragAndDrop(novelsStore) {
    const dragOverFolderId = ref(null) // 현재 hover 중인 폴더 ID ('__root__' 포함)
    const isDragging = ref(false)      // 드래그 중 여부 (루트 드롭존 표시용)
    let dragFileId = null              // 드래그 중인 파일 ID

    // renamingId: 수정 모드 중인지 판단하기 위한 Vue ref
    // isLocked: UI 잠금 상태(동기화 중 등)인지 판단하기 위한 Vue ref (선택사항)
    function onFileDragStart(event, file, renamingIdValue, isLockedValue = false) {
        console.log(`[DnD] onFileDragStart: file=${file?.name}, isLocked=${isLockedValue} (type=${typeof isLockedValue}), renamingId=${renamingIdValue}, fileId=${file?.id}`)

        if (isLockedValue) {
            console.log('[DnD] ❌ 드래그 차단: isLocked=true')
            event.preventDefault()
            return
        }

        // 수정 모드 중엔 드래그 비활성
        if (renamingIdValue === file.id) {
            console.log('[DnD] ❌ 드래그 차단: 수정 모드 중')
            event.preventDefault()
            return
        }

        dragFileId = file.id
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', file.id)

        // [FIX] isDragging 상태 변경을 지연: 동기적으로 설정하면
        // Vue가 즉시 re-render(루트 드롭존 display 변경 등)하여
        // 브라우저가 드래그 중인 DOM 노드를 잃어버리고 dragend가 즉시 발생함
        requestAnimationFrame(() => {
            isDragging.value = true
        })
        console.log(`[DnD] ✅ 드래그 시작: fileId=${file.id}`)
    }

    function onDragEnd() {
        console.log('[DnD] onDragEnd')
        dragFileId = null
        isDragging.value = false
        dragOverFolderId.value = null
    }

    function onFolderDragOver(event, folderId) {
        event.preventDefault() // 기본 동작 취소해야 drop 이벤트가 발생함
        if (!dragFileId) return
        dragOverFolderId.value = folderId
    }

    function onFolderDragLeave(event, folderId) {
        // relatedTarget이 같은 폴더 내부인 경우 무시 (자식 요소 hover 시 dragleave 오발동 방지)
        if (dragOverFolderId.value === folderId) {
            dragOverFolderId.value = null
        }
    }

    async function onDropToFolder(event, targetFolderId) {
        console.log(`[DnD] onDropToFolder: targetFolderId=${targetFolderId}, dragFileId=${dragFileId}`)
        dragOverFolderId.value = null
        isDragging.value = false

        const fileId = event.dataTransfer.getData('text/plain') || dragFileId
        dragFileId = null

        if (!fileId) {
            console.log('[DnD] ❌ 드롭 무시: fileId 없음')
            return
        }

        // 자기 자신 폴더로 이동 시 무시 (novelsStore.files 참조 가능하다고 가정)
        const file = novelsStore.files.find(f => f.id === fileId)
        if (!file) {
            console.log('[DnD] ❌ 드롭 무시: 파일 찾을 수 없음')
            return
        }

        const currentFolderId = file.chapterId || null
        if (currentFolderId === targetFolderId) {
            console.log('[DnD] ❌ 드롭 무시: 같은 폴더')
            return
        }

        console.log(`[DnD] ✅ 이동 실행: ${file.name} → folderId=${targetFolderId}`)
        const { useUiStore } = await import('../stores/uiStore')
        const ui = useUiStore()
        ui.showLoading('파일 이동 중...')
        try {
            await novelsStore.moveFile(fileId, targetFolderId)
        } finally {
            ui.hideDialog()
        }
    }

    return {
        dragOverFolderId,
        isDragging,
        onFileDragStart,
        onDragEnd,
        onFolderDragOver,
        onFolderDragLeave,
        onDropToFolder
    }
}
