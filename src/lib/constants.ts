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

// ───────── 3차 M1: 칩 관리 연결 ─────────
// 마이페이지에서 기본 칩 이름을 바꿔도 색·감상 상태·먼저 보여 줄 포인트·질문은 원래 이름(base) 기준으로 찾아요.
// 직접 만든 포인트는 고른 그룹의 색을 써요. 브라우저에서 칩 목록을 읽으면 setChipRegistry 로 채워요.
type ChipKindKey = "contentType" | "point" | "emotion" | "reason";
const chipBase = new Map<string, string>();
const pointGroupOf = new Map<string, PointGroup>();
export function setChipRegistry(items: { kind: ChipKindKey; label: string; baseLabel?: string; group?: string }[]) {
  chipBase.clear();
  pointGroupOf.clear();
  for (const c of items) {
    if (c.baseLabel) chipBase.set(`${c.kind}:${c.label}`, c.baseLabel);
    if (c.kind === "point" && c.group) pointGroupOf.set(c.label, c.group as PointGroup);
  }
}
/** 이름을 바꾼 기본 칩이면 원래 이름, 아니면 그대로 */
export function baseLabel(kind: ChipKindKey, label: string) {
  return chipBase.get(`${kind}:${label}`) ?? label;
}
/** 포인트 그룹 (직접 만든 포인트는 고른 그룹, 모르는 포인트는 기타) */
export function groupOfPoint(point: string): PointGroup {
  return pointGroupOf.get(point) ?? POINT_GROUPS.find((g) => g.points.includes(baseLabel("point", point)))?.group ?? "기타";
}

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
  return CONTENT_THEMES[CONTENT_THEME_OF[baseLabel("contentType", type ?? "") as ContentType] ?? "grey"];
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
  const group = groupOfPoint(point);
  return POINT_GROUPS.find((g) => g.group === group)?.color ?? "yellow";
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
export const FIRST_POINTS: Partial<Record<ContentType, string[]>> = {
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

export const EMOTIONS: string[] = ["설렘", "먹먹함", "통쾌함", "여운", "불편함", "위로", "공허함", "영감", "웃김", "긴장", "그리움", "지루함"];

/** 아쉬운 포인트별 이유 칩 */
export const REASONS_BY_POINT: Record<string, string[]> = {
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
export const COMMON_REASONS = ["분량·길이", "취향 아닌 장르", "타이밍이 안 맞음"];

/** 기본 아쉬움 이유 (서버의 고정 질문용. 화면에서는 chips.ts 의 reasonsFor 로 마이페이지 목록을 써요) */
export function reasonsOfPoint(point: string): string[] {
  return [...(REASONS_BY_POINT[baseLabel("point", point)] ?? []), ...COMMON_REASONS];
}

export const WATCH_STATUSES = [
  { value: "wish", label: "보고 싶음" },
  { value: "watching", label: "보는 중" },
  { value: "done", label: "완료" },
  { value: "dropped", label: "하차" },
] as const;

/**
 * 콘텐츠 종류마다 맞는 감상 상태와 이름.
 * 전시·공연·팝업처럼 다녀오는 것은 "가고 싶음 / 다녀옴"만, 광고·밈처럼 스쳐 보는 것은 "보고 싶음 / 봤음"만 보여 줘요.
 * (저장하는 값은 wish / watching / done / dropped 그대로라 예전 기록도 그대로 읽혀요)
 */
type WatchValue = (typeof WATCH_STATUSES)[number]["value"];
const WATCH_SETS: { types: string[]; options: { value: WatchValue; label: string }[] }[] = [
  {
    types: ["책", "웹소설", "웹툰"],
    options: [{ value: "wish", label: "읽고 싶음" }, { value: "watching", label: "읽는 중" }, { value: "done", label: "다 읽음" }, { value: "dropped", label: "하차" }],
  },
  {
    types: ["음악", "앨범"],
    options: [{ value: "wish", label: "듣고 싶음" }, { value: "done", label: "들어 봄" }],
  },
  {
    types: ["게임"],
    options: [{ value: "wish", label: "해 보고 싶음" }, { value: "watching", label: "하는 중" }, { value: "done", label: "끝냄" }, { value: "dropped", label: "그만둠" }],
  },
  {
    types: ["공연", "전시", "팝업스토어"],
    options: [{ value: "wish", label: "가고 싶음" }, { value: "done", label: "다녀옴" }],
  },
  {
    types: ["SNS·밈", "광고", "마케팅", "디자인", "기타"],
    options: [{ value: "wish", label: "보고 싶음" }, { value: "done", label: "봤음" }],
  },
];
const WATCH_DEFAULT: { value: WatchValue; label: string }[] = [
  { value: "wish", label: "보고 싶음" }, { value: "watching", label: "보는 중" }, { value: "done", label: "다 봄" }, { value: "dropped", label: "하차" },
];

/** 이 종류에서 고를 수 있는 감상 상태 (영화·드라마·예능·유튜브와 직접 입력한 종류는 기본) */
export function watchOptions(type?: string) {
  const base = baseLabel("contentType", type ?? "");
  return WATCH_SETS.find((s) => s.types.includes(base))?.options ?? WATCH_DEFAULT;
}

/** 기록에 보여 줄 감상 상태 이름 (종류에 없는 값이면 기본 이름) */
export function watchLabel(type: string | undefined, value: string) {
  return watchOptions(type).find((o) => o.value === value)?.label ?? WATCH_STATUSES.find((s) => s.value === value)?.label;
}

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
