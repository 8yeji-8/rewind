"use client";
// 3차 M1: 칩 관리 (감정, 포인트, 콘텐츠 종류, 아쉬움 이유). 기본 칩과 직접 만든 칩을 한 표(chipConfigs)에서 다뤄요.
import { useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { COMMON_REASONS, CONTENT_TYPES, EMOTIONS, FIRST_POINTS, POINT_GROUPS, REASONS_BY_POINT, baseLabel, setChipRegistry } from "./constants";
import { db, newId } from "./db";
import type { ChipConfig, CustomChipKind, RewindRecord } from "./types";

export const CHIP_KINDS: { kind: CustomChipKind; label: string }[] = [
  { kind: "emotion", label: "감정" },
  { kind: "point", label: "포인트" },
  { kind: "contentType", label: "콘텐츠 종류" },
  { kind: "reason", label: "아쉬움 이유" },
];

export const POINT_GROUP_NAMES = POINT_GROUPS.map((g) => g.group);

const defaultId = (kind: CustomChipKind, label: string) => `default:${kind}:${label}`;

/** 처음 상태의 기본 칩 */
export function defaultChips(): ChipConfig[] {
  const at = "2026-01-01T00:00:00.000Z";
  const out: ChipConfig[] = [];
  const add = (kind: CustomChipKind, label: string, extra: Partial<ChipConfig> = {}) =>
    out.push({ id: defaultId(kind, label), kind, label, baseLabel: label, order: out.filter((c) => c.kind === kind).length, isDefault: true, deleted: false, createdAt: at, ...extra });
  EMOTIONS.forEach((e) => add("emotion", e));
  for (const g of POINT_GROUPS) if (g.group !== "기타") g.points.forEach((p) => add("point", p, { group: g.group }));
  CONTENT_TYPES.forEach((t) => add("contentType", t));
  // 아쉬움 이유: 같은 이유가 여러 포인트에 붙어 있으면 칩 하나로 묶어요
  const reasonPoints = new Map<string, string[]>();
  for (const [point, reasons] of Object.entries(REASONS_BY_POINT)) for (const r of reasons) reasonPoints.set(r, [...(reasonPoints.get(r) ?? []), point]);
  for (const [r, points] of reasonPoints) add("reason", r, { appliesToPoints: points });
  COMMON_REASONS.forEach((r) => add("reason", r, { appliesToPoints: [] }));
  return out;
}

let ensuring: Promise<void> | null = null;

/** 칩 표가 비어 있으면 기본 칩을 넣고, 예전에 직접 만든 칩(customChips)을 옮겨 담아요 */
export function ensureChips() {
  ensuring ??= (async () => {
    await db.transaction("rw", [db.chipConfigs, db.customChips], async () => {
      if ((await db.chipConfigs.count()) === 0) await db.chipConfigs.bulkAdd(defaultChips());
      await mergeOldCustomChips();
      await dropDuplicates();
    });
  })().finally(() => {
    ensuring = null;
  });
  return ensuring;
}

/** 예전 방식(customChips)으로 만든 칩을 칩 표로 옮기고 비워요 (가져오기한 옛 백업 파일 포함) */
async function mergeOldCustomChips() {
  const old = await db.customChips.toArray();
  if (!old.length) return;
  const all = await db.chipConfigs.toArray();
  for (const c of old.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (all.some((x) => x.kind === c.kind && x.label === c.label)) continue;
    const chip: ChipConfig = {
      id: newId(), kind: c.kind, label: c.label, order: all.filter((x) => x.kind === c.kind).length, isDefault: false, deleted: false, createdAt: c.createdAt,
      ...(c.kind === "point" ? { group: "기타" } : c.kind === "reason" ? { appliesToPoints: [] } : {}),
    };
    all.push(chip);
    await db.chipConfigs.add(chip);
  }
  await db.customChips.clear();
}

/** 가져오기로 같은 이름 칩이 두 개 생기면 하나만 남겨요 (보이는 칩 → 기본 칩 우선) */
async function dropDuplicates() {
  const all = await db.chipConfigs.toArray();
  const seen = new Map<string, ChipConfig>();
  const drop: string[] = [];
  const rank = (c: ChipConfig) => (c.deleted ? 0 : 2) + (c.isDefault ? 1 : 0);
  for (const c of all) {
    const k = `${c.kind}:${c.label}`;
    const prev = seen.get(k);
    if (!prev) seen.set(k, c);
    else if (rank(c) > rank(prev)) {
      drop.push(prev.id);
      seen.set(k, c);
    } else drop.push(c.id);
  }
  if (drop.length) await db.chipConfigs.bulkDelete(drop);
}

const byOrder = (a: ChipConfig, b: ChipConfig) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);

export type ChipLists = {
  all: ChipConfig[];
  emotions: string[];
  points: ChipConfig[];
  contentTypes: string[];
  reasons: ChipConfig[];
};

export function toLists(all: ChipConfig[]): ChipLists {
  const active = all.filter((c) => !c.deleted).sort(byOrder);
  return {
    all,
    emotions: active.filter((c) => c.kind === "emotion").map((c) => c.label),
    points: active.filter((c) => c.kind === "point"),
    contentTypes: active.filter((c) => c.kind === "contentType").map((c) => c.label),
    reasons: active.filter((c) => c.kind === "reason"),
  };
}

/** 지금 칩 목록 (읽는 동안은 기본 칩으로) */
const FALLBACK = toLists(defaultChips());

export function useChips(): ChipLists {
  useEffect(() => {
    ensureChips();
  }, []);
  const all = useLiveQuery(() => db.chipConfigs.toArray(), []);
  const lists = all?.length ? toLists(all) : FALLBACK;
  setChipRegistry(lists.all);
  return lists;
}

/** 콘텐츠 종류에 맞춰 정렬한 포인트 이름: 먼저 보여 줄 것 → 나머지 (지운 포인트는 빠져요) */
export function orderedPointsFor(lists: ChipLists, type?: string) {
  const first = FIRST_POINTS[baseLabel("contentType", type ?? "") as keyof typeof FIRST_POINTS] ?? [];
  const firstLabels = first
    .map((base) => lists.points.find((p) => (p.baseLabel ?? p.label) === base)?.label)
    .filter(Boolean) as string[];
  return [...firstLabels, ...lists.points.map((p) => p.label).filter((p) => !firstLabels.includes(p))];
}

/** 이 포인트에 붙는 아쉬움 이유 (포인트 전용 → 공통) */
export function reasonsFor(lists: ChipLists, point: string) {
  const own = lists.reasons.filter((r) => r.appliesToPoints?.includes(point)).map((r) => r.label);
  const common = lists.reasons.filter((r) => !r.appliesToPoints?.length).map((r) => r.label);
  return [...own, ...common];
}

// ---------- 바꾸기 ----------

/** 새 칩 (기록 화면의 "기타(직접 입력)"에서도 씀). 같은 이름의 지운 기본 칩이 있으면 다시 보이게 해요 */
export async function addChip(kind: CustomChipKind, label: string, extra: Pick<ChipConfig, "group" | "appliesToPoints"> = {}) {
  const clean = label.trim();
  if (!clean) return { ok: false as const, reason: "empty" };
  await ensureChips();
  const same = await db.chipConfigs.where("kind").equals(kind).filter((c) => c.label === clean).first();
  if (same && !same.deleted) return { ok: false as const, reason: "exists" };
  const order = (await db.chipConfigs.where("kind").equals(kind).count()) + 1000;
  if (same) {
    await db.chipConfigs.update(same.id, { deleted: false, order, ...extra });
    return { ok: true as const };
  }
  await db.chipConfigs.add({
    id: newId(), kind, label: clean, order, isDefault: false, deleted: false, createdAt: new Date().toISOString(),
    ...(kind === "point" ? { group: extra.group ?? "기타" } : {}),
    ...(kind === "reason" ? { appliesToPoints: extra.appliesToPoints ?? [] } : {}),
  });
  await normalizeOrder(kind);
  return { ok: true as const };
}

async function normalizeOrder(kind: CustomChipKind) {
  const list = (await db.chipConfigs.where("kind").equals(kind).toArray()).sort(byOrder);
  await Promise.all(list.map((c, i) => (c.order === i ? null : db.chipConfigs.update(c.id, { order: i }))));
}

/** 순서 바꾸기: 화면에 보이는 순서(ids) 그대로 저장 */
export async function reorderChips(kind: CustomChipKind, ids: string[]) {
  await db.transaction("rw", db.chipConfigs, async () => {
    const hidden = (await db.chipConfigs.where("kind").equals(kind).toArray()).filter((c) => !ids.includes(c.id)).sort(byOrder);
    await Promise.all([...ids, ...hidden.map((c) => c.id)].map((id, i) => db.chipConfigs.update(id, { order: i })));
  });
}

/** 칩이 쓰인 기록 수 (아쉬움 이유는 이유로 고른 기록) */
export function usesChip(r: RewindRecord, kind: CustomChipKind, label: string) {
  if (kind === "emotion") return r.emotions.includes(label);
  if (kind === "contentType") return (r.contentType || "기타") === label;
  if (kind === "point") return r.points.some((p) => p.point === label);
  return r.points.some((p) => p.reasons?.includes(label));
}

export async function countUses(kind: CustomChipKind, label: string) {
  return db.records.filter((r) => usesChip(r, kind, label)).count();
}

/** 기록 안의 칩 값 바꾸기 (to 가 이미 있으면 겹치지 않게 하나로) */
function replaceIn(r: RewindRecord, kind: CustomChipKind, from: string, to: string): Partial<RewindRecord> {
  const swap = (xs: string[]) => [...new Set(xs.map((x) => (x === from ? to : x)))];
  if (kind === "emotion") return { emotions: swap(r.emotions) };
  if (kind === "contentType") return { contentType: to };
  if (kind === "point") {
    const points: RewindRecord["points"] = [];
    for (const p of r.points) {
      const next = p.point === from ? { ...p, point: to } : p;
      const dup = points.find((x) => x.point === next.point && x.type === next.type);
      if (dup) dup.reasons = [...new Set([...(dup.reasons ?? []), ...(next.reasons ?? [])])];
      else points.push(next);
    }
    return { points };
  }
  return { points: r.points.map((p) => (p.reasons?.includes(from) ? { ...p, reasons: swap(p.reasons) } : p)) };
}

/** 기록·아이디어·아쉬움 이유 연결에서 이름을 바꿔요. 기록의 "수정한 시각"은 그대로 둬요 */
async function rewriteEverywhere(kind: CustomChipKind, from: string, to: string) {
  await db.transaction("rw", [db.records, db.ideas, db.chipConfigs], async () => {
    const hit = await db.records.filter((r) => usesChip(r, kind, from)).toArray();
    await Promise.all(hit.map((r) => db.records.update(r.id, replaceIn(r, kind, from, to))));
    if (kind === "point") {
      await db.ideas.filter((i) => i.points.includes(from)).modify((i) => {
        i.points = [...new Set(i.points.map((p) => (p === from ? to : p)))];
      });
      await db.chipConfigs.where("kind").equals("reason").modify((c) => {
        if (c.appliesToPoints?.includes(from)) c.appliesToPoints = [...new Set(c.appliesToPoints.map((p) => (p === from ? to : p)))];
      });
    }
    if (kind === "contentType") {
      await db.ideas.filter((i) => i.contentTypes.includes(from)).modify((i) => {
        i.contentTypes = [...new Set(i.contentTypes.map((p) => (p === from ? to : p)))];
      });
    }
  });
}

export async function renameChip(chip: ChipConfig, label: string) {
  const clean = label.trim();
  if (!clean || clean === chip.label) return { ok: false as const, reason: "empty" };
  const same = await db.chipConfigs.where("kind").equals(chip.kind).filter((c) => c.label === clean && c.id !== chip.id).first();
  if (same && !same.deleted) return { ok: false as const, reason: "exists" };
  if (same) await db.chipConfigs.delete(same.id); // 지워 둔 같은 이름 칩은 정리
  await db.chipConfigs.update(chip.id, { label: clean });
  await rewriteEverywhere(chip.kind, chip.label, clean);
  return { ok: true as const };
}

export async function updateChipMeta(chip: ChipConfig, patch: Pick<ChipConfig, "group" | "appliesToPoints">) {
  await db.chipConfigs.update(chip.id, patch);
}

/**
 * 지우기. 기본 칩은 표시만 숨기고(되돌리기용), 직접 만든 칩은 지워요.
 * mergeInto 를 주면 기존 기록의 값도 그 칩으로 바꿔요. 주지 않으면 기록의 값은 그대로 남아요.
 */
export async function deleteChip(chip: ChipConfig, mergeInto?: string) {
  if (chip.kind === "contentType") {
    const left = await db.chipConfigs.where("kind").equals("contentType").filter((c) => !c.deleted && c.id !== chip.id).count();
    if (left === 0 || (chip.baseLabel ?? chip.label) === "기타") return { ok: false as const, reason: "keep_etc" };
  }
  if (mergeInto && mergeInto !== chip.label) await rewriteEverywhere(chip.kind, chip.label, mergeInto);
  if (chip.isDefault) await db.chipConfigs.update(chip.id, { deleted: true });
  else await db.chipConfigs.delete(chip.id);
  return { ok: true as const };
}

/** 기본 칩 되돌리기: 지운 기본 칩을 다시 보이게 해요 (이름을 바꾼 칩과 직접 만든 칩은 그대로) */
export async function restoreDefaults(kind?: CustomChipKind) {
  await ensureChips();
  let restored = 0;
  await db.transaction("rw", db.chipConfigs, async () => {
    for (const d of defaultChips()) {
      if (kind && d.kind !== kind) continue;
      const cur = await db.chipConfigs.get(d.id);
      if (!cur) {
        // 같은 이름의 직접 만든 칩이 있으면 그걸 두고 건너뛰어요
        const same = await db.chipConfigs.where("kind").equals(d.kind).filter((c) => c.label === d.label).first();
        if (same) continue;
        await db.chipConfigs.add({ ...d, order: d.order - 1000 });
        restored++;
      } else if (cur.deleted) {
        await db.chipConfigs.update(d.id, { deleted: false });
        restored++;
      }
    }
  });
  return restored;
}

/** 지금 칩 이름 목록 (훅 밖에서: AI 요청에 함께 보낼 때) */
export async function currentChipLabels() {
  await ensureChips();
  const lists = toLists(await db.chipConfigs.toArray());
  return {
    points: lists.points.map((p) => p.label),
    pointGroups: Object.fromEntries(lists.points.map((p) => [p.label, p.group ?? "기타"])) as Record<string, string>,
    emotions: lists.emotions,
  };
}
