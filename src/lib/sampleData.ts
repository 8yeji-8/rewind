import { db, deleteRecord } from "./db";
import type { RewindRecord } from "./types";

/**
 * 샘플 기록 10개. 모두 가상의 작품이고, 인용 메모도 직접 지어낸 문장입니다.
 * 날짜는 불러오는 날 기준으로 며칠 전으로 계산합니다.
 */
type Sample = Omit<RewindRecord, "id" | "createdAt" | "updatedAt" | "experiencedAt" | "folderIds" | "photoIds" | "isSample" | "watchStatus" | "status" | "emotions" | "quotes" | "points"> &
  Partial<Pick<RewindRecord, "watchStatus" | "status" | "emotions" | "quotes" | "points">> & { daysAgo: number };

const SAMPLES: Sample[] = [
  {
    mode: "quick", pointDirection: "liked", title: "밤의 도서관", contentType: "책", creator: "한서윤", daysAgo: 2, rating: 4.5,
    emotions: ["여운", "위로"],
    points: [{ point: "문장", type: "liked", confirmed: true }, { point: "캐릭터", type: "liked", confirmed: true }],
    oneLiner: "닫힌 도서관에서 밤새 이어지는 대화가 오래 남는 책",
    quotes: [{ id: "s1q1", text: "불을 끄면 책들이 먼저 말을 걸어온다.", kind: "문장", location: "42쪽", note: "첫 장면이 이 문장으로 정리됐어요" }],
  },
  {
    mode: "deep", pointDirection: "both", title: "여름이 지나간 자리", contentType: "영화", creator: "오지훈", daysAgo: 6, rating: 4,
    emotions: ["먹먹함", "그리움"],
    points: [
      { point: "연출", type: "liked", confirmed: true },
      { point: "서사", type: "disliked", reasons: ["늘어짐"], confirmed: true },
    ],
    firstImpression: "마지막 바닷가 장면만으로도 볼 이유가 충분했어요. 중반은 조금 길었고요.",
    oneLiner: "빛과 파도 소리로 이별을 보여 준 영화",
  },
  {
    mode: "free", title: "회사 밖의 수요일", contentType: "드라마", creator: "", daysAgo: 11, rating: 3.5,
    emotions: ["웃김", "공허함"],
    points: [
      { point: "캐릭터", type: "liked", confirmed: false },
      { point: "스토리", type: "disliked", reasons: ["뻔한 결말"], confirmed: false },
    ],
    freeText:
      "매주 수요일마다 회사 대신 다른 일을 하는 세 사람 이야기. 조연 민재가 말없이 동료 짐을 들어 주는 장면이 제일 좋았다. 결말은 예상한 그대로라 조금 김이 샜다.",
  },
  {
    mode: "quick", pointDirection: "liked", title: "파도 소리를 모으는 법", contentType: "음악", creator: "윤슬", daysAgo: 15, rating: 5,
    emotions: ["설렘", "영감"],
    points: [{ point: "사운드", type: "liked", confirmed: true }, { point: "가사", type: "liked", confirmed: true }],
    oneLiner: "출근길마다 듣게 되는 노래",
    quotes: [{ id: "s4q1", text: "주머니 속 조개껍데기처럼 너를 들고 다녀", kind: "가사", location: "2절" }],
  },
  {
    mode: "deep", pointDirection: "both", title: "Low Tide", contentType: "앨범", creator: "모래시계 밴드", daysAgo: 22, rating: 3.5,
    emotions: ["여운", "지루함"],
    points: [
      { point: "콘셉트", type: "liked", confirmed: true },
      { point: "비주얼", type: "liked", confirmed: true },
      { point: "사운드", type: "disliked", reasons: ["귀에 안 남음"], confirmed: true },
    ],
    firstImpression: "앨범 아트와 트랙 순서는 완벽했는데, 후반 세 곡은 비슷하게 들렸어요.",
  },
  {
    mode: "quick", pointDirection: "liked", title: "회색 정원", contentType: "전시", creator: "아틀리에 무늬", daysAgo: 30, rating: 4,
    emotions: ["영감"],
    points: [{ point: "비주얼", type: "liked", confirmed: true }, { point: "연출", type: "liked", confirmed: true }, { point: "콘셉트", type: "liked", confirmed: true }],
    oneLiner: "회색만으로 계절을 보여 준 전시",
  },
  {
    mode: "deep", pointDirection: "disliked", title: "별을 줍는 기계", contentType: "게임", creator: "작은 등대 스튜디오", daysAgo: 41, rating: 2.5,
    watchStatus: "dropped", droppedAt: "3장 중반",
    emotions: ["지루함", "불편함"],
    points: [
      { point: "스토리", type: "disliked", reasons: ["급전개", "개연성 부족"], confirmed: true },
      { point: "캐릭터", type: "disliked", reasons: ["매력 부족"], confirmed: true },
    ],
    firstImpression: "그림은 예뻤는데 이야기를 따라가기가 힘들어서 3장에서 멈췄어요.",
  },
  {
    mode: "quick", pointDirection: "both", title: "옥상 위 고양이 연구소", contentType: "웹툰", creator: "다람", daysAgo: 55, rating: 4,
    watchStatus: "watching",
    emotions: ["웃김", "위로"],
    points: [
      { point: "캐릭터", type: "liked", confirmed: true },
      { point: "대사", type: "liked", confirmed: true },
      { point: "서사", type: "disliked", reasons: ["분량·길이"], confirmed: true },
    ],
    oneLiner: "매주 월요일을 버티게 해 주는 웹툰",
  },
  {
    mode: "free", title: "종이비행기 상점", contentType: "팝업스토어", creator: "폴더앤코", daysAgo: 70,
    emotions: ["설렘"],
    points: [
      { point: "마케팅", type: "liked", confirmed: true },
      { point: "콘셉트", type: "liked", confirmed: false },
      { point: "타이밍", type: "disliked", reasons: ["타이밍이 안 맞음"], confirmed: false },
    ],
    freeText: "입장할 때 종이비행기를 접어서 날리면 쿠폰이 나오는 구조가 재밌었다. 다만 평일 오후인데도 줄이 너무 길었다.",
  },
  {
    mode: "free", title: "출근길 펭귄 챌린지", contentType: "SNS·밈", creator: "", daysAgo: 4, status: "draft",
    emotions: ["웃김"],
    points: [{ point: "밈", type: "liked", confirmed: false }],
    freeText: "다들 펭귄처럼 뒤뚱거리며 출근하는 영상을 올린다. 왜 하필 지금",
  },
];

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function loadSamples() {
  await removeSamples();
  const now = Date.now();
  const records: RewindRecord[] = SAMPLES.map(({ daysAgo: n, ...s }, i) => {
    const at = new Date(now - n * 86_400_000 - i * 60_000).toISOString();
    return {
      status: "done",
      watchStatus: "done",
      emotions: [],
      quotes: [],
      points: [],
      ...s,
      id: `sample-${i + 1}`,
      experiencedAt: daysAgo(n),
      photoIds: [],
      folderIds: [],
      isSample: true,
      createdAt: at,
      updatedAt: at,
    };
  });
  await db.records.bulkPut(records);
  return records.length;
}

export async function removeSamples() {
  const samples = await db.records.filter((r) => r.isSample === true).primaryKeys();
  // 기록에 딸린 카드·연결·의외의 취향 등도 함께 지우도록 하나씩 지웁니다
  for (const id of samples) await deleteRecord(id);
  return samples.length;
}
