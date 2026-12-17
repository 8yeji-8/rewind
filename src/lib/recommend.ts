"use client";
// 3차 B: AI 추천. "추천 받기"를 눌렀을 때만 웹 검색으로 실제 작품을 찾고, 결과를 저장해 다시 써요.
import { db, emptyRecord, newId, saveRecord, today } from "./db";
import { isAnalyzable, summarize } from "./links";
import { computeTaste } from "./taste";
import type { Recommendation, RewindRecord } from "./types";

export const RECOMMEND_MIN_RECORDS = 5;

export type RecommendResult = { ok: true; count: number } | { ok: false; message: string; needAi?: boolean };

/** AI에게 보낼 취향 요약 (분석하지 않기 기록 제외) */
async function buildRequest(all: RewindRecord[], contentTypes: string[], contentType?: string) {
  const taste = computeTaste(all, { period: "all", contentType: "" });
  const used = new Map<string, number>();
  for (const r of taste.records) used.set(r.contentType || "기타", (used.get(r.contentType || "기타") ?? 0) + 1);
  const frequentTypes = [...used].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  const rareTypes = contentTypes.filter((t) => t !== "기타" && (used.get(t) ?? 0) <= 1).slice(0, 8);
  // 대표 기록: 직접 쓴 말이 많은 기록부터 최대 12개
  const ids = taste.records.map((r) => r.id);
  const [cards, turns] = await Promise.all([db.cards.bulkGet(ids), db.interviewTurns.where("recordId").anyOf(ids).toArray()]);
  const summaries = taste.records
    .map((r, i) => summarize(r, cards[i] ?? undefined, turns.filter((t) => t.recordId === r.id)))
    .sort((a, b) => b.texts.length + b.liked.length - (a.texts.length + a.liked.length))
    .slice(0, 12)
    .map((s) => ({ ...s, texts: s.texts.slice(0, 3).map((t) => ({ source: t.source, text: t.text.slice(0, 150) })) }));
  const recs = await db.recommendations.toArray();
  const exclude = [...new Set([...all.map((r) => r.title.trim()).filter(Boolean), ...recs.map((r) => r.title)])];
  return {
    taste: {
      liked: taste.liked.slice(0, 8).map((s) => ({ point: s.point, count: s.count })),
      disliked: taste.disliked.slice(0, 5).map((s) => ({ point: s.point, count: s.count, reasons: s.reasons.slice(0, 3).map((x) => x.reason) })),
      emotions: taste.emotions.slice(0, 6).map((e) => ({ emotion: e.emotion, count: e.count })),
      frequentTypes,
      rareTypes,
    },
    records: summaries,
    exclude: exclude.slice(0, 400),
    contentType: contentType || undefined,
  };
}

export async function getRecommendations(all: RewindRecord[], contentTypes: string[], contentType?: string): Promise<RecommendResult> {
  if (all.filter(isAnalyzable).length < RECOMMEND_MIN_RECORDS) return { ok: false, message: `분석된 기록이 ${RECOMMEND_MIN_RECORDS}개 이상이면 추천을 받을 수 있어요.` };
  const body = await buildRequest(all, contentTypes, contentType);
  type Item = Omit<Recommendation, "id" | "batchId" | "createdAt">;
  let json: { items?: Item[]; unavailable?: boolean; searchUnavailable?: boolean; error?: string };
  try {
    const res = await fetch("/api/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    json = await res.json();
  } catch {
    return { ok: false, message: "추천을 가져오지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  if (json.unavailable) return { ok: false, message: "", needAi: true };
  if (json.searchUnavailable) return { ok: false, message: "웹 검색을 사용할 수 없어요. README의 '웹 검색 설정과 비용'을 확인해 주세요." };
  if (!json.items?.length) return { ok: false, message: json.error ?? "추천할 작품을 찾지 못했어요." };
  const batchId = newId();
  const now = new Date().toISOString();
  await db.recommendations.bulkAdd(json.items.map((it) => ({ ...it, id: newId(), batchId, createdAt: now, filterType: contentType || undefined })));
  return { ok: true, count: json.items.length };
}

/** 가장 최근에 받은 추천 묶음 (관심 없음은 빼요) */
export async function latestBatch() {
  const last = await db.recommendations.orderBy("createdAt").last();
  if (!last) return [];
  const items = await db.recommendations.where("batchId").equals(last.batchId).toArray();
  return items.filter((r) => r.feedback !== "not_interested");
}

/** 보고 싶어요: 감상 상태 "보고 싶음"으로 새 기록 */
export async function wantRecommendation(rec: Recommendation) {
  const r: RewindRecord = {
    ...emptyRecord("quick"),
    status: "done",
    title: rec.title,
    contentType: rec.contentType,
    creator: rec.creator,
    sourceUrl: rec.sources[0]?.url,
    watchStatus: "wish",
    experiencedAt: today(),
  };
  await saveRecord(r);
  await db.recommendations.update(rec.id, { feedback: "want", recordId: r.id });
  return r.id;
}

/** 이미 봤어요: 1분 기록 화면을 제목·종류가 채워진 상태로 */
export async function seenRecommendation(rec: Recommendation) {
  await db.recommendations.update(rec.id, { feedback: "seen" });
  const q = new URLSearchParams({ title: rec.title, type: rec.contentType });
  if (rec.creator) q.set("creator", rec.creator);
  return `/record/quick?${q.toString()}`;
}

export async function notInterested(rec: Recommendation) {
  await db.recommendations.update(rec.id, { feedback: "not_interested" });
}
