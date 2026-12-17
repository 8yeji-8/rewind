"use client";
// 3차 S1(1분 기록 다시 묻기)·S2(다시 본 기록) 계산. AI를 쓰지 않아요.
import { db, newId, saveRecord } from "./db";
import { josa } from "./josa";
import type { RecordLink, RewindRecord } from "./types";

// ---------- S1. 1분 기록 다시 묻기 ----------

export const FOLLOW_UP_DAYS = 3;
export const FOLLOW_UP_MAX = 3;

/**
 * 확인용: 개발 모드(npm run dev)에서 홈 주소에 ?revisitDays=0 을 붙이면 3일 대신 그 일수로 계산해요.
 * 배포된 앱에서는 동작하지 않아요.
 */
export function followUpDays(search: string) {
  if (process.env.NODE_ENV !== "development") return FOLLOW_UP_DAYS;
  const v = new URLSearchParams(search).get("revisitDays");
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : FOLLOW_UP_DAYS;
}

/** 다시 물어볼 1분 기록: 저장을 마쳤고, 인터뷰를 아직 하지 않았고, 저장한 지 3일이 지났고, 아직 답하지 않은 것 */
export async function followUpCandidates(days = FOLLOW_UP_DAYS) {
  const cutoff = Date.now() - days * 86400000;
  const quick = await db.records
    .where("mode")
    .equals("quick")
    .filter((r) => r.status === "done" && r.watchStatus !== "wish" && !r.followUpPrompt && new Date(r.createdAt).getTime() <= cutoff)
    .toArray();
  if (!quick.length) return [];
  const turns = await db.interviewTurns.where("recordId").anyOf(quick.map((r) => r.id)).toArray();
  const interviewed = new Set(turns.map((t) => t.recordId));
  return quick
    .filter((r) => !interviewed.has(r.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, FOLLOW_UP_MAX);
}

export async function dismissFollowUp(record: RewindRecord) {
  // 답만 남기고, 기록의 수정 시각은 그대로 둬요
  await db.records.update(record.id, { followUpPrompt: { status: "dismissed", at: new Date().toISOString() } });
}

/** "이야기해 볼게요": 같은 기록을 심층 기록으로 바꾸고 인터뷰로 */
export async function acceptFollowUp(record: RewindRecord) {
  await saveRecord({ ...record, mode: "deep", followUpPrompt: { status: "done", at: new Date().toISOString() } });
  return `/record/deep/interview?id=${record.id}&start=1`;
}

// ---------- S2. 다시 본 기록 ----------

/** 같은 작품인지 비교할 때 쓰는 제목 (공백·대소문자 무시) */
export function titleKey(title: string) {
  return title.replace(/\s+/g, "").toLowerCase();
}

function sameWork(a: RewindRecord, b: RewindRecord) {
  return !!titleKey(a.title) && titleKey(a.title) === titleKey(b.title) && (a.contentType || "기타") === (b.contentType || "기타");
}

/** 감상일 → 같은 날이면 만든 순서 */
function order(a: RewindRecord, b: RewindRecord) {
  return a.experiencedAt.localeCompare(b.experiencedAt) || a.createdAt.localeCompare(b.createdAt);
}

/** 이 기록보다 먼저 남긴 같은 작품 기록 중 가장 최근 것 */
export async function previousSameWork(record: RewindRecord) {
  if (!titleKey(record.title)) return undefined;
  const all = await db.records.filter((r) => r.id !== record.id && r.status === "done" && sameWork(r, record)).toArray();
  return all.filter((r) => order(r, record) < 0).sort(order).pop();
}

/** 같은 묶음의 기록 전부 (시간순) */
export async function revisitGroup(record: RewindRecord) {
  if (!record.revisitGroupId) return [record];
  const all = await db.records.filter((r) => r.revisitGroupId === record.revisitGroupId).toArray();
  return all.sort(order);
}

/** "이을게요": 이전 기록과 묶고, 작품 연결 목록에 "다시 본 기록"을 더해요 */
export async function linkRevisit(record: RewindRecord, prev: RewindRecord) {
  const groupId = prev.revisitGroupId ?? prev.id;
  const now = new Date().toISOString();
  await db.transaction("rw", [db.records, db.recordLinks], async () => {
    if (!prev.revisitGroupId) await db.records.update(prev.id, { revisitGroupId: groupId });
    await db.records.update(record.id, { revisitOf: prev.id, revisitGroupId: groupId, revisitDecision: "linked" });
    const exists = await db.recordLinks
      .where("recordAId")
      .anyOf(record.id, prev.id)
      .filter((l) => l.linkType === "rewatch" && [l.recordAId, l.recordBId].includes(record.id) && [l.recordAId, l.recordBId].includes(prev.id))
      .count();
    if (!exists) {
      const link: RecordLink = { id: newId(), recordAId: record.id, recordBId: prev.id, linkType: "rewatch", reason: "같은 작품을 다시 보고 남긴 기록이에요.", evidence: [], createdAt: now };
      await db.recordLinks.add(link);
    }
  });
}

export async function keepSeparate(record: RewindRecord) {
  await db.records.update(record.id, { revisitDecision: "separate" });
}

/** 이전 기록과 지금 기록에서 바뀐 점 (로컬 계산) */
export function compareRevisit(prev: RewindRecord, cur: RewindRecord) {
  const lines: string[] = [];
  const liked = (r: RewindRecord) => r.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point);
  const disliked = (r: RewindRecord) => r.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => p.point);
  const q = (xs: string[]) => xs.map((x) => `'${x}'`).join(", ");
  /** 목록 + 마지막 말에 맞는 조사 (예: '캐릭터', '연출'이) */
  const j = (xs: string[], a: string, b: string) => {
    const last = xs[xs.length - 1];
    return `${q(xs)}${josa(last, a, b).slice(last.length)}`;
  };
  const jPlain = (xs: string[], a: string, b: string) => {
    const last = xs[xs.length - 1];
    return `${xs.join(", ")}${josa(last, a, b).slice(last.length)}`;
  };
  const pl = liked(prev);
  const cl = liked(cur);
  const newLiked = cl.filter((p) => !pl.includes(p));
  const keptLiked = cl.filter((p) => pl.includes(p));
  if (keptLiked.length && newLiked.length) lines.push(`이전에도 ${j(keptLiked, "이", "가")} 좋았고, 이번엔 ${q(newLiked)}도 좋았어요.`);
  else if (pl.length && newLiked.length) lines.push(`이전엔 ${j(pl, "이", "가")} 좋았고, 이번엔 ${j(newLiked, "이", "가")} 좋았어요.`);
  else if (newLiked.length) lines.push(`이번엔 ${j(newLiked, "이", "가")} 좋았어요.`);
  else if (keptLiked.length) lines.push(`두 번 모두 ${j(keptLiked, "이", "가")} 좋았어요.`);
  const goneDis = disliked(prev).filter((p) => !disliked(cur).includes(p));
  const newDis = disliked(cur).filter((p) => !disliked(prev).includes(p));
  if (goneDis.length) lines.push(`이전에 아쉬웠던 ${j(goneDis, "은", "는")} 이번엔 아쉬운 점으로 남기지 않았어요.`);
  if (newDis.length) lines.push(`이번엔 ${j(newDis, "이", "가")} 아쉬웠어요.`);
  if (prev.rating && cur.rating && prev.rating !== cur.rating) {
    lines.push(`별점이 ${prev.rating.toFixed(1)}점에서 ${cur.rating.toFixed(1)}점으로 ${cur.rating > prev.rating ? "올랐어요" : "내려갔어요"}.`);
  } else if (prev.rating && cur.rating) lines.push(`별점은 두 번 모두 ${cur.rating.toFixed(1)}점이에요.`);
  const newEmo = cur.emotions.filter((e) => !prev.emotions.includes(e));
  if (newEmo.length) lines.push(`이번엔 ${jPlain(newEmo, "을", "를")} 새로 느꼈어요.`);
  return lines;
}
