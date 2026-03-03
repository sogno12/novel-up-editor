import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ES 모듈 환경에서는 __dirname이 없으므로 직접 생성합니다.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 📂 탐색할 폴더 리스트 (여기서 편하게 수정하세요!)
const TARGET_FOLDERS = [
    'src/components',
    'src/components/sidebar',
    'src/composables',
    'src/stores',
    'src/utils',
    'src'
];

const OUTPUT_FILE = 'ARCHITECTURE_SUMMARY.md';

const REGEX_FUNCTION = /function\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\s*\(([^)]*)\)/g;
const REGEX_ARROW_FUNC = /(?:const|let|var)\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\s*=\s*(?:async\s+)?\(([^)]*)\)\s*=>/g;
const REGEX_ARROW_FUNC_NO_PAREN = /(?:const|let|var)\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\s*=\s*(?:async\s+)?([a-zA-Z_$][0-9a-zA-Z_$]*)\s*=>/g;

let markdownContent = '# 🏗️ Project Architecture Summary\n\n> 이 파일은 자동 생성되었습니다. AI에게 프로젝트 구조를 설명하는 용도로 사용하세요.\n\n';

function extractFunctions(content) {
    const functions = [];
    let match;

    while ((match = REGEX_FUNCTION.exec(content)) !== null) {
        functions.push(`- \`${match[1]}(${match[2].replace(/\s+/g, '')})\`: `);
    }

    while ((match = REGEX_ARROW_FUNC.exec(content)) !== null) {
        functions.push(`- \`${match[1]}(${match[2].replace(/\s+/g, '')})\`: `);
    }

    while ((match = REGEX_ARROW_FUNC_NO_PAREN.exec(content)) !== null) {
        functions.push(`- \`${match[1]}(${match[2]})\`: `);
    }

    return [...new Set(functions)];
}

function scanDirectory(dir) {
    if (!fs.existsSync(dir)) {
        console.warn(`⚠️ 폴더를 찾을 수 없습니다: ${dir}`);
        return;
    }

    const files = fs.readdirSync(dir);

    files.forEach(file => {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            scanDirectory(fullPath);
        } else if (file.endsWith('.js') || file.endsWith('.vue')) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            const extracted = extractFunctions(content);

            if (extracted.length > 0) {
                // 프로젝트 루트 기준의 상대 경로로 깔끔하게 표시
                const relativePath = path.relative(__dirname, fullPath).replace(/\\/g, '/');
                markdownContent += `### 📄 ${relativePath}\n`;
                markdownContent += extracted.join('\n') + '\n\n';
            }
        }
    });
}

console.log('🔍 파일 스캔을 시작합니다...');

TARGET_FOLDERS.forEach(folder => {
    const rootPath = path.join(__dirname, folder);
    scanDirectory(rootPath);
});

fs.writeFileSync(path.join(__dirname, OUTPUT_FILE), markdownContent, 'utf-8');
console.log(`✅ 완료! ${OUTPUT_FILE} 파일이 생성되었습니다.`);