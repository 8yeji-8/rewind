import { buildBasicCard, cardBasis } from "./card";
import { db, deleteRecord } from "./db";
import type { Idea, InterviewTurn, RecordLink, RewindRecord } from "./types";

/**
 * 샘플 기록 19개. 모두 가상의 작품이고, 인용 메모와 답변도 직접 지어낸 문장입니다.
 * 날짜는 불러오는 날 기준으로 며칠 전으로 계산합니다. (최근 석 달 + 상반기 기록 3개)
 * 2차 기능을 바로 볼 수 있게: 분석된 기록, 의외의 취향 후보, 이어지는 기록 쌍, 아이디어 서랍 카드를 함께 넣어요.
 * 3차 기능 확인용: 같은 작품을 두 번 본 기록(다시 본 기록), 3일 지난 1분 기록, 한 해 기록 10개 이상,
 * 상반기·하반기에 걸친 감상일(올해의 Re:wind 취향 지도 변화), 답한 생각 씨앗(올해 가장 많이 생각한 질문).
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
    mode: "quick", pointDirection: "liked", title: "말 없는 이웃", contentType: "드라마", creator: "김하람", daysAgo: 18, rating: 4.5,
    emotions: ["위로", "여운"],
    points: [{ point: "캐릭터", type: "liked", confirmed: true }, { point: "연출", type: "liked", confirmed: true }],
    oneLiner: "말보다 행동으로 마음을 보여 주는 이웃들 이야기",
  },
  {
    mode: "quick", pointDirection: "liked", title: "새벽 세 시의 라디오", contentType: "앨범", creator: "새벽세시", daysAgo: 33, rating: 4.5,
    emotions: ["여운", "위로"],
    points: [{ point: "사운드", type: "liked", confirmed: true }, { point: "콘셉트", type: "liked", confirmed: true }],
    oneLiner: "작은 생활 소음이 모여 밤을 채우는 앨범",
  },
  {
    mode: "quick", pointDirection: "both", title: "오후 네 시의 빵집", contentType: "웹툰", creator: "보리", daysAgo: 47, rating: 3.5,
    watchStatus: "watching",
    emotions: ["위로", "웃김"],
    points: [
      { point: "대사", type: "liked", confirmed: true },
      { point: "캐릭터", type: "liked", confirmed: true },
      { point: "비주얼", type: "disliked", reasons: ["그림체가 들쭉날쭉"], confirmed: true },
    ],
    oneLiner: "빵 굽는 냄새가 날 것 같은 다정한 대사들",
  },
  {
    mode: "deep", pointDirection: "liked", title: "미로 속 편지", contentType: "책", creator: "서도윤", daysAgo: 88, rating: 5,
    emotions: ["긴장", "설렘"],
    points: [{ point: "서사", type: "liked", confirmed: true }, { point: "문장", type: "liked", confirmed: true }],
    firstImpression: "이야기가 빠르게 몰아치는데도 끝까지 납득이 됐어요. 편지 형식이라 한 장씩 열어 보는 기분이었어요.",
    oneLiner: "빠른데 납득되는 이야기, 편지를 한 장씩 여는 기분",
  },
  {
    mode: "quick", pointDirection: "liked", title: "바람의 무대", contentType: "공연", creator: "극단 소풍", daysAgo: 96, rating: 5,
    emotions: ["통쾌함", "영감"],
    points: [{ point: "연출", type: "liked", confirmed: true }, { point: "사운드", type: "liked", confirmed: true }],
    oneLiner: "배우의 숨소리까지 들리는 작은 극장의 큰 무대",
  },
  // ── 3차: 같은 작품을 다시 본 기록 (아래 SAMPLE_REVISIT 로 이전 기록과 이어요)
  {
    mode: "quick", pointDirection: "liked", title: "여름이 지나간 자리", contentType: "영화", creator: "오지훈", daysAgo: 1, rating: 4.5,
    emotions: ["먹먹함", "평온"],
    points: [{ point: "연출", type: "liked", confirmed: true }, { point: "사운드", type: "liked", confirmed: true }],
    oneLiner: "두 번째에는 파도 소리보다 그 사이의 침묵이 더 크게 들렸어요",
  },
  // ── 3차: 상반기 기록 (올해의 Re:wind 상반기 vs 하반기 비교용)
  {
    mode: "quick", pointDirection: "liked", title: "유리 온실의 겨울", contentType: "영화", creator: "문하진", daysAgo: 205, rating: 4,
    emotions: ["설렘", "여운"],
    points: [{ point: "비주얼", type: "liked", confirmed: true }, { point: "서사", type: "liked", confirmed: true }],
    oneLiner: "온실 유리에 맺힌 김처럼 천천히 번지는 이야기",
  },
  {
    mode: "quick", pointDirection: "both", title: "한밤의 퀴즈쇼", contentType: "드라마", creator: "정다올", daysAgo: 232, rating: 3.5,
    emotions: ["긴장", "재미"],
    points: [
      { point: "서사", type: "liked", confirmed: true },
      { point: "캐릭터", type: "liked", confirmed: true },
      { point: "연출", type: "disliked", reasons: ["과함"], confirmed: true },
    ],
    oneLiner: "문제 하나마다 인물의 비밀이 하나씩 풀리는 구성",
  },
  {
    mode: "quick", pointDirection: "liked", title: "골목 끝 레코드", contentType: "책", creator: "이봄", daysAgo: 258, rating: 4.5,
    emotions: ["그리움", "위로"],
    points: [{ point: "서사", type: "liked", confirmed: true }, { point: "문장", type: "liked", confirmed: true }],
    oneLiner: "문 닫기 전날의 레코드 가게에서 펼쳐지는 손님들의 이야기",
  },
  {
    mode: "free", title: "출근길 펭귄 챌린지", contentType: "SNS·밈", creator: "", daysAgo: 4, status: "draft",
    emotions: ["웃김"],
    points: [{ point: "밈", type: "liked", confirmed: false }],
    freeText: "다들 펭귄처럼 뒤뚱거리며 출근하는 영상을 올린다. 왜 하필 지금",
  },
];

/** 심층 기록 샘플의 인터뷰 답 (제목으로 찾아 붙여요) */
const SAMPLE_TURNS: { title: string; turns: Pick<InterviewTurn, "point" | "question" | "answerText">[] }[] = [
  {
    title: "여름이 지나간 자리",
    turns: [
      { point: "연출", question: "가장 오래 기억에 남은 장면은 어떻게 표현되어 있었나요?", answerText: "마지막 바닷가 장면에서 대사 없이 파도 소리만 길게 들려줬어요. 이별을 말로 하지 않아서 더 아팠어요." },
      { point: "서사", question: "그 부분이 어떻게 달랐다면 더 좋았을까요?", answerText: "중반의 회상 장면을 반쯤 줄였으면 마지막이 더 세게 왔을 것 같아요." },
      { question: "이 작품을 아쉽게 느낄 분은 어떤 이유일까요?", answerText: "사건이 거의 없어서 느리다고 느낄 수 있을 것 같아요." },
    ],
  },
  {
    title: "Low Tide",
    turns: [
      { point: "콘셉트", question: "이 콘셉트를 한 문장으로 설명한다면 어떻게 말씀하시겠어요?", answerText: "물이 빠진 바닷가를 혼자 걷는 하루를 앨범 한 장으로 만든 것 같아요." },
      { point: "사운드", question: "그 부분이 어떻게 달랐다면 더 좋았을까요?", answerText: "후반 세 곡 중 하나만이라도 템포를 확 바꿨으면 귀에 남았을 것 같아요." },
    ],
  },
  {
    title: "미로 속 편지",
    turns: [
      { point: "서사", question: "이야기가 크게 꺾였다고 느낀 지점은 어디였나요?", answerText: "중간에 보낸 사람이 바뀌는 순간이요. 급한 전개인데 앞 편지들에 단서가 다 있어서 억지스럽지 않았어요." },
    ],
  },
];

/** 이어지는 기록 샘플 (근거는 두 기록에 실제로 있는 말) */
const SAMPLE_LINKS: { a: string; b: string; linkType: RecordLink["linkType"]; reason: string; evidence: { title: string; source: string; excerpt: string }[] }[] = [
  {
    a: "말 없는 이웃", b: "회사 밖의 수요일", linkType: "character",
    reason: "두 기록 모두 말없이 행동으로 마음을 보여 주는 인물에게 끌리셨어요.",
    evidence: [
      { title: "말 없는 이웃", source: "한 줄 평", excerpt: "말보다 행동으로 마음을 보여 주는" },
      { title: "회사 밖의 수요일", source: "자유 기록", excerpt: "조연 민재가 말없이 동료 짐을 들어 주는 장면이 제일 좋았다" },
    ],
  },
  {
    a: "새벽 세 시의 라디오", b: "파도 소리를 모으는 법", linkType: "same_point",
    reason: "두 기록 모두 일상의 작은 소리를 담은 사운드가 좋았다고 하셨어요.",
    evidence: [
      { title: "새벽 세 시의 라디오", source: "한 줄 평", excerpt: "작은 생활 소음이 모여 밤을 채우는 앨범" },
      { title: "파도 소리를 모으는 법", source: "좋았던 포인트", excerpt: "사운드" },
    ],
  },
];

/** 아이디어 서랍 샘플 (직접 쓴 메모처럼) */
const SAMPLE_IDEAS: { title: string; content: string; status: Idea["status"]; from: string[] }[] = [
  { title: "소리로 끝나는 이별 장면", content: "대사 없이 소리만 남기는 마지막 장면을 짧은 영상 과제에 써 보기", status: "growing", from: ["여름이 지나간 자리", "새벽 세 시의 라디오"] },
  { title: "입장 자체가 놀이인 팝업", content: "줄 서는 시간까지 체험으로 바꾸는 입장 방식. 종이비행기처럼 손으로 하는 동작 하나", status: "seed", from: ["종이비행기 상점"] },
];

/** 다시 본 기록 샘플: 이 제목의 기록 두 개를 이어요 */
const SAMPLE_REVISIT = "여름이 지나간 자리";

/** 답한 생각 씨앗 샘플 (직접 지어낸 문장) */
const SAMPLE_SEED = {
  title: "미로 속 편지",
  question: "편지 형식이 아니었다면, 보낸 사람이 바뀌는 순간이 그만큼 놀라웠을까요?",
  answer: "아니었을 것 같아요. 한 장씩 열어 보는 형식이라 나도 수신인이 된 기분이었고, 그래서 보낸 사람이 바뀌었을 때 배신감까지 같이 느꼈어요.",
  memo: "다른 작품에서도 '형식이 곧 반전'인 경우를 모아 보기",
};

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * 샘플 기록 불러오기: 개발자가 직접 남긴 실제 기록(public/sample-records.json)을 불러와요.
 * 파일을 받지 못하면 예전처럼 가상의 작품으로 만든 샘플을 넣어요.
 */
export async function loadSamples() {
  await removeSamples();
  try {
    const res = await fetch("/sample-records.json", { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const { importAll } = await import("./backup");
    const data = await res.json();
    for (const r of data.records ?? []) r.isSample = true;
    await importAll(data, "overwrite");
    return (data.records ?? []).length as number;
  } catch {
    return loadFictionalSamples();
  }
}

async function loadFictionalSamples() {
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

  // 같은 제목이 두 번 있으면(다시 본 기록) 먼저 나온 원래 기록을 가리켜요
  const idOf = new Map<string, string>();
  for (const r of records) if (!idOf.has(r.title)) idOf.set(r.title, r.id);
  const nowIso = new Date(now).toISOString();
  const turns: InterviewTurn[] = SAMPLE_TURNS.flatMap(({ title, turns: ts }) => {
    const recordId = idOf.get(title)!;
    return ts.map((t, i) => ({
      ...t,
      id: `${recordId}-t${i + 1}`,
      recordId,
      order: i + 1,
      slot: i + 1,
      questionType: i === ts.length - 1 && !t.point ? "counter" : "main",
      format: "open",
      status: "answered",
    }));
  });
  await db.interviewTurns.bulkPut(turns);

  const links: RecordLink[] = SAMPLE_LINKS.map((l, i) => ({
    id: `sample-link-${i + 1}`,
    recordAId: idOf.get(l.a)!,
    recordBId: idOf.get(l.b)!,
    linkType: l.linkType,
    reason: l.reason,
    evidence: l.evidence.map((e) => ({ recordId: idOf.get(e.title)!, source: e.source, excerpt: e.excerpt })),
    createdAt: nowIso,
  }));
  await db.recordLinks.bulkPut(links);

  const ideas: Idea[] = SAMPLE_IDEAS.map((x, i) => {
    const from = records.filter((r) => x.from.includes(r.title) && idOf.get(r.title) === r.id);
    return {
      id: `sample-idea-${i + 1}`,
      title: x.title,
      content: x.content,
      origin: "manual",
      isAiGenerated: false,
      sourceRecordIds: from.map((r) => r.id),
      points: [...new Set(from.flatMap((r) => r.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point)))],
      contentTypes: [...new Set(from.map((r) => r.contentType).filter((t): t is string => Boolean(t)))],
      status: x.status,
      memos: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
  await db.ideas.bulkPut(ideas);

  // 3차 S2: 같은 작품 두 번 → 다시 본 기록으로 이어 둬요
  const [first, again] = records.filter((r) => r.title === SAMPLE_REVISIT).sort((a, b) => a.experiencedAt.localeCompare(b.experiencedAt));
  if (first && again) {
    await db.records.update(first.id, { revisitGroupId: first.id });
    await db.records.update(again.id, { revisitOf: first.id, revisitGroupId: first.id, revisitDecision: "linked" });
    await db.recordLinks.put({ id: "sample-link-rewatch", recordAId: again.id, recordBId: first.id, linkType: "rewatch", reason: "같은 작품을 다시 보고 남긴 기록이에요.", evidence: [], createdAt: nowIso });
  }

  // 3차 D: 답한 생각 씨앗 (올해 가장 많이 생각한 질문). 카드는 AI 없이 만든 기본 카드로 넣어요
  const seedRecord = records.find((r) => r.title === SAMPLE_SEED.title);
  if (seedRecord) {
    const seedTurns = turns.filter((t) => t.recordId === seedRecord.id);
    const card = buildBasicCard(seedRecord, seedTurns);
    await db.cards.put({
      ...card,
      basis: cardBasis(seedRecord, seedTurns),
      thoughtSeed: { question: SAMPLE_SEED.question, answer: SAMPLE_SEED.answer, answeredAt: new Date(now - 20 * 86_400_000).toISOString() },
    });
    await db.ideas.put({
      id: "sample-idea-seed",
      content: SAMPLE_SEED.answer,
      origin: "thought_seed",
      isAiGenerated: false,
      sourceRecordIds: [seedRecord.id],
      points: ["서사"],
      contentTypes: [seedRecord.contentType ?? "책"],
      status: "growing",
      memos: [{ text: SAMPLE_SEED.memo, createdAt: new Date(now - 9 * 86_400_000).toISOString() }],
      createdAt: new Date(now - 20 * 86_400_000).toISOString(),
      updatedAt: new Date(now - 9 * 86_400_000).toISOString(),
    });
  }
  return records.length;
}

export async function removeSamples() {
  const samples = await db.records.filter((r) => r.isSample === true).primaryKeys();
  // 기록에 딸린 카드·연결·의외의 취향 등도 함께 지우도록 하나씩 지웁니다
  for (const id of samples) await deleteRecord(id);
  // 샘플로 넣은 아이디어 카드도 함께 지워요 (내가 만든 카드는 그대로)
  await db.ideas.where("id").startsWith("sample-idea-").delete();
  return samples.length;
}
