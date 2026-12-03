"use client";
// 작은 알림(토스트). 어느 화면에서든 toast("문구") 로 띄웁니다.
import { db } from "./db";
import type { RewindRecord } from "./types";

export const TOAST_EVENT = "rewind:toast";

export function toast(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: message }));
}

const MILESTONES = [10, 50, 100];

/** 기록을 처음 완료했을 때: 10·50·100번째 기록, 새 콘텐츠 종류 첫 기록이면 축하 (지시서 6.8) */
export async function celebrate(record: RewindRecord) {
  const done = await db.records.filter((r) => r.status === "done").toArray();
  const n = done.length;
  if (MILESTONES.includes(n)) {
    toast(`${n}번째 기록이에요. 차곡차곡 쌓이고 있어요!`);
    return;
  }
  const type = record.contentType || "기타";
  if (type !== "기타" && done.filter((r) => (r.contentType || "기타") === type).length === 1) {
    toast(`첫 ${type} 기록이에요. 진열장에 새 칸이 생겼어요!`);
  }
}
