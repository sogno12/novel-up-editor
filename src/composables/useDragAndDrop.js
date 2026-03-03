import { ref } from 'vue'

export function useDragAndDrop(driveStore) {
    const dragOverFolderId = ref(null) // 현재 hover 중인 폴더 ID ('__root__' 포함)
    const isDragging = ref(false)      // 드래그 중 여부 (루트 드롭존 표시용)
    let dragFileId = null              // 드래그 중인 파일 ID

    // renamingId: 수정 모드 중인지 판단하기 위한 Vue ref
    // isLocked: UI 잠금 상태(동기화 중 등)인지 판단하기 위한 Vue ref (선택사항)
    function onFileDragStart(event, file, renamingId, isLocked = { value: false }) {
        if (isLocked.value) {
            event.preventDefault()
            return
        }

        // 수정 모드 중엔 드래그 비활성
        if (renamingId && renamingId.value === file.id) {
            event.preventDefault()
            return
        }

        dragFileId = file.id
        isDragging.value = true
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', file.id)
    }

    function onDragEnd() {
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
        dragOverFolderId.value = null
        isDragging.value = false

        const fileId = event.dataTransfer.getData('text/plain') || dragFileId
        dragFileId = null

        if (!fileId) return

        // 자기 자신 폴더로 이동 시 무시 (driveStore.files 참조 가능하다고 가정)
        // driveStore 외에도 외부에서 검증할 수 있도록 설계 가능하지만,
        // 여기서는 driveStore.files.find를 그대로 사용합니다.
        const file = driveStore.files.find(f => f.id === fileId)
        if (!file) return

        const currentFolderId = file.chapterId || null
        if (currentFolderId === targetFolderId) return

        const { useUiStore } = await import('../stores/uiStore')
        const ui = useUiStore()
        ui.showLoading('파일 이동 중...')
        try {
            await driveStore.moveFile(fileId, targetFolderId)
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
