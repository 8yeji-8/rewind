// 취향 지도 집계 (지시서 6.9)
import { hashText } from "./card";
import { josa } from "./josa";
import type { RewindRecord } from "./types";

export type Period = "all" | "month" | "3m" | "year";
export const PERIODS: { value: Period; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "month", label: "이번 달" },
  { value: "3m", label: "최근 3개월" },
  { value: "year", label: "올해" },
];

export type TasteFilter = { period: Period; contentType: string };

/** 반영 비중: 확인된 포인트 1, 자유 기록의 확인 안 된 제안 0.5, "분석하지 않기" 기록은 0 */
const CONFIRMED = 1;
const SUGGESTED = 0.5;

export type PointStat = {
  point: string;
  score: number;
  count: number;
  records: RewindRecord[];
  reasons: { reason: string; count: number }[];
  tier: 1 | 2 | 3;
};

export type Taste = {
  records: RewindRecord[];
  liked: PointStat[];
  disliked: PointStat[];
  emotions: { emotion: string; score: number; count: number; recordIds: string[] }[];
};

function inPeriod(date: string, period: Period, now = new Date()) {
  if (period === "all") return true;
  const d = new Date(`${date}T00:00:00`);
  if (period === "year") return d.getFullYear() === now.getFullYear();
  if (period === "month") return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  const from = new Date(now);
  from.setMonth(from.getMonth() - 3);
  return d >= from;
}

/** 취향 지도에 쓰는 기록: 작성 완료, "분석하지 않기" 아님, 필터에 맞음 */
export function tasteRecords(all: RewindRecord[], f: TasteFilter) {
  return all.filter(
    (r) =>
      r.status === "done" &&
      !r.noAnalysis &&
      r.title.trim() &&
      inPeriod(r.experiencedAt, f.period) &&
      (!f.contentType || (r.contentType ?? "기타") === f.contentType),
  );
}

export function computeTaste(all: RewindRecord[], f: TasteFilter): Taste {
  const records = tasteRecords(all, f).sort((a, b) => b.experiencedAt.localeCompare(a.experiencedAt));
  const maps = { liked: new Map<string, PointStat>(), disliked: new Map<string, PointStat>() };
  const emo = new Map<string, { emotion: string; score: number; count: number; recordIds: string[] }>();

  for (const r of records) {
    for (const p of r.points) {
      const w = p.confirmed ? CONFIRMED : SUGGESTED;
      const map = maps[p.type];
      const s = map.get(p.point) ?? { point: p.point, score: 0, count: 0, records: [], reasons: [], tier: 1 as const };
      s.score += w;
      s.count += 1;
      if (!s.records.includes(r)) s.records.push(r);
      for (const reason of p.reasons ?? []) {
        const x = s.reasons.find((y) => y.reason === reason);
        if (x) x.count++;
        else s.reasons.push({ reason, count: 1 });
      }
      map.set(p.point, s);
    }
    const addEmotion = (e: string, w: number) => {
      const s = emo.get(e) ?? { emotion: e, score: 0, count: 0, recordIds: [] };
      s.score += w;
      s.count += 1;
      s.recordIds.push(r.id);
      emo.set(e, s);
    };
    r.emotions.forEach((e) => addEmotion(e, CONFIRMED));
    r.freeSuggestions?.emotions.forEach((e) => addEmotion(e, SUGGESTED));
  }

  const rank = (m: Map<string, PointStat>) => {
    const list = [...m.values()].sort((a, b) => b.score - a.score || b.count - a.count);
    const max = list[0]?.score ?? 1;
    for (const s of list) {
      s.tier = s.score >= max * 0.66 ? 3 : s.score >= max * 0.33 ? 2 : 1;
      s.reasons.sort((a, b) => b.count - a.count);
    }
    return list;
  };
  return {
    records,
    liked: rank(maps.liked),
    disliked: rank(maps.disliked),
    emotions: [...emo.values()].sort((a, b) => b.score - a.score).slice(0, 10),
  };
}

export function filterKey(f: TasteFilter) {
  return `${f.period}|${f.contentType || "전체"}`;
}

export function tasteBasis(t: Taste) {
  return hashText(
    JSON.stringify([
      t.records.map((r) => r.id),
      t.liked.map((s) => [s.point, s.score]),
      t.disliked.map((s) => [s.point, s.score]),
      t.emotions.map((e) => [e.emotion, e.score]),
    ]),
  );
}

/** 취향 문장을 만들 최소 기록 수 */
export const SENTENCE_MIN_RECORDS = 5;
/** 이보다 적으면 빈 수첩 */
export const MAP_MIN_RECORDS = 3;

/** AI 없이 만드는 취향 문장: 집계를 그대로 경향형 문장으로 */
export function basicSentences(t: Taste) {
  const out: { text: string; evidenceRecordIds: string[] }[] = [];
  const top = t.liked.slice(0, 2);
  if (top.length) {
    const [a, b] = top.map((x) => x.point);
    const names = b ? `'${a}'${josa(a, "과", "와").slice(a.length)} '${b}'` : `'${a}'`;
    out.push({
      text: `지금까지의 기록에서는 ${names}에 자주 끌리셨어요.`,
      evidenceRecordIds: Array.from(new Set(top.flatMap((s) => s.records.map((r) => r.id)))),
    });
  }
  const d = t.disliked[0];
  if (d) {
    const reason = d.reasons[0]?.reason;
    out.push({
      text: reason
        ? `'${d.point}'에서 '${reason}' 때문에 아쉬웠던 적이 많았어요.`
        : `'${d.point}' 쪽이 아쉬웠던 적이 많았어요.`,
      evidenceRecordIds: d.records.map((r) => r.id),
    });
  }
  const e = t.emotions[0];
  if (e) out.push({ text: `기록에서 가장 자주 남긴 감정은 '${e.emotion}'${josa(e.emotion, "이었어요", "였어요").slice(e.emotion.length)}.`, evidenceRecordIds: Array.from(new Set(e.recordIds)) });
  return out.slice(0, 3);
}
