// 취향 지도 집계 (지시서 6.9)
import { hashText } from "./card";
import { josa } from "./josa";
import type { RewindRecord } from "./types";

export type Period = "month" | "lastMonth" | "3m" | "year" | "all" | "custom";
/** 3차 A: 이번 달 / 지난달 / 최근 3개월 / 올해 / 전체 / 직접 선택 */
export const PERIODS: { value: Period; label: string }[] = [
  { value: "month", label: "이번 달" },
  { value: "lastMonth", label: "지난달" },
  { value: "3m", label: "최근 3개월" },
  { value: "year", label: "올해" },
  { value: "all", label: "전체" },
  { value: "custom", label: "직접 선택" },
];

/** from·to 는 직접 선택일 때만 (YYYY-MM-DD) */
export type TasteFilter = { period: Period; contentType: string; from?: string; to?: string };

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

const pad = (n: number) => String(n).padStart(2, "0");
/** 한국 시간 기준 오늘 (YYYY-MM-DD) */
export function todayKst(now = Date.now()) {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10);
}
function lastDay(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 기간의 시작일·종료일 (감상일 기준, 한국 시간). 전체는 둘 다 없음 */
export function periodRange(f: Pick<TasteFilter, "period" | "from" | "to">, now = Date.now()): { from?: string; to?: string } {
  const today = todayKst(now);
  const [y, m] = today.split("-").map(Number);
  switch (f.period) {
    case "month":
      return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDay(y, m))}` };
    case "lastMonth": {
      const ly = m === 1 ? y - 1 : y;
      const lm = m === 1 ? 12 : m - 1;
      return { from: `${ly}-${pad(lm)}-01`, to: `${ly}-${pad(lm)}-${pad(lastDay(ly, lm))}` };
    }
    case "3m": {
      const d = new Date(`${today}T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - 3);
      return { from: d.toISOString().slice(0, 10), to: today };
    }
    case "year":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "custom": {
      const [a, b] = [f.from, f.to].sort();
      return { from: a || undefined, to: b || undefined };
    }
    default:
      return {};
  }
}

/** 저장 키에 쓰는 기간 이름 (예: month:2026-12, year:2026, range:2026-09-01~2026-11-30, all) */
export function periodKeyOf(f: TasteFilter, now = Date.now()) {
  const r = periodRange(f, now);
  if (f.period === "all" || (!r.from && !r.to)) return "all";
  if (f.period === "month" || f.period === "lastMonth") return `month:${r.from!.slice(0, 7)}`;
  if (f.period === "year") return `year:${r.from!.slice(0, 4)}`;
  return `range:${r.from ?? ""}~${r.to ?? ""}`;
}

/** 기간 이름을 화면에 (예: 2026년 12월) */
export function periodLabel(f: TasteFilter, now = Date.now()) {
  const r = periodRange(f, now);
  if (!r.from && !r.to) return "전체 기간";
  if (f.period === "month" || f.period === "lastMonth") return `${Number(r.from!.slice(0, 4))}년 ${Number(r.from!.slice(5, 7))}월`;
  if (f.period === "year") return `${r.from!.slice(0, 4)}년`;
  const dot = (d?: string) => (d ? d.replaceAll("-", ".") : "");
  return `${dot(r.from)} ~ ${dot(r.to)}`;
}

function inPeriod(date: string, f: TasteFilter) {
  const r = periodRange(f);
  return (!r.from || date >= r.from) && (!r.to || date <= r.to);
}

/** 취향 지도에 쓰는 기록: 작성 완료, "분석하지 않기" 아님, 필터에 맞음 */
export function tasteRecords(all: RewindRecord[], f: TasteFilter) {
  return all.filter(
    (r) =>
      r.status === "done" &&
      !r.noAnalysis &&
      r.title.trim() &&
      inPeriod(r.experiencedAt, f) &&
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
  return `${f.period === "custom" ? periodKeyOf(f) : f.period}|${f.contentType || "전체"}`;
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
