// 분석 카드 공통 규칙 (지시서 6.7). 브라우저와 서버 라우트가 함께 씁니다.
import { EMOTIONS, ALL_POINTS } from "./constants";
import { answerToText } from "./interview";
import type { AnalysisCard, CardField, FreeSuggestions, InterviewTurn, RewindRecord } from "./types";

/** 카드 항목 (보여 주는 순서대로) */
export const CARD_KEYS = [
  { key: "one_liner", label: "한 줄 평", multi: false },
  { key: "key_elements", label: "핵심 장면·요소", multi: true },
  { key: "character", label: "캐릭터의 욕망과 결핍", multi: false },
  { key: "narrative", label: "서사 포인트", multi: false },
  { key: "sensory", label: "감각 포인트", multi: false },
  { key: "concept_marketing", label: "콘셉트·마케팅 포인트", multi: false },
  { key: "my_interpretation", label: "내 해석", multi: false },
  { key: "improvement_idea", label: "개선 아이디어", multi: false },
] as const;
export type CardKey = (typeof CARD_KEYS)[number]["key"];

/** 자유 기록이 이보다 짧으면 제안만 하고 카드는 만들지 않음 */
export const FREE_CARD_MIN_LENGTH = 80;

/** 짧은 요약값 (내용이 바뀌었는지 알기 위해) */
export function hashText(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function answeredTurns(turns: InterviewTurn[]) {
  return turns.filter((t) => t.status === "answered").sort((a, b) => a.order - b.order);
}

/** 이 기록에 카드를 만들지 */
export function shouldHaveCard(record: RewindRecord, turns: InterviewTurn[]) {
  if (record.status !== "done" || record.noAnalysis) return false;
  if (answeredTurns(turns).length > 0) return true;
  return record.mode === "free" && (record.freeText?.trim().length ?? 0) >= FREE_CARD_MIN_LENGTH;
}

/** 카드를 만들 때 쓰는 내용의 요약값 */
export function cardBasis(record: RewindRecord, turns: InterviewTurn[]) {
  return hashText(
    JSON.stringify([
      record.title,
      record.firstImpression ?? "",
      record.oneLiner ?? "",
      record.freeText ?? "",
      record.points.filter((p) => p.confirmed).map((p) => `${p.type}:${p.point}`),
      answeredTurns(turns).map((t) => `${t.id}:${answerToText(t)}`),
    ]),
  );
}

export function freeBasis(record: RewindRecord) {
  return hashText(`${record.title}\n${record.freeText ?? ""}`);
}

/** 생각 씨앗: 답하지 않은 질문 하나 (쉬운 질문으로 바꿔 답한 것은 제외) */
export function unansweredQuestions(turns: InterviewTurn[]) {
  return turns.filter(
    (t) => (t.status === "skipped" || t.status === "unsure") && !turns.some((r) => r.replacedFromTurnId === t.id && r.status === "answered"),
  );
}

const SEED_FALLBACK = "이 작품을 다시 떠올리면 가장 먼저 생각나는 장면은 무엇인가요?";

/** 포인트가 어느 카드 항목에 들어가는지 */
function keyOfPoint(point?: string): CardKey {
  if (point === "캐릭터") return "character";
  if (point === "서사" || point === "스토리") return "narrative";
  if (point === "비주얼" || point === "사운드" || point === "연출") return "sensory";
  if (point === "콘셉트" || point === "마케팅" || point === "밈" || point === "타이밍") return "concept_marketing";
  return "key_elements";
}

/**
 * AI 없이 만드는 기본 카드: 사용자가 한 답을 고치지 않고 그대로 항목에 모읍니다.
 * (해석·요약을 하지 않으므로 추정 항목이 없습니다)
 */
export function buildBasicCard(record: RewindRecord, turns: InterviewTurn[]): AnalysisCard {
  const fields: CardField[] = [];
  const add = (key: CardKey, value: string, source: string[]) => {
    if (!value.trim()) return;
    const multi = CARD_KEYS.find((k) => k.key === key)?.multi;
    if (!multi && fields.some((f) => f.key === key)) return;
    fields.push({ key, value: value.trim(), source, isInferred: false, userEdited: false });
  };
  if (record.oneLiner) add("one_liner", record.oneLiner, ["oneliner"]);
  for (const t of answeredTurns(turns)) {
    const answer = answerToText(t);
    if (t.questionType === "improvement") add("improvement_idea", answer, [`turn:${t.id}`]);
    else if (t.format === "element_pick") add("key_elements", answer, [`turn:${t.id}`]);
    else if (t.format === "open" && t.questionType !== "counter") add(keyOfPoint(t.point), answer, [`turn:${t.id}`]);
  }
  return {
    recordId: record.id,
    fields,
    thoughtSeed: { question: unansweredQuestions(turns)[0]?.question ?? SEED_FALLBACK },
    generatedAt: new Date().toISOString(),
    generatedBy: "basic",
    basis: cardBasis(record, turns),
  };
}

/** 다시 만들 때: 사용자가 고친 항목은 그대로 두고, 나머지만 새 내용으로 */
export function mergeCard(prev: AnalysisCard | undefined, next: AnalysisCard): AnalysisCard {
  if (!prev) return next;
  const kept = prev.fields.filter((f) => f.userEdited);
  const editedSingle = new Set(kept.filter((f) => !CARD_KEYS.find((k) => k.key === f.key)?.multi).map((f) => f.key));
  const fresh = next.fields.filter((f) => !editedSingle.has(f.key) && !kept.some((k) => k.key === f.key && k.value === f.value));
  // 이미 답한 생각 씨앗은 남김
  const thoughtSeed = prev.thoughtSeed?.answer ? prev.thoughtSeed : next.thoughtSeed;
  return { ...next, fields: [...kept, ...fresh], thoughtSeed };
}

/** 근거를 사람이 읽을 수 있게 */
export function describeSource(src: string, record: RewindRecord, turns: InterviewTurn[]) {
  if (src === "first") return { label: "첫인상", text: record.firstImpression ?? "" };
  if (src === "oneliner") return { label: "한 줄 평", text: record.oneLiner ?? "" };
  if (src.startsWith("text:")) return { label: "자유 기록 원문", text: src.slice(5), excerpt: src.slice(5) };
  if (src.startsWith("turn:")) {
    const t = turns.find((x) => x.id === src.slice(5));
    if (t) return { label: `Q. ${t.question}`, text: answerToText(t) };
  }
  return null;
}

// ---------- 자유 기록: AI 없이 하는 간단 제안 ----------

const NEGATIVE = /아쉬|별로|지루|싫|과하|과했|부족|어색|늘어|뻔|실망|불편|억지|아깝/;
const EMOTION_STEMS: Record<string, string[]> = {
  설렘: ["설레", "설렘"], 먹먹함: ["먹먹"], 통쾌함: ["통쾌"], 여운: ["여운"], 불편함: ["불편"], 위로: ["위로"],
  공허함: ["공허"], 영감: ["영감"], 웃김: ["웃기", "웃겼", "웃음", "ㅋㅋ"], 긴장: ["긴장"], 그리움: ["그리워", "그리움", "그립"], 지루함: ["지루"],
};

function sentences(text: string) {
  return text.split(/(?<=[.!?。…\n])\s*/).map((s) => s.trim()).filter(Boolean);
}

/** 원문에서 단어가 들어간 문장을 찾아 근거로 씀 */
function sentenceWith(text: string, word: string) {
  return sentences(text).find((s) => s.includes(word));
}

export function basicFreeSuggestions(record: RewindRecord, lists: { points: string[]; emotions: string[] } = { points: ALL_POINTS, emotions: EMOTIONS }): { suggestions: FreeSuggestions; points: RewindRecord["points"] } {
  const text = record.freeText ?? "";
  const evidence: Record<string, string> = {};
  const points: RewindRecord["points"] = [];
  for (const point of lists.points) {
    const s = sentenceWith(text, point);
    if (!s) continue;
    const type = NEGATIVE.test(s) ? "disliked" : "liked";
    points.push({ point, type, confirmed: false });
    evidence[`${type}:${point}`] = s;
  }
  const emotions: string[] = [];
  for (const e of lists.emotions) {
    const stem = (EMOTION_STEMS[e] ?? [e]).find((w) => text.includes(w));
    if (!stem) continue;
    emotions.push(e);
    evidence[`emotion:${e}`] = sentenceWith(text, stem) ?? stem;
  }
  const quotes = Array.from(text.matchAll(/["“'‘]([^"”'’\n]{5,120})["”'’]/g)).map((m) => m[1].trim()).slice(0, 5);
  let title: string | undefined;
  if (!record.title.trim()) {
    const m = text.match(/[『《「<〈]([^』》」>〉\n]{1,40})[』》」>〉]/);
    if (m) {
      title = m[1].trim();
      evidence.title = sentenceWith(text, m[0]) ?? m[0];
    }
  }
  return {
    suggestions: { analyzedAt: new Date().toISOString(), basis: freeBasis(record), generatedBy: "basic", title, emotions, quotes, evidence },
    points,
  };
}

/** 새 분석 결과를 기록에 반영: 예전 '확인 전' 포인트 제안은 새 제안으로 바꾸고, 확인한 것은 그대로 */
export function applyFreeSuggestions(record: RewindRecord, suggestions: FreeSuggestions, points: RewindRecord["points"]): RewindRecord {
  const confirmed = record.points.filter((p) => p.confirmed);
  const fresh = points.filter((p) => !confirmed.some((c) => c.point === p.point && c.type === p.type));
  return {
    ...record,
    points: [...confirmed, ...fresh],
    freeSuggestions: {
      ...suggestions,
      emotions: suggestions.emotions.filter((e) => !record.emotions.includes(e)),
      quotes: suggestions.quotes.filter((q) => !record.quotes.some((x) => x.text === q)),
    },
  };
}
