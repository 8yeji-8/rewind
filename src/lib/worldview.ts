"use client";
// 세상의 평가 vs 나의 평가 (2차 기능 D). 버튼을 눌렀을 때만 웹에서 찾고, 결과는 기록에 저장해 30일 동안 다시 써요.
import { db } from "./db";
import { isAnalyzable, summarize } from "./links";
import type { AnalysisCard, InterviewTurn, RewindRecord, WorldView } from "./types";

export const FRESH_DAYS = 30;

/** 버튼을 보여 줄 기록: 분석하지 않기가 꺼져 있고, 작품명이 있는 저장된 기록 */
export function canCompareWithWorld(record: RewindRecord) {
  return isAnalyzable(record) && Boolean(record.title?.trim()) && record.title.trim() !== "제목 없음";
}

export function isFresh(view: WorldView) {
  return Date.now() - new Date(view.fetchedAt).getTime() < FRESH_DAYS * 24 * 60 * 60 * 1000;
}

/** 서버가 돌려준, 아직 저장하지 않은 결과 (작품 확인 전) */
export type PendingView = Omit<WorldView, "recordId" | "fetchedAt">;

export type FetchResult =
  | { ok: true; view: PendingView }
  | { ok: false; reason: "insufficient" | "search_unavailable" | "unavailable" | "limit" | "error"; message?: string };

export async function fetchWorldView(
  record: RewindRecord,
  card: AnalysisCard | undefined,
  turns: InterviewTurn[],
  hint?: { creator?: string; year?: string },
): Promise<FetchResult> {
  const work = {
    title: record.title.trim(),
    creator: hint?.creator?.trim() || record.creator?.trim() || undefined,
    contentType: record.contentType,
    year: hint?.year?.trim() || undefined,
    watchedYear: record.experiencedAt?.slice(0, 4),
  };
  try {
    const res = await fetch("/api/worldview/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ work, me: summarize(record, card, turns) }),
    });
    const data = await res.json();
    if (data.unavailable) return { ok: false, reason: "unavailable" };
    if (data.searchUnavailable) return { ok: false, reason: "search_unavailable" };
    if (data.insufficient) return { ok: false, reason: "insufficient" };
    if (data.limit) return { ok: false, reason: "limit", message: data.error };
    if (!res.ok || !data.view) return { ok: false, reason: "error", message: data.error };
    return { ok: true, view: data.view as PendingView };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function saveWorldView(recordId: string, view: PendingView) {
  const saved: WorldView = { ...view, recordId, fetchedAt: new Date().toISOString() };
  await db.worldViews.put(saved);
  return saved;
}

export function workLabel(v: { confirmedTitle: string; confirmedCreator?: string; confirmedYear?: string }) {
  const extra = [v.confirmedCreator, v.confirmedYear].filter(Boolean).join(", ");
  return extra ? `${v.confirmedTitle} (${extra})` : v.confirmedTitle;
}
