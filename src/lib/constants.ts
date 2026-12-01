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
  yellow: "#EDE0B5",
  sage: "#CBD5C0",
  pink: "#E8CFC9",
  blue: "#C9D6DF",
  lavender: "#D6D0DE",
};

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
