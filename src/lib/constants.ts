// Re:wind 공통 목록과 색상 (지시서 4·5장)

export const CONTENT_TYPES = [
  "책", "웹소설", "웹툰", "영화", "드라마", "예능·프로그램", "공연", "전시",
  "음악", "앨범", "게임", "유튜브·숏폼", "SNS·밈", "광고", "마케팅",
  "팝업스토어", "디자인", "기타",
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];

export type NoteColor = "yellow" | "sage" | "pink" | "blue" | "lavender";

/** 포스트잇 색 이름 → 실제 색 */
export const NOTE_COLORS: Record<NoteColor, string> = {
  yellow: "#DDF163",
  sage: "#BDF2CF",
  pink: "#F49BB4",
  blue: "#9CC2FF",
  lavender: "#C7B4F3",
};

/** 표지·카드 색 한 벌: 바탕과 그 위 글자색 */
export type CardTheme = { bg: string; ink: string };

/** 콘텐츠 종류별 카드 색 (표지 사진이 없거나 색을 못 뽑았을 때) */
const CONTENT_THEMES: Record<string, CardTheme> = {
  lime: { bg: "#DDF163", ink: "#000000" },
  orange: { bg: "#FF5B1F", ink: "#000000" },
  lilac: { bg: "#C7B4F3", ink: "#000000" },
  mint: { bg: "#BDF2CF", ink: "#000000" },
  forest: { bg: "#0E4A2B", ink: "#BDF2CF" },
  cobalt: { bg: "#2F6BFF", ink: "#FFFFFF" },
  rose: { bg: "#F49BB4", ink: "#000000" },
  mustard: { bg: "#E6B935", ink: "#000000" },
  grey: { bg: "#D4D4D0", ink: "#000000" },
};
const CONTENT_THEME_OF: Record<ContentType, keyof typeof CONTENT_THEMES> = {
  책: "lime", 웹소설: "lime", 웹툰: "cobalt", 영화: "orange", 드라마: "orange", "예능·프로그램": "orange",
  공연: "lilac", 전시: "lilac", 음악: "mint", 앨범: "forest", 게임: "mustard",
  "유튜브·숏폼": "rose", "SNS·밈": "rose", 광고: "cobalt", 마케팅: "cobalt", 팝업스토어: "rose", 디자인: "lilac", 기타: "grey",
};
export function contentTheme(type?: string): CardTheme {
  return CONTENT_THEMES[CONTENT_THEME_OF[type as ContentType] ?? "grey"];
}

export type PointGroup = "이야기" | "말과 글" | "감각" | "기획" | "시대" | "기타";

export const POINT_GROUPS: { group: PointGroup; points: string[]; color: NoteColor }[] = [
  { group: "이야기", points: ["캐릭터", "서사", "스토리"], color: "yellow" },
  { group: "말과 글", points: ["대사", "가사", "문장"], color: "pink" },
  { group: "감각", points: ["비주얼", "사운드", "연출"], color: "blue" },
  { group: "기획", points: ["콘셉트", "마케팅"], color: "sage" },
  { group: "시대", points: ["밈", "타이밍"], color: "lavender" },
  { group: "기타", points: ["기타"], color: "yellow" },
];

/** 포인트 이름으로 그룹 색을 찾습니다. 모르는 포인트(직접 입력)는 기타 그룹 색 */
export function noteColorOfPoint(point: string): NoteColor {
  return POINT_GROUPS.find((g) => g.points.includes(point))?.color ?? "yellow";
}

/** 콘텐츠 종류별 자동 생성 표지 색 (비슷한 성격끼리 같은 색) */
export const CONTENT_TYPE_COLORS: Record<ContentType, NoteColor> = {
  책: "yellow",
  웹소설: "yellow",
  웹툰: "pink",
  영화: "blue",
  드라마: "blue",
  "예능·프로그램": "blue",
  공연: "lavender",
  전시: "lavender",
  음악: "pink",
  앨범: "pink",
  게임: "sage",
  "유튜브·숏폼": "lavender",
  "SNS·밈": "lavender",
  광고: "sage",
  마케팅: "sage",
  팝업스토어: "sage",
  디자인: "yellow",
  기타: "blue",
};

export type PointDirection = "liked" | "disliked" | "both";

export const POINT_DIRECTIONS: { value: PointDirection; label: string }[] = [
  { value: "liked", label: "좋았던 점" },
  { value: "disliked", label: "아쉬웠던 점" },
  { value: "both", label: "둘 다" },
];

/** 포인트 전체 목록 (기타 제외) */
export const ALL_POINTS = POINT_GROUPS.filter((g) => g.group !== "기타").flatMap((g) => g.points);

/** 콘텐츠별로 먼저 보여 줄 포인트 */
const FIRST_POINTS: Partial<Record<ContentType, string[]>> = {
  책: ["문장", "캐릭터", "서사"],
  웹소설: ["문장", "캐릭터", "서사"],
  영화: ["캐릭터", "서사", "연출", "대사"],
  드라마: ["캐릭터", "서사", "연출", "대사"],
  웹툰: ["캐릭터", "서사", "연출", "대사"],
  "예능·프로그램": ["캐릭터", "서사", "연출", "대사"],
  음악: ["가사", "사운드", "콘셉트", "비주얼"],
  앨범: ["가사", "사운드", "콘셉트", "비주얼"],
  공연: ["연출", "비주얼", "콘셉트"],
  전시: ["연출", "비주얼", "콘셉트"],
  게임: ["스토리", "비주얼", "사운드", "캐릭터"],
  "유튜브·숏폼": ["밈", "타이밍", "콘셉트"],
  "SNS·밈": ["밈", "타이밍", "콘셉트"],
  광고: ["콘셉트", "마케팅", "비주얼", "타이밍"],
  마케팅: ["콘셉트", "마케팅", "비주얼", "타이밍"],
  팝업스토어: ["콘셉트", "마케팅", "비주얼", "타이밍"],
  디자인: ["콘셉트", "마케팅", "비주얼", "타이밍"],
};

/** 콘텐츠 종류에 맞춰 정렬한 포인트 목록: 먼저 보여 줄 것 → 나머지 */
export function orderedPoints(type?: string): string[] {
  const first = (type && FIRST_POINTS[type as ContentType]) || [];
  return [...first, ...ALL_POINTS.filter((p) => !first.includes(p))];
}

export const EMOTIONS = ["설렘", "먹먹함", "통쾌함", "여운", "불편함", "위로", "공허함", "영감", "웃김", "긴장", "그리움", "지루함"];

/** 아쉬운 포인트별 이유 칩 */
const REASONS_BY_POINT: Record<string, string[]> = {
  서사: ["늘어짐", "개연성 부족", "뻔한 결말", "급전개"],
  스토리: ["늘어짐", "개연성 부족", "뻔한 결말", "급전개"],
  캐릭터: ["공감 안 됨", "캐릭터 붕괴", "매력 부족"],
  연출: ["과함", "밋밋함", "기대와 다름"],
  비주얼: ["과함", "밋밋함", "기대와 다름"],
  사운드: ["귀에 안 남음", "와닿지 않음"],
  가사: ["귀에 안 남음", "와닿지 않음"],
  콘셉트: ["콘셉트 불분명", "홍보가 과함", "기대보다 아쉬움"],
  마케팅: ["콘셉트 불분명", "홍보가 과함", "기대보다 아쉬움"],
};
const COMMON_REASONS = ["분량·길이", "취향 아닌 장르", "타이밍이 안 맞음"];

export function reasonsOfPoint(point: string): string[] {
  return [...(REASONS_BY_POINT[point] ?? []), ...COMMON_REASONS];
}

export const WATCH_STATUSES = [
  { value: "wish", label: "보고 싶음" },
  { value: "watching", label: "보는 중" },
  { value: "done", label: "완료" },
  { value: "dropped", label: "하차" },
] as const;

export const QUOTE_KINDS = ["문장", "가사", "대사", "기타"] as const;

/** 링크 주소로 콘텐츠 종류 추정 */
export function guessContentType(url: string): ContentType | undefined {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (/(open\.spotify\.com|music\.apple\.com|melon\.com|music\.youtube\.com)$/.test(host)) return "음악";
    if (/(youtube\.com|youtu\.be|tiktok\.com)$/.test(host)) return "유튜브·숏폼";
    if (/(instagram\.com|twitter\.com|x\.com|threads\.net)$/.test(host)) return "SNS·밈";
    if (/(webtoons?\.naver\.com|comic\.naver\.com|webtoon\.kakao\.com)$/.test(host)) return "웹툰";
  } catch {}
  return undefined;
}
