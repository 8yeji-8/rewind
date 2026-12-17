"use client";
// 작품 연결 (2차 기능 B). 작품 정보가 아니라 "내가 한 말"을 기준으로 과거 기록과 이어 줍니다.
import { db, newId } from "./db";
import { answerToText } from "./interview";
import type { AnalysisCard, InterviewTurn, RecordLink, RecordLinkType, RewindRecord } from "./types";

export const LINK_TYPE_LABEL: Record<RecordLinkType, string> = {
  same_point: "같은 포인트",
  character: "비슷한 캐릭터 유형",
  narrative: "비슷한 서사 패턴",
  emotion: "비슷한 감정",
  mood: "비슷한 분위기",
  same_dislike: "같은 아쉬움",
  idea: "이어지는 아이디어",
  rewatch: "다시 본 기록",
};

/** 연결에 쓰는 기록: 저장을 마쳤고 "분석하지 않기"가 꺼진 기록 (취향 지도와 같은 기준) */
export function isAnalyzable(r: RewindRecord) {
  return r.status === "done" && !r.noAnalysis;
}

export const MIN_ANALYZED = 3;
export const MAX_CANDIDATES = 15;
export const MAX_LINKS = 3;
export const SHOW_LINKS = 2;
export const DAILY_LIMIT = 3;

// ---------- 기록 요약 (AI에게 보내는 짧은 요약. 이미지 제외, 긴 글은 앞부분만) ----------

export type RecordSummary = {
  id: string;
  title: string;
  contentType?: string;
  experiencedAt: string;
  liked: string[];
  disliked: { point: string; reasons: string[] }[];
  emotions: string[];
  /** 사용자가 직접 쓴 말 (근거로 쓸 수 있는 것) */
  texts: { source: string; text: string }[];
};

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

export function summarize(record: RewindRecord, card: AnalysisCard | undefined, turns: InterviewTurn[]): RecordSummary {
  const texts: { source: string; text: string }[] = [];
  const push = (source: string, text?: string, n = 200) => text?.trim() && texts.push({ source, text: cut(text.trim(), n) });
  push("한 줄 평", record.oneLiner, 120);
  push("첫인상", record.firstImpression, 160);
  // 핵심 장면·요소는 카드에서 (사용자가 고르거나 말한 요소)
  for (const f of card?.fields ?? []) if (f.key === "key_elements" && f.value.trim()) push("핵심 요소", f.value, 80);
  let budget = 600;
  for (const t of turns.filter((x) => x.status === "answered").sort((a, b) => a.order - b.order)) {
    const a = answerToText(t);
    if (!a || budget <= 0) continue;
    push("답변", a, Math.min(200, budget));
    budget -= a.length;
  }
  push("자유 기록", record.freeText, 400);
  return {
    id: record.id,
    title: record.title || "제목 없음",
    contentType: record.contentType,
    experiencedAt: record.experiencedAt,
    liked: record.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point),
    disliked: record.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => ({ point: p.point, reasons: p.reasons ?? [] })),
    emotions: record.emotions,
    texts: texts.slice(0, 8),
  };
}

// ---------- 로컬 1차 후보 (AI 없이 점수 계산) ----------

const JOSA = /(으로|에서|에게|하고|처럼|보다|까지|부터|은|는|이|가|을|를|에|의|도|로|과|와|만|요|다)$/;
const STOP = new Set(["그리고", "그래서", "하지만", "정말", "너무", "진짜", "조금", "그냥", "이런", "저런", "그런", "있었", "없었", "좋았", "같아", "것이", "있어", "했어", "했다", "이번", "작품"]);

export function words(text: string) {
  const set = new Set<string>();
  for (const raw of text.split(/[^0-9A-Za-z가-힣]+/)) {
    const w = raw.replace(JOSA, "");
    if (w.length >= 2 && !STOP.has(w)) set.add(w.toLowerCase());
  }
  return set;
}

function wordsOf(s: RecordSummary) {
  return words(s.texts.map((t) => t.text).join(" "));
}

/** 두 기록이 겹치는 정도. 같은 좋았던 포인트 +3, 같은 아쉬운 포인트·이유 +3, 같은 감정 +1, 단어 겹침 +1 (최대 3) */
export function overlapScore(a: RecordSummary, b: RecordSummary) {
  let score = 0;
  for (const p of a.liked) if (b.liked.includes(p)) score += 3;
  const bDis = new Set(b.disliked.flatMap((d) => [d.point, ...d.reasons.map((r) => `이유:${r}`)]));
  for (const d of a.disliked) {
    if (bDis.has(d.point)) score += 3;
    for (const r of d.reasons) if (bDis.has(`이유:${r}`)) score += 3;
  }
  for (const e of a.emotions) if (b.emotions.includes(e)) score += 1;
  const wa = wordsOf(a);
  let common = 0;
  for (const w of wordsOf(b)) if (wa.has(w)) common++;
  score += Math.min(3, common);
  return score;
}

export function pairKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** 이 기록과 이어진 연결 (양방향) */
export async function linksOf(recordId: string) {
  return db.recordLinks.where("recordAId").equals(recordId).or("recordBId").equals(recordId).toArray();
}

export function otherId(link: RecordLink, recordId: string) {
  return link.recordAId === recordId ? link.recordBId : link.recordAId;
}

// ---------- 하루 3회 제한 (브라우저에 저장) ----------

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function runsToday(recordId: string) {
  try {
    const raw = JSON.parse(localStorage.getItem(`rewind:linkRuns:${recordId}`) ?? "null") as { day: string; count: number } | null;
    return raw?.day === todayKey() ? raw.count : 0;
  } catch {
    return 0;
  }
}

function countRun(recordId: string) {
  localStorage.setItem(`rewind:linkRuns:${recordId}`, JSON.stringify({ day: todayKey(), count: runsToday(recordId) + 1 }));
}

// ---------- 연결 찾기 ----------

export type FindResult =
  | { ok: true; found: number }
  | { ok: false; reason: "too_few" | "no_candidates" | "limit" | "unavailable" | "error"; keyProblem?: boolean };

/** 이 기록의 연결을 찾아 저장합니다. 피드백을 받지 않은 이 기록의 연결은 새로 찾은 것으로 바꿔요 */
export async function findLinks(recordId: string): Promise<FindResult> {
  const record = await db.records.get(recordId);
  if (!record || !isAnalyzable(record)) return { ok: false, reason: "too_few" };
  const all = (await db.records.toArray()).filter(isAnalyzable);
  if (all.length < MIN_ANALYZED) return { ok: false, reason: "too_few" };
  if (runsToday(recordId) >= DAILY_LIMIT) return { ok: false, reason: "limit" };

  const existing = await linksOf(recordId);
  // 피드백을 받은 연결(맞아요·아니에요)과 "다시 본 기록" 연결은 남기고, 그 상대는 후보에서 빼요
  const isKept = (l: RecordLink) => !!l.feedback || l.linkType === "rewatch";
  const kept = existing.filter(isKept);
  const excluded = new Set([recordId, ...kept.map((l) => otherId(l, recordId))]);

  const [cards, turns] = await Promise.all([db.cards.toArray(), db.interviewTurns.toArray()]);
  const cardOf = new Map(cards.map((c) => [c.recordId, c]));
  const turnsOf = (id: string) => turns.filter((t) => t.recordId === id);
  const me = summarize(record, cardOf.get(recordId), turnsOf(recordId));
  const candidates = all
    .filter((r) => !excluded.has(r.id))
    .map((r) => {
      const s = summarize(r, cardOf.get(r.id), turnsOf(r.id));
      return { s, score: overlapScore(me, s) };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_CANDIDATES);
  if (!candidates.length) return { ok: false, reason: "no_candidates" };

  type ApiLink = { recordId: string; linkType: RecordLinkType; reason: string; evidence: RecordLink["evidence"] };
  let json: { unavailable?: boolean; keyProblem?: boolean; links?: ApiLink[] };
  try {
    const res = await fetch("/api/links/find", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current: me, candidates: candidates.map((c) => c.s) }),
    });
    json = await res.json();
  } catch {
    return { ok: false, reason: "error" };
  }
  if (json.unavailable) return { ok: false, reason: "unavailable" };
  countRun(recordId);
  if (!json.links) return { ok: false, reason: "error", keyProblem: json.keyProblem };

  const now = new Date().toISOString();
  const fresh: RecordLink[] = json.links.slice(0, MAX_LINKS).map((l) => ({
    id: newId(),
    recordAId: recordId,
    recordBId: l.recordId,
    linkType: l.linkType,
    reason: l.reason,
    evidence: l.evidence,
    createdAt: now,
  }));
  const keptKeys = new Set(kept.map((l) => pairKey(l.recordAId, l.recordBId)));
  await db.transaction("rw", db.recordLinks, async () => {
    // 피드백 없는 예전 연결은 지우고 새로 찾은 것으로
    await db.recordLinks.bulkDelete(existing.filter((l) => !isKept(l)).map((l) => l.id));
    await db.recordLinks.bulkAdd(fresh.filter((l) => !keptKeys.has(pairKey(l.recordAId, l.recordBId))));
  });
  return { ok: true, found: fresh.length };
}

export async function setLinkFeedback(id: string, feedback: "agree" | "disagree") {
  await db.recordLinks.update(id, { feedback });
}

/** "석 달 전에", "2주 뒤에" 처럼 감상일 차이를 말로 */
export function relativeWhen(from: string, to: string) {
  const days = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000);
  const n = Math.abs(days);
  const dir = days >= 0 ? "전에" : "뒤에";
  if (n < 1) return "같은 날";
  if (n < 7) return `${n}일 ${dir}`;
  if (n < 30) return `${Math.round(n / 7)}주 ${dir}`;
  if (n < 365) {
    const m = Math.round(n / 30);
    return `${["", "한", "두", "석", "넉", "다섯", "여섯", "일곱", "여덟", "아홉", "열", "열한", "열두"][m] ?? m} 달 ${dir}`;
  }
  return `${Math.round(n / 365)}년 ${dir}`;
}
