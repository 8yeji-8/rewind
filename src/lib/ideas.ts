"use client";
// 아이디어 서랍 (2차 기능 A). 서랍에 넣을 때는 사용자 원문을 그대로 복사합니다.
import { CARD_KEYS } from "./card";
import { db, newId } from "./db";
import type { AnalysisCard, Idea, IdeaOrigin, IdeaStatus, RewindRecord } from "./types";

export const IDEA_STATUSES: { value: IdeaStatus; label: string }[] = [
  { value: "seed", label: "씨앗" },
  { value: "growing", label: "키우는 중" },
  { value: "done", label: "완성" },
  { value: "archived", label: "보관" },
];
export const STATUS_LABEL = Object.fromEntries(IDEA_STATUSES.map((s) => [s.value, s.label])) as Record<IdeaStatus, string>;

export const ORIGIN_LABEL: Record<IdeaOrigin, string> = {
  improvement: "개선 아이디어",
  card_field: "분석 카드",
  thought_seed: "생각 씨앗",
  my_perspective: "나만의 관점",
  surprise_answer: "의외의 취향",
  ai_combo: "AI 조합",
  manual: "직접 작성",
};

export function cardFieldLabel(key?: string) {
  return CARD_KEYS.find((k) => k.key === key)?.label;
}

/** 기록에서 확인된 포인트 (좋았던 것 먼저) */
export function pointsOf(records: RewindRecord[]) {
  const set = new Set<string>();
  for (const r of records) for (const p of r.points) if (p.confirmed) set.add(p.point);
  return [...set];
}

export function contentTypesOf(records: RewindRecord[]) {
  return [...new Set(records.map((r) => r.contentType).filter(Boolean) as string[])];
}

const sameText = (a: string, b: string) => a.trim().replace(/\s+/g, " ") === b.trim().replace(/\s+/g, " ");

/** 이 기록의 이 출처에서 같은 내용이 이미 서랍에 있는지 */
export async function findIdea(recordId: string, origin: IdeaOrigin, content: string) {
  const list = await db.ideas.where("sourceRecordIds").equals(recordId).toArray();
  return list.find((i) => i.origin === origin && sameText(i.content, content));
}

type NewIdea = {
  content: string;
  title?: string;
  origin: IdeaOrigin;
  records?: RewindRecord[];
  sourceField?: string;
  autoCollected?: boolean;
  isAiGenerated?: boolean;
  sourceIdeaIds?: string[];
  points?: string[];
  contentTypes?: string[];
};

export async function addIdea(input: NewIdea) {
  const now = new Date().toISOString();
  const records = input.records ?? [];
  const idea: Idea = {
    id: newId(),
    title: input.title?.trim() || undefined,
    content: input.content.trim(),
    origin: input.origin,
    isAiGenerated: input.isAiGenerated ?? false,
    autoCollected: input.autoCollected || undefined,
    sourceField: input.sourceField,
    sourceRecordIds: records.map((r) => r.id),
    sourceIdeaIds: input.sourceIdeaIds,
    points: input.points ?? pointsOf(records),
    contentTypes: input.contentTypes ?? contentTypesOf(records),
    status: "seed",
    memos: [],
    createdAt: now,
    updatedAt: now,
  };
  await db.ideas.add(idea);
  return idea;
}

/** "서랍에 넣기": 같은 내용이 이미 있으면 그대로 두고 그 카드를 돌려줌 */
export async function putInDrawer(record: RewindRecord, origin: IdeaOrigin, content: string, sourceField?: string) {
  const existing = await findIdea(record.id, origin, content);
  if (existing) return existing;
  return addIdea({ content, origin, records: [record], sourceField });
}

/**
 * 분석 카드의 개선 아이디어를 서랍에 자동으로 넣습니다.
 * 한 번 넣은 문장은 card.collectedIdeas 에 적어 두어, 서랍에서 지운 뒤 카드를 다시 만들어도 되살아나지 않게 해요.
 * 돌려준 카드를 저장해야 합니다.
 */
export async function collectImprovementIdeas(record: RewindRecord, card: AnalysisCard): Promise<AnalysisCard> {
  if (record.noAnalysis) return card;
  const collected = new Set(card.collectedIdeas ?? []);
  const values = card.fields.filter((f) => f.key === "improvement_idea" && f.value.trim()).map((f) => f.value.trim());
  let changed = false;
  for (const value of values) {
    if (collected.has(value)) continue;
    if (!(await findIdea(record.id, "improvement", value))) {
      await addIdea({ content: value, origin: "improvement", records: [record], sourceField: "improvement_idea", autoCollected: true });
    }
    collected.add(value);
    changed = true;
  }
  return changed ? { ...card, collectedIdeas: [...collected] } : card;
}

export async function updateIdea(id: string, patch: Partial<Idea>) {
  await db.ideas.update(id, { ...patch, updatedAt: new Date().toISOString() });
}

export async function addMemo(idea: Idea, text: string) {
  const clean = text.trim();
  if (!clean) return;
  await updateIdea(idea.id, { memos: [...idea.memos, { text: clean, createdAt: new Date().toISOString() }] });
}

export async function deleteIdea(id: string) {
  await db.ideas.delete(id);
}

export type IdeaSort = "latest" | "oldest" | "updated";
export const IDEA_SORTS: { value: IdeaSort; label: string }[] = [
  { value: "latest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
  { value: "updated", label: "최근 수정순" },
];

export function sortIdeas(list: Idea[], sort: IdeaSort) {
  const out = [...list];
  if (sort === "latest") out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "oldest") out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (sort === "updated") out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return out;
}

/** 검색: 내용, 제목, 메모, 출처 작품명 */
export function matchIdea(idea: Idea, query: string, recordsById: Map<string, RewindRecord>) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [idea.title, idea.content, ...idea.memos.map((m) => m.text), ...idea.sourceRecordIds.map((id) => recordsById.get(id)?.title)]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
  return hay.includes(q);
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}
