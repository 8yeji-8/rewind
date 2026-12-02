// 기록 시작 도우미 (지시서 6.5). AI 없이 고정 문장으로 동작합니다.
import type { ContentType } from "./constants";

export type DirectionCard = { text: string; point: string };

const BOOK: DirectionCard[] = [
  { text: "밑줄 치고 싶은 문장이 있었다면", point: "문장" },
  { text: "한 인물이 계속 마음에 걸렸다면", point: "캐릭터" },
  { text: "중간에 이야기가 확 바뀌는 순간이 있었다면", point: "서사" },
  { text: "다 읽고 나서 무슨 이야기였는지 곱씹게 됐다면", point: "스토리" },
  { text: "인물이 한 말이 오래 남았다면", point: "대사" },
];
const SCREEN: DirectionCard[] = [
  { text: "응원하게 되는 인물이 있었다면", point: "캐릭터" },
  { text: "다음 장면이 궁금해서 멈출 수 없었다면", point: "서사" },
  { text: "한 장면이 사진처럼 기억에 남았다면", point: "연출" },
  { text: "따라 말하게 되는 대사가 있었다면", point: "대사" },
  { text: "색감이나 화면이 유난히 예뻤다면", point: "비주얼" },
];
const MUSIC: DirectionCard[] = [
  { text: "멜로디가 계속 머릿속에 맴돈다면", point: "사운드" },
  { text: "가사 한 줄이 마음에 남았다면", point: "가사" },
  { text: "뮤직비디오나 앨범 아트가 좋았다면", point: "비주얼" },
  { text: "앨범 전체에 하나의 분위기가 느껴졌다면", point: "콘셉트" },
  { text: "듣는 순간 특정 계절이나 장소가 떠올랐다면", point: "사운드" },
];
const STAGE: DirectionCard[] = [
  { text: "공간을 걷는 동선이 기억에 남았다면", point: "연출" },
  { text: "한 작품 앞에서 오래 머물렀다면", point: "비주얼" },
  { text: "전체를 꿰는 주제가 분명하게 느껴졌다면", point: "콘셉트" },
  { text: "조명이나 무대 전환이 인상적이었다면", point: "연출" },
  { text: "소리나 음악이 분위기를 만들었다면", point: "사운드" },
];
const GAME: DirectionCard[] = [
  { text: "세계관과 이야기에 빠져들었다면", point: "스토리" },
  { text: "풍경을 구경하느라 멈춰 선 적이 있다면", point: "비주얼" },
  { text: "배경 음악이나 효과음이 기억에 남았다면", point: "사운드" },
  { text: "아끼게 된 캐릭터가 있었다면", point: "캐릭터" },
  { text: "한 장면 때문에 계속 하게 됐다면", point: "연출" },
];
const SHORT: DirectionCard[] = [
  { text: "여기저기서 패러디가 보였다면", point: "밈" },
  { text: "왜 하필 지금 유행하는지 궁금했다면", point: "타이밍" },
  { text: "한 줄로 설명되는 분명한 아이디어가 있었다면", point: "콘셉트" },
  { text: "짧은 영상 하나가 계속 생각났다면", point: "연출" },
  { text: "말투나 문구를 따라 하게 됐다면", point: "대사" },
];
const BRAND: DirectionCard[] = [
  { text: "한눈에 무엇인지 알 수 있는 콘셉트였다면", point: "콘셉트" },
  { text: "알리는 방식이 기발했다면", point: "마케팅" },
  { text: "사진 찍고 싶은 공간이나 디자인이었다면", point: "비주얼" },
  { text: "딱 지금이라서 더 반가웠다면", point: "타이밍" },
  { text: "문구 하나가 오래 기억에 남았다면", point: "문장" },
];
const OTHER: DirectionCard[] = [
  { text: "기억에 남는 사람이나 인물이 있었다면", point: "캐릭터" },
  { text: "눈에 띄는 장면이나 모습이 있었다면", point: "비주얼" },
  { text: "귀에 남은 소리가 있었다면", point: "사운드" },
  { text: "한 줄로 설명되는 아이디어가 있었다면", point: "콘셉트" },
  { text: "마음에 남은 말이나 문장이 있었다면", point: "문장" },
];

const BY_TYPE: Record<ContentType, DirectionCard[]> = {
  책: BOOK, 웹소설: BOOK,
  영화: SCREEN, 드라마: SCREEN, 웹툰: SCREEN, "예능·프로그램": SCREEN,
  음악: MUSIC, 앨범: MUSIC,
  공연: STAGE, 전시: STAGE,
  게임: GAME,
  "유튜브·숏폼": SHORT, "SNS·밈": SHORT,
  광고: BRAND, 마케팅: BRAND, 팝업스토어: BRAND, 디자인: BRAND,
  기타: OTHER,
};

export function directionCards(type?: string): DirectionCard[] {
  return BY_TYPE[type as ContentType] ?? OTHER;
}

/** 문장 시작 도우미 (좋았던 포인트별) */
export const LIKED_STARTERS: Record<string, string> = {
  캐릭터: "○○가 ___할 때 마음이 갔어요",
  서사: "___ 이후로 이야기가 확 달라졌어요",
  스토리: "결국 ___에 대한 이야기라고 느꼈어요",
  대사: "'___'라는 말이 계속 맴돌아요",
  가사: "'___' 이 부분이 제 이야기 같았어요",
  문장: "이 문장에 밑줄 치고 싶었어요: ___",
  비주얼: "___한 색감과 장면이 기억에 남아요",
  사운드: "___ 소리가 나오는 순간이 좋았어요",
  연출: "___를 이렇게 보여 준 게 인상적이었어요",
  콘셉트: "___라는 콘셉트가 확실했어요",
  마케팅: "___한 방식으로 알린 게 기억나요",
  밈: "___ 밈 덕분에 알게 됐어요",
  타이밍: "지금 이 시기에 나와서 더 ___했어요",
};

/** 아쉬웠던 포인트 공통 */
export const DISLIKED_STARTER = "___ 부분이 아쉬웠어요. ___했다면 좋았을 것 같아요";

/** 채운 뒤 먼저 고칠 자리: ○○ 또는 ___ */
export function firstBlank(text: string): [number, number] | null {
  const idx = [text.indexOf("○○"), text.indexOf("___")].filter((i) => i >= 0);
  if (!idx.length) return null;
  const start = Math.min(...idx);
  return [start, start + (text.startsWith("○○", start) ? 2 : 3)];
}
