export const BOOT_MESSAGES = [
    "연필을 깎는 중...",
    "잉크를 채우는 중...",
    "마감 요정을 부르는 중...",
    "주인공을 깨우는 중...",
    "빈 페이지를 준비하는 중...",
];

export const SYNC_MESSAGES = [
    "원고를 드라이브 금고에 보관하는 중...",
    "클라우드 척척박사가 원고를 정리하는 중...",
    "소중한 글자를 구름 위로 올리는 중...",
    "동기화 요정이 열심히 일하는 중...",
    "우주 어딘가에 원고를 백업하는 중...",
];

export const LOAD_MESSAGES = [
    "영감을 끌어모으는 중...",
    "문장을 엮는 중...",
    "독자를 기다리게 할 멋진 이야기를 옮기는 중...",
    "잠시 커피 한 모금 마시는 중...",
    "마법같은 단어들을 불러오는 중...",
];

export function getRandomLoadingMessage(context = 'load') {
    let list = LOAD_MESSAGES;
    if (context === 'boot') list = BOOT_MESSAGES;
    if (context === 'sync') list = SYNC_MESSAGES;

    return list[Math.floor(Math.random() * list.length)];
}
