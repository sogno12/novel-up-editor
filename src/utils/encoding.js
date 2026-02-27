/**
 * 유틸리티: 파일 인코딩 감지 및 파일 읽기 (UTF-8 우선, 실패 시 EUC-KR 폴백)
 * 
 * 구형 윈도우 메모장에서 작성된 .txt 파일은 거의 다 EUC-KR(CP949)로 되어 있음.
 * 자바스크립트는 기본적으로 모든 텍스트를 UTF-8로만 처리하려 하기 때문에 
 * EUC-KR 파일을 일반적인 file.text()로 읽으면 폰트가 완전히 깨지는 현상(Mojibake) 발생.
 */

export async function readFileWithEncodingFallback(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        // 1. ArrayBuffer 형태로 바이트 원형(Raw bytes)을 읽음
        reader.onload = (e) => {
            const buffer = e.target.result;

            try {
                // 2. 일단 UTF-8로 변환 시도 
                // { fatal: true } 옵션을 주면 UTF-8 포맷이 아닐 때 에러를 강제로 던짐
                const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
                const utf8Text = utf8Decoder.decode(buffer);
                resolve(utf8Text); // 성공하면 리턴
            } catch (err) {
                // 3. UTF-8 디코딩에 실패했다면? -> 백이면 백 한국 구형 ANSI(EUC-KR/CP949) 임.
                console.warn(`[Encoding] ${file.name} - UTF-8 디코딩 실패. EUC-KR로 폴백 시도합니다.`);
                try {
                    const euckrDecoder = new TextDecoder("euc-kr");
                    const euckrText = euckrDecoder.decode(buffer);
                    resolve(euckrText);
                } catch (fallbackErr) {
                    console.error("[Encoding] 지원하지 않는 인코딩이거나 파일이 손상되었습니다.", fallbackErr);
                    reject(fallbackErr);
                }
            }
        };

        reader.onerror = (e) => reject(e);
        reader.readAsArrayBuffer(file);
    });
}
