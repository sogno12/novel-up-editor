import { readFileWithEncodingFallback } from './encoding'
import { useUiStore } from '../stores/uiStore'

// 현재 환경이 Tauri인지 확인하는 헬퍼 함수
const isTauri = () => {
    return Boolean(
        typeof window !== 'undefined' &&
        window.__TAURI_IPC__ !== undefined
    )
}

/**
 * Tauri(데스크탑) 전용: OS 네이티브 팝업으로 파일/폴더 선택
 */
async function importViaTauri(isDirectory = false) {
    try {
        // [수정] Vite v7 호환을 위해 루트 모듈에서 한 번에 가져오기
        const tauriApi = await import('@tauri-apps/api')
        const { open } = tauriApi.dialog
        const { documentDir } = tauriApi.path
        const { readDir, readBinaryFile } = tauriApi.fs // [중요] v1에서는 readFile이 아닌 readBinaryFile 사용

        const selectedPath = await open({
            multiple: !isDirectory,
            directory: isDirectory,
            defaultPath: await documentDir(),
            filters: isDirectory ? [] : [{ name: 'Text / Markdown', extensions: ['md', 'txt'] }]
        })

        if (!selectedPath) return { files: [], folderName: null }

        const pathsToRead = []
        let skippedCount = 0
        let targetFolderName = null

        if (isDirectory) {
            // 경로에서 가장 끝 폴더명 추출
            const normalizedPath = typeof selectedPath === 'string' ? selectedPath : selectedPath[0];
            targetFolderName = normalizedPath.split(/[\\/]/).filter(Boolean).pop() || '가져온 폴더'
            
            // 폴더 통째로 선택 시: 1-depth 파일들만 가져옵니다.
            const entries = await readDir(selectedPath)
            for (const entry of entries) {
                if (entry.children) continue // 하위 폴더는 스킵
                if (entry.name && (entry.name.toLowerCase().endsWith('.md') || entry.name.toLowerCase().endsWith('.txt'))) {
                    pathsToRead.push(entry.path)
                } else if (entry.name) {
                    skippedCount++
                }
            }
        } else {
            // 파일(들) 선택 시
            const paths = Array.isArray(selectedPath) ? selectedPath : [selectedPath]
            for (const path of paths) {
                if (path.toLowerCase().endsWith('.md') || path.toLowerCase().endsWith('.txt')) {
                    pathsToRead.push(path)
                } else {
                    skippedCount++
                }
            }
        }

        if (skippedCount > 0) {
            useUiStore().showAlert(`지원하지 않는 포맷의 파일 ${skippedCount}개는 제외되었습니다.\n(※ .md 및 .txt 파일만 가져올 수 있습니다)`, "가져오기 알림")
        }

        const results = []
        for (const filePath of pathsToRead) {
            try {
                // [수정] 인코딩 깨짐 방지를 위해 바이너리(Uint8Array)로 읽기
                const uint8Array = await readBinaryFile(filePath)

                // FileReader가 요구하는 Blob 포맷으로 래핑
                const fileBlob = new Blob([uint8Array])

                // 파일명 추출 (플랫폼별 구분자 처리)
                const fileName = filePath.split(/[\\/]/).pop()

                // 가짜 name 프로퍼티 주입 (encoding.js 참조용)
                Object.defineProperty(fileBlob, 'name', {
                    value: fileName,
                    writable: false
                })

                const content = await readFileWithEncodingFallback(fileBlob)

                let finalName = fileName;
                if (fileName.toLowerCase().endsWith('.txt')) {
                    finalName = fileName.slice(0, -4) + '.md';
                } else if (!fileName.toLowerCase().endsWith('.md')) {
                    finalName = fileName + '.md';
                }

                results.push({
                    name: finalName,
                    content
                })
            } catch (err) {
                console.warn(`[Tauri Import] ${filePath} 읽기 실패.`, err)
            }
        }
        return { files: results, folderName: targetFolderName }

    } catch (e) {
        console.error("Tauri 모듈 호출 실패 (웹 환경이거나 권한 문제)", e)
        return { files: [], folderName: null }
    }
}

/**
 * Web(PWA) 전용: 숨겨진 <input>을 이용한 파일 선택
 */
async function importViaWeb(isDirectory = false) {
    return new Promise((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.style.display = 'none'

        if (isDirectory) {
            input.webkitdirectory = true
        } else {
            input.multiple = true
            input.accept = '.md,.txt'
        }

        document.body.appendChild(input)

        input.onchange = async (e) => {
            const files = Array.from(e.target.files || [])
            const results = []
            let skippedCount = 0
            let targetFolderName = null

            if (isDirectory && files.length > 0 && files[0].webkitRelativePath) {
                targetFolderName = files[0].webkitRelativePath.split('/')[0] || '가져온 폴더'
            }

            for (const file of files) {
                // 텍스트 포맷 필터링
                if (!file.name.toLowerCase().endsWith('.md') && !file.name.toLowerCase().endsWith('.txt')) {
                    skippedCount++
                    continue
                }

                try {
                    // EUC-KR 폴백 인코딩 감지기 적용
                    const content = await readFileWithEncodingFallback(file)
                    let finalName = file.name;
                    if (file.name.toLowerCase().endsWith('.txt')) {
                        finalName = file.name.slice(0, -4) + '.md';
                    } else if (!file.name.toLowerCase().endsWith('.md')) {
                        finalName = file.name + '.md';
                    }

                    results.push({
                        name: finalName,
                        content
                    })
                } catch (err) {
                    console.warn(`[Web Import] ${file.name} 읽기 실패.`, err)
                }
            }

            if (skippedCount > 0) {
                useUiStore().showAlert(`지원하지 않는 포맷의 파일 ${skippedCount}개는 제외되었습니다.\n(※ .md 및 .txt 파일만 가져올 수 있습니다)`, "가져오기 알림")
            }

            document.body.removeChild(input)
            resolve({ files: results, folderName: targetFolderName })
        }

        input.oncancel = () => {
            if (document.body.contains(input)) {
                document.body.removeChild(input)
            }
            resolve({ files: [], folderName: null })
        }

        input.click()
    })
}

/**
 * 🛠️ 앱 전체에서 사용하는 통합 호출부
 */
export async function openLocalImportDialog(isDirectory = false) {
    if (isTauri()) {
        return await importViaTauri(isDirectory)
    } else {
        return await importViaWeb(isDirectory)
    }
}