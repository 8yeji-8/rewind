"use client";
// 3차 A: 기간 키워드. "키워드 뽑기"를 눌렀을 때만 AI를 부르고, 기간별로 저장해 다시 써요.
import { hashText } from "./card";
import { db } from "./db";
import { summarize } from "./links";
import type { PeriodKeyword, RewindRecord } from "./types";

export const KEYWORD_MIN_RECORDS = 3;

/** 기록이 바뀌었는지 알아보는 값: 기록 id 와 수정 시각 */
export function recordsHash(records: RewindRecord[]) {
  return hashText(JSON.stringify(records.map((r) => [r.id, r.updatedAt]).sort()));
}

export function keywordId(periodKey: string, contentType: string) {
  return `${periodKey}|${contentType || "전체"}`;
}

export type KeywordResult = { ok: true } | { ok: false; message: string; keyProblem?: boolean };

export async function drawKeyword(opts: { periodKey: string; contentType: string; label: string; records: RewindRecord[] }): Promise<KeywordResult> {
  const { records } = opts;
  const ids = records.map((r) => r.id);
  const [cards, turns] = await Promise.all([db.cards.bulkGet(ids), db.interviewTurns.where("recordId").anyOf(ids).toArray()]);
  // 최근 기록부터 최대 40개 (AI에게 보내는 양을 줄여요)
  const summaries = records.slice(0, 40).map((r, i) => {
    const s = summarize(r, cards[i] ?? undefined, turns.filter((t) => t.recordId === r.id));
    return { ...s, texts: s.texts.slice(0, 4) };
  });
  let json: { word?: string; sentence?: string; subWords?: string[]; evidenceRecordIds?: string[]; unavailable?: boolean; error?: string; keyProblem?: boolean };
  try {
    const res = await fetch("/api/period/keyword", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: opts.label, records: summaries }),
    });
    json = await res.json();
  } catch {
    return { ok: false, message: "키워드를 뽑지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  if (json.unavailable) return { ok: false, message: "AI 연결이 필요해요." };
  if (!json.word || !json.sentence) return { ok: false, message: json.error ?? "키워드를 뽑지 못했어요.", keyProblem: json.keyProblem };
  const item: PeriodKeyword = {
    id: keywordId(opts.periodKey, opts.contentType),
    periodKey: opts.periodKey,
    contentType: opts.contentType || undefined,
    word: json.word,
    sentence: json.sentence,
    subWords: json.subWords ?? [],
    evidenceRecordIds: json.evidenceRecordIds ?? [],
    recordCountAtGeneration: records.length,
    recordsHash: recordsHash(records),
    generatedAt: new Date().toISOString(),
  };
  await db.periodKeywords.put(item);
  return { ok: true };
}
