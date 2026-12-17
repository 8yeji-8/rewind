"use client";
// 3차 D: 올해의 Re:wind (연말 결산). 숫자와 비교는 전부 이 브라우저 안에서 계산하고, AI는 올해의 키워드에만 써요.
import { db } from "./db";
import { josa } from "./josa";
import { summarize } from "./links";
import { computeTaste, todayKst, type TasteFilter } from "./taste";
import type { AnalysisCard, Idea, RewindRecord, SurpriseInsight, YearlyWrapped } from "./types";

export const WRAPPED_MIN_RECORDS = 10;

/** 결산에 쓰는 기록: 작성 완료, "분석하지 않기" 아님, 실제로 본 기록 ("보고 싶음"은 빼요) */
export function wrappedRecords(all: RewindRecord[], year: string) {
  return all
    .filter((r) => r.status === "done" && !r.noAnalysis && r.title.trim() && r.watchStatus !== "wish" && r.experiencedAt.startsWith(`${year}-`))
    .sort((a, b) => b.experiencedAt.localeCompare(a.experiencedAt));
}

/** 기록이 있는 해 (최근 해부터) */
export function wrappedYears(all: RewindRecord[]) {
  const years = new Set(all.filter((r) => r.status === "done" && !r.noAnalysis && r.watchStatus !== "wish").map((r) => r.experiencedAt.slice(0, 4)));
  return [...years].filter((y) => /^\d{4}$/.test(y)).sort().reverse();
}

export function isYearOngoing(year: string) {
  const today = todayKst();
  return today.startsWith(year) && today < `${year}-12-31`;
}

/** "2026년의 Re:wind" 또는 아직 한 해가 끝나지 않았으면 "지금까지의 2026년" */
export function wrappedTitle(year: string) {
  return isYearOngoing(year) ? `지금까지의 ${year}년` : `${year}년의 Re:wind`;
}

const range = (year: string, from: string, to: string): TasteFilter => ({ period: "custom", contentType: "", from: `${year}-${from}`, to: `${year}-${to}` });
const pt = (w: string, a: string, b: string) => josa(w, a, b).slice(w.length);
const best = (rs: RewindRecord[]) => [...rs].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.experiencedAt.localeCompare(a.experiencedAt))[0];

export type WrappedData = {
  year: string;
  title: string;
  records: RewindRecord[];
  collage: RewindRecord[];
  types: { type: string; count: number }[];
  liked: { point: string; count: number; work?: RewindRecord }[];
  disliked: { point: string; count: number; reasons: string[] }[];
  emotions: { emotion: string; count: number }[];
  question?: { question: string; answer: string; record: RewindRecord; extra: number };
  change?: { first?: string; second?: string; sentence: string };
  surprise?: { record: RewindRecord; question: string; answer: string };
  ideas?: { count: number; pick?: Idea };
};

export function computeWrapped(year: string, all: RewindRecord[], cards: AnalysisCard[], ideas: Idea[], surprises: SurpriseInsight[]): WrappedData {
  const records = wrappedRecords(all, year);
  const ids = new Set(records.map((r) => r.id));
  const byId = new Map(records.map((r) => [r.id, r]));
  const taste = computeTaste(records, range(year, "01-01", "12-31"));

  // 1. 표지 콜라주: 올린 표지가 있는 기록 먼저, 최대 12개
  const collage = [...records].sort((a, b) => Number(!!b.coverImageId) - Number(!!a.coverImageId) || (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 12);

  // 2. 콘텐츠 종류
  const typeCount = new Map<string, number>();
  for (const r of records) typeCount.set(r.contentType ?? "기타", (typeCount.get(r.contentType ?? "기타") ?? 0) + 1);
  const types = [...typeCount.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);

  // 3·4·5. 포인트와 감정 (확인된 포인트만 세지 않고 취향 지도와 같은 기준)
  const liked = taste.liked.slice(0, 3).map((s) => ({ point: s.point, count: s.count, work: best(s.records) }));
  const disliked = taste.disliked.slice(0, 2).map((s) => ({ point: s.point, count: s.count, reasons: s.reasons.slice(0, 3).map((r) => r.reason) }));
  const emotions = taste.emotions.slice(0, 6).map((e) => ({ emotion: e.emotion, count: e.count }));

  // 7. 올해 가장 많이 생각한 질문: 답한 생각 씨앗 중 덧붙인 생각(답 + 서랍에 넣고 더한 메모)이 가장 많은 것, 같으면 최근 것
  const seeds = cards
    .filter((c) => ids.has(c.recordId) && c.thoughtSeed?.answer?.trim())
    .map((c) => {
      const fromSeed = ideas.filter((i) => i.origin === "thought_seed" && i.sourceRecordIds.includes(c.recordId));
      return {
        question: c.thoughtSeed!.question,
        answer: c.thoughtSeed!.answer!.trim(),
        at: c.thoughtSeed!.answeredAt ?? "",
        record: byId.get(c.recordId)!,
        extra: 1 + fromSeed.length + fromSeed.reduce((n, i) => n + i.memos.length, 0),
      };
    })
    .sort((a, b) => b.extra - a.extra || b.at.localeCompare(a.at));
  const question = seeds[0] ? { question: seeds[0].question, answer: seeds[0].answer, record: seeds[0].record, extra: seeds[0].extra } : undefined;

  // 8. 취향 지도 변화: 상반기 vs 하반기 좋았던 포인트
  let change: WrappedData["change"];
  const h1 = computeTaste(records, range(year, "01-01", "06-30"));
  const h2 = computeTaste(records, range(year, "07-01", "12-31"));
  const a = h1.liked[0]?.point;
  const b = h2.liked[0]?.point;
  if (a && b && h1.records.length >= 2 && h2.records.length >= 2) {
    change = {
      first: a,
      second: b,
      sentence: a === b ? `상반기에도 하반기에도 '${a}'에 가장 자주 끌리셨어요.` : `상반기엔 '${a}', 하반기엔 '${b}'에 더 자주 끌리셨어요.`,
    };
  }

  // 9. 의외의 취향: 올해 기록 중 답을 남긴 것 (최근 것)
  const s = surprises
    .filter((x) => ids.has(x.recordId) && x.status === "answered" && x.answer?.trim())
    .sort((x, y) => (y.answeredAt ?? "").localeCompare(x.answeredAt ?? ""))[0];
  const surprise = s ? { record: byId.get(s.recordId)!, question: s.question, answer: s.answer!.trim() } : undefined;

  // 10. 아이디어 서랍: 올해 모은 아이디어 수, "완성" 또는 "키우는 중" 하나
  const yearIdeas = ideas.filter((i) => i.createdAt.startsWith(year) && i.status !== "archived");
  const pick =
    yearIdeas.filter((i) => i.status === "done").sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))[0] ??
    yearIdeas.filter((i) => i.status === "growing").sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))[0];

  return {
    year,
    title: wrappedTitle(year),
    records,
    collage,
    types,
    liked,
    disliked,
    emotions,
    question,
    change,
    surprise,
    ideas: yearIdeas.length ? { count: yearIdeas.length, pick } : undefined,
  };
}

export function typeSentence(types: WrappedData["types"]) {
  const t = types[0];
  return t ? `가장 많이 기록한 건 ${t.type}${pt(t.type, "이었어요", "였어요")}` : "";
}

/** 올해의 키워드: 처음 열 때 1회 만들고 저장해 다시 써요 */
export async function drawYearKeyword(year: string, records: RewindRecord[]): Promise<{ ok: true } | { ok: false; message: string; keyProblem?: boolean }> {
  const ids = records.map((r) => r.id);
  const [cards, turns] = await Promise.all([db.cards.bulkGet(ids), db.interviewTurns.where("recordId").anyOf(ids).toArray()]);
  const summaries = records.slice(0, 60).map((r, i) => {
    const x = summarize(r, cards[i] ?? undefined, turns.filter((t) => t.recordId === r.id));
    return { ...x, texts: x.texts.slice(0, 3) };
  });
  let json: { word?: string; sentence?: string; evidenceRecordIds?: string[]; unavailable?: boolean; error?: string; keyProblem?: boolean };
  try {
    const res = await fetch("/api/wrapped/year-keyword", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: `${year}년`, records: summaries }),
    });
    json = await res.json();
  } catch {
    return { ok: false, message: "키워드를 만들지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  if (json.unavailable) return { ok: false, message: "AI 연결이 필요해요." };
  if (!json.word || !json.sentence) return { ok: false, message: json.error ?? "키워드를 만들지 못했어요.", keyProblem: json.keyProblem };
  const item: YearlyWrapped = {
    year,
    keyword: { word: json.word, sentence: json.sentence, evidenceRecordIds: json.evidenceRecordIds ?? [] },
    generatedAt: new Date().toISOString(),
    recordCountAtGeneration: records.length,
  };
  await db.yearlyWrapped.put(item);
  return { ok: true };
}

