"use client";
// 의외의 취향 (2차 기능 C). 평소 경향과 다른데 좋게 기록한 작품을 찾아 "질문"으로 보여 줍니다.
// 후보 찾기는 전부 브라우저에서(AI 없이) 계산하고, AI는 질문 문장에만 씁니다.
import { db, newId } from "./db";
import { josa } from "./josa";
import { isAnalyzable } from "./links";
import type { RewindRecord, SurpriseInsight } from "./types";

export const SURPRISE_MIN_RECORDS = 10;
export const SURPRISE_MAX = 3;
export const LATER_AFTER = 5;

type Criterion = SurpriseInsight["criterion"];
type Tendency = SurpriseInsight["usualTendency"];

export type SurpriseCandidate = {
  record: RewindRecord;
  criterion: Criterion;
  score: number;
  usualTendency: Tendency;
  /** 이 기록의 해당 부분 (근거 보기·질문 문장에 씀) */
  focus: string[];
};

const liked = (r: RewindRecord) => r.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point);
const disliked = (r: RewindRecord) => r.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => p.point);

function countBy(records: RewindRecord[], keysOf: (r: RewindRecord) => string[]) {
  const m = new Map<string, string[]>();
  for (const r of records) for (const k of new Set(keysOf(r))) m.set(k, [...(m.get(k) ?? []), r.id]);
  return [...m.entries()].map(([key, ids]) => ({ key, ids })).sort((a, b) => b.ids.length - a.ids.length);
}

/** 평소 경향: 많이 나온 좋았던 포인트·감정·콘텐츠 종류, 자주 아쉬웠던 포인트 */
export function usualTendency(records: RewindRecord[], interested: string[] = []) {
  const top = <T,>(list: T[], n: number) => list.slice(0, n);
  const likedTop = top(countBy(records, liked).filter((x) => x.ids.length >= 2), 3);
  // "원래 좋아해요"를 누른 기록의 포인트는 "관심 있음"으로 평소 경향에 더해요
  for (const p of interested) if (!likedTop.some((x) => x.key === p)) likedTop.push({ key: p, ids: records.filter((r) => liked(r).includes(p)).map((r) => r.id) });
  return {
    liked: likedTop,
    emotions: top(countBy(records, (r) => r.emotions).filter((x) => x.ids.length >= 2), 3),
    types: countBy(records, (r) => [r.contentType || "기타"]),
    disliked: countBy(records, disliked).filter((x) => x.ids.length >= 2),
  };
}

/** 후보 계산. exclude: 다시 후보가 되면 안 되는 기록 */
export function findSurprises(all: RewindRecord[], exclude: Set<string>, interested: string[] = []): SurpriseCandidate[] {
  const records = all.filter(isAnalyzable);
  if (records.length < SURPRISE_MIN_RECORDS) return [];
  const usual = usualTendency(records, interested);
  const usualLiked = new Set(usual.liked.map((x) => x.key));
  const usualEmo = new Set(usual.emotions.map((x) => x.key));
  const ratings = records.map((r) => r.rating).filter((x): x is number => typeof x === "number").sort((a, b) => b - a);
  const top20 = ratings.length ? ratings[Math.max(0, Math.ceil(ratings.length * 0.2) - 1)] : 5;
  const high = (r: RewindRecord) => typeof r.rating === "number" && (r.rating >= 4.5 || r.rating >= top20);
  const tendencyLabel = (kind: string, x: { key: string; ids: string[] }, self: string) => ({
    label: `${kind} '${x.key}'`,
    evidenceRecordIds: x.ids.filter((id) => id !== self),
  });

  const out: SurpriseCandidate[] = [];
  for (const r of records) {
    if (exclude.has(r.id)) continue;
    const myLiked = liked(r);
    // 2. 평소 아쉬웠던 포인트가 이 기록에서는 좋았던 포인트
    const turned = myLiked.filter((p) => usual.disliked.some((d) => d.key === p && d.ids.filter((id) => id !== r.id).length >= 2));
    if (turned.length) {
      const d = usual.disliked.find((x) => x.key === turned[0])!;
      out.push({ record: r, criterion: "disliked_became_liked", score: 10 + (r.rating ?? 3), usualTendency: [tendencyLabel("자주 아쉬웠던 포인트", d, r.id)], focus: turned });
      continue;
    }
    if (!high(r)) continue;
    // 3. 거의 기록하지 않는 콘텐츠 종류인데 별점이 높음
    const type = r.contentType || "기타";
    const typeCount = usual.types.find((x) => x.key === type)?.ids.length ?? 0;
    if (type !== "기타" && typeCount <= Math.max(1, Math.floor(records.length * 0.08))) {
      out.push({
        record: r,
        criterion: "rare_type_high_rating",
        score: 6 + (r.rating ?? 0),
        usualTendency: usual.types.slice(0, 2).map((x) => tendencyLabel("자주 기록한 종류", x, r.id)),
        focus: [type, `별점 ${r.rating}`],
      });
      continue;
    }
    // 1. 별점이 높은데 좋았던 포인트·감정이 평소 경향과 거의 겹치지 않음
    const overlap = myLiked.filter((p) => usualLiked.has(p)).length + r.emotions.filter((e) => usualEmo.has(e)).length;
    if ((myLiked.length || r.emotions.length) && overlap === 0 && (usual.liked.length || usual.emotions.length)) {
      out.push({
        record: r,
        criterion: "low_overlap_high_rating",
        score: 4 + (r.rating ?? 0),
        usualTendency: [...usual.liked.slice(0, 2).map((x) => tendencyLabel("자주 좋았던 포인트", x, r.id)), ...usual.emotions.slice(0, 1).map((x) => tendencyLabel("자주 고른 감정", x, r.id))],
        focus: [...myLiked, ...r.emotions].slice(0, 3),
      });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, SURPRISE_MAX);
}

const quoteJosa = (w: string, a: string, b: string) => `'${w}'${josa(w, a, b).slice(w.length)}`;

/** AI가 실패하거나 키가 없을 때 쓰는 기준별 고정 문장 */
export function templateQuestion(c: SurpriseCandidate) {
  const t = c.record.title;
  if (c.criterion === "disliked_became_liked") {
    const p = c.focus[0];
    return `평소에는 ${quoteJosa(p, "을", "를")} 아쉬워하신 적이 많았는데, ${t}에서는 ${quoteJosa(p, "이", "가")} 좋았다고 하셨어요. 이 작품은 무엇이 달랐을까요?`;
  }
  if (c.criterion === "rare_type_high_rating") {
    const type = c.record.contentType || "기타";
    return `${quoteJosa(type, "은", "는")} 자주 기록하지 않으셨는데, ${t}에는 별점 ${c.record.rating}점을 주셨어요. 어떤 점이 마음을 움직였을까요?`;
  }
  const usual = c.usualTendency[0]?.label.split(" ").slice(-1)[0] ?? "";
  const mine = c.focus[0];
  return `지금까지의 기록에서는 ${usual}에 자주 끌리셨는데, ${t}에서는 ${quoteJosa(mine?.replace(/'/g, "") ?? "", "이", "가")} 좋았다고 하셨어요. 이 작품은 무엇이 달랐을까요?`;
}

async function askQuestion(c: SurpriseCandidate): Promise<string | null> {
  try {
    const res = await fetch("/api/surprise/question", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        criterion: c.criterion,
        title: c.record.title,
        contentType: c.record.contentType,
        rating: c.record.rating,
        usualTendency: c.usualTendency.map((u) => u.label),
        focus: c.focus,
        oneLiner: c.record.oneLiner?.slice(0, 120),
      }),
    });
    const json = (await res.json()) as { question?: string };
    return json.question ?? null;
  } catch {
    return null;
  }
}

/**
 * 기록이 바뀔 때마다 후보를 다시 계산해 저장합니다.
 * - 답했거나 "원래 좋아해요"를 누른 기록은 다시 후보가 되지 않아요.
 * - "나중에 볼게요"는 분석된 기록이 5개 더 쌓이면 다시 후보가 돼요.
 * - 더 이상 조건에 맞지 않는 활성 후보는 지워요.
 */
let syncing: Promise<void> | null = null;
export function syncSurprises() {
  syncing ??= (async () => {
    try {
      const all = await db.records.toArray();
      const analyzed = all.filter(isAnalyzable).length;
      const insights = await db.surpriseInsights.toArray();
      const recById = new Map(all.map((r) => [r.id, r]));
      const blocked = new Set<string>();
      const interested: string[] = [];
      for (const i of insights) {
        if (i.status === "answered" || i.status === "not_surprising") blocked.add(i.recordId);
        if (i.status === "later" && (i.laterUntilRecordCount ?? 0) > analyzed) blocked.add(i.recordId);
        if (i.status === "not_surprising") {
          const r = recById.get(i.recordId);
          if (r) interested.push(...liked(r));
        }
      }
      const candidates = findSurprises(all, blocked, interested);
      const wanted = new Set(candidates.map((c) => c.record.id));
      // 조건에서 벗어난 활성 후보, 다시 볼 때가 된 "나중에" 후보 정리
      for (const i of insights) {
        if ((i.status === "active" || (i.status === "later" && !blocked.has(i.recordId))) && !wanted.has(i.recordId)) await db.surpriseInsights.delete(i.id);
      }
      const fresh = await db.surpriseInsights.toArray();
      for (const c of candidates) {
        const existing = fresh.find((i) => i.recordId === c.record.id && (i.status === "active" || i.status === "later"));
        if (existing && existing.criterion === c.criterion) {
          if (existing.status === "later") await db.surpriseInsights.update(existing.id, { status: "active", laterUntilRecordCount: undefined });
          continue;
        }
        if (existing) await db.surpriseInsights.delete(existing.id);
        const insight: SurpriseInsight = {
          id: newId(),
          recordId: c.record.id,
          criterion: c.criterion,
          question: templateQuestion(c),
          usualTendency: c.usualTendency,
          focus: c.focus,
          questionBy: "template",
          status: "active",
          createdAt: new Date().toISOString(),
        };
        await db.surpriseInsights.add(insight);
        // 질문 문장은 AI로 다듬어요 (실패하면 고정 문장 그대로)
        const q = await askQuestion(c);
        if (q) await db.surpriseInsights.update(insight.id, { question: q, questionBy: "ai" });
      }
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

export async function answerSurprise(insight: SurpriseInsight, text: string) {
  const clean = text.trim();
  if (!clean) return;
  const now = new Date().toISOString();
  await db.transaction("rw", db.surpriseInsights, db.records, async () => {
    await db.surpriseInsights.update(insight.id, { status: "answered", answer: clean, answeredAt: now });
    await db.records.update(insight.recordId, { surpriseMemo: { text: clean, createdAt: now } });
  });
}

export async function markNotSurprising(insight: SurpriseInsight) {
  await db.surpriseInsights.update(insight.id, { status: "not_surprising" });
}

export async function markLater(insight: SurpriseInsight) {
  const analyzed = await db.records.filter(isAnalyzable).count();
  await db.surpriseInsights.update(insight.id, { status: "later", laterUntilRecordCount: analyzed + LATER_AFTER });
}
