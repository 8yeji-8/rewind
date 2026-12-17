"use client";
// 3차 C: 공유. 서버에 저장하지 않고, 고른 내용을 압축해서 링크 주소(#뒤)에 담아요.
// 링크를 연 사람의 브라우저가 주소를 풀어 공유 페이지를 그려요. # 뒤는 서버로 보내지지 않아요.
import { z } from "zod";
import { db, newId } from "./db";
import { josa } from "./josa";
import { computeTaste } from "./taste";
import type { AnalysisCard, RewindRecord, SharedLinkLog } from "./types";

const short = (max: number) => z.string().max(max);

const TasteSchema = z.object({
  k: z.literal("t"),
  v: z.literal(1),
  n: short(20).optional(),
  per: short(40),
  l: z.array(z.object({ p: short(30), c: z.number().int().min(0).max(9999) })).max(3).optional(),
  d: z.object({ p: short(30), r: z.array(short(30)).max(3).optional() }).optional(),
  e: z.array(short(20)).max(3).optional(),
  s: z.array(short(200)).max(2).optional(),
  kw: z.object({ w: short(20), s: short(200) }).optional(),
  w: z.array(z.object({ t: short(60), ty: short(20).optional(), p: z.array(short(30)).max(5).optional() })).max(5).optional(),
  sp: z.boolean(),
  at: short(10),
});

const CardSchema = z.object({
  k: z.literal("c"),
  v: z.literal(1),
  n: short(20).optional(),
  t: short(60),
  ty: short(20).optional(),
  cr: short(40).optional(),
  ol: short(200).optional(),
  l: z.array(short(30)).max(8).optional(),
  d: z.array(z.object({ p: short(30), r: z.array(short(30)).max(3).optional() })).max(8).optional(),
  ke: z.array(short(120)).max(4).optional(),
  mi: short(300).optional(),
  q: z.object({ x: short(160), k: short(10).optional(), loc: short(40).optional() }).optional(),
  sp: z.boolean(),
  at: short(10),
});

export type SharedTaste = z.infer<typeof TasteSchema>;
export type SharedCard = z.infer<typeof CardSchema>;
export type SharePayload = SharedTaste | SharedCard;

const PayloadSchema = z.discriminatedUnion("k", [TasteSchema, CardSchema]);

/** 이 길이를 넘으면 일부 메신저에서 링크가 잘릴 수 있어요 */
export const LINK_WARN_LENGTH = 3000;
/** 이 길이를 넘으면 링크를 만들지 않아요 */
export const LINK_MAX_LENGTH = 7000;
const PREFIX = "1.";

function toBase64Url(bytes: Uint8Array) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function fromBase64Url(text: string) {
  const b64 = text.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** 공유 내용 → 주소에 넣을 글자 */
export async function encodePayload(p: SharePayload) {
  const json = new TextEncoder().encode(JSON.stringify(p));
  return PREFIX + toBase64Url(await pipe(json, new CompressionStream("deflate-raw")));
}

/** 주소의 글자 → 공유 내용. 깨졌거나 모르는 형식이면 null */
export async function decodePayload(code: string): Promise<SharePayload | null> {
  try {
    if (!code.startsWith(PREFIX)) return null;
    const raw = await pipe(fromBase64Url(code.slice(PREFIX.length)), new DecompressionStream("deflate-raw"));
    const parsed = PayloadSchema.safeParse(JSON.parse(new TextDecoder().decode(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function shareUrl(code: string) {
  return `${window.location.origin}/share#${code}`;
}

export async function logSharedLink(entry: Omit<SharedLinkLog, "id" | "createdAt">) {
  await db.sharedLinks.add({ ...entry, id: newId(), createdAt: new Date().toISOString() });
}

/** 인용은 2줄, 120자까지만 (가사·본문 전체는 담지 않아요) */
export function clipQuote(text: string) {
  const lines = text.trim().split(/\n+/).slice(0, 2).join("\n");
  return lines.length > 120 ? `${lines.slice(0, 119)}…` : lines;
}

const cut = (s: string | undefined, n: number) => (s ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : undefined);

// ───────── 보내는 쪽: 고를 수 있는 항목 ─────────

export type TasteSource = {
  periodLabel: string;
  liked: { p: string; c: number }[];
  disliked?: { p: string; r: string[] };
  emotions: string[];
  sentences: string[];
  keyword?: { w: string; s: string };
  works: { id: string; t: string; ty?: string; p: string[] }[];
};

export type TasteToggles = {
  nickname: string;
  liked: boolean;
  disliked: boolean;
  emotions: boolean;
  sentences: boolean;
  keyword: boolean;
  works: number; // 0이면 담지 않음, 3~5
  spoiler: boolean;
};

export const TASTE_ITEM_LABELS: Record<Exclude<keyof TasteToggles, "nickname" | "spoiler">, string> = {
  liked: "좋았던 포인트 Top 3",
  disliked: "아쉬웠던 포인트",
  emotions: "자주 느낀 감정",
  sentences: "취향 문장",
  keyword: "기간 키워드",
  works: "대표 작품",
};

/** 대표 작품: 별점이 높고 좋았던 포인트가 있는 기록부터 ("분석하지 않기"·작성 중 기록은 taste.records 에 없어요) */
export function pickWorks(records: RewindRecord[], max = 5) {
  return [...records]
    .filter((r) => r.title.trim() && r.watchStatus !== "wish")
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.points.filter((p) => p.type === "liked").length - a.points.filter((p) => p.type === "liked").length || b.experiencedAt.localeCompare(a.experiencedAt))
    .slice(0, max)
    .map((r) => ({ id: r.id, t: r.title, ty: r.contentType, p: r.points.filter((p) => p.type === "liked").map((p) => p.point).slice(0, 5) }));
}

export function buildTastePayload(src: TasteSource, t: TasteToggles): SharedTaste {
  return {
    k: "t",
    v: 1,
    ...(t.nickname.trim() ? { n: t.nickname.trim().slice(0, 20) } : {}),
    per: src.periodLabel,
    ...(t.liked && src.liked.length ? { l: src.liked.slice(0, 3) } : {}),
    ...(t.disliked && src.disliked ? { d: { p: src.disliked.p, ...(src.disliked.r.length ? { r: src.disliked.r.slice(0, 2) } : {}) } } : {}),
    ...(t.emotions && src.emotions.length ? { e: src.emotions.slice(0, 3) } : {}),
    ...(t.sentences && src.sentences.length ? { s: src.sentences.slice(0, 2).map((x) => cut(x, 200)!) } : {}),
    ...(t.keyword && src.keyword ? { kw: { w: src.keyword.w, s: cut(src.keyword.s, 200)! } } : {}),
    ...(t.works > 0 && src.works.length ? { w: src.works.slice(0, t.works).map(({ t: title, ty, p }) => ({ t: cut(title, 60)!, ...(ty ? { ty } : {}), ...(p.length ? { p } : {}) })) } : {}),
    sp: t.spoiler,
    at: new Date().toISOString().slice(0, 10),
  };
}

export type CardToggles = {
  nickname: string;
  oneLiner: boolean;
  liked: boolean;
  disliked: boolean;
  keyElements: boolean;
  interpretation: boolean;
  /** 담을 인용 메모 id (없으면 담지 않음) */
  quoteId: string;
  spoiler: boolean;
};

export const CARD_ITEM_LABELS: Record<"oneLiner" | "liked" | "disliked" | "keyElements" | "interpretation", string> = {
  oneLiner: "한 줄 평",
  liked: "좋았던 포인트",
  disliked: "아쉬웠던 포인트",
  keyElements: "핵심 장면·요소",
  interpretation: "내 해석",
};

export function cardValues(record: RewindRecord, card: AnalysisCard) {
  const val = (k: string) => card.fields.filter((f) => f.key === k && f.value.trim()).map((f) => f.value.trim());
  return {
    oneLiner: val("one_liner")[0] ?? record.oneLiner?.trim() ?? "",
    liked: record.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point),
    disliked: record.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => ({ p: p.point, r: p.reasons ?? [] })),
    keyElements: val("key_elements"),
    interpretation: val("my_interpretation")[0] ?? "",
  };
}

export function buildCardPayload(record: RewindRecord, card: AnalysisCard, t: CardToggles): SharedCard {
  const v = cardValues(record, card);
  const quote = record.quotes.find((q) => q.id === t.quoteId && q.text.trim());
  return {
    k: "c",
    v: 1,
    ...(t.nickname.trim() ? { n: t.nickname.trim().slice(0, 20) } : {}),
    t: cut(record.title, 60) || "제목 없음",
    ...(record.contentType ? { ty: record.contentType } : {}),
    ...(record.creator ? { cr: cut(record.creator, 40) } : {}),
    ...(t.oneLiner && v.oneLiner ? { ol: cut(v.oneLiner, 200) } : {}),
    ...(t.liked && v.liked.length ? { l: v.liked.slice(0, 8) } : {}),
    ...(t.disliked && v.disliked.length ? { d: v.disliked.slice(0, 8).map((d) => ({ p: d.p, ...(d.r.length ? { r: d.r.slice(0, 3) } : {}) })) } : {}),
    ...(t.keyElements && v.keyElements.length ? { ke: v.keyElements.slice(0, 4).map((x) => cut(x, 120)!) } : {}),
    ...(t.interpretation && v.interpretation ? { mi: cut(v.interpretation, 300) } : {}),
    ...(quote ? { q: { x: clipQuote(quote.text), k: quote.kind, ...(quote.location ? { loc: cut(quote.location, 40) } : {}) } } : {}),
    sp: t.spoiler,
    at: new Date().toISOString().slice(0, 10),
  };
}

/** 링크에 담긴 항목 이름 (마이페이지 목록용) */
export function includedItems(p: SharePayload) {
  if (p.k === "t") {
    return [
      p.n && "닉네임",
      p.l && TASTE_ITEM_LABELS.liked,
      p.d && TASTE_ITEM_LABELS.disliked,
      p.e && TASTE_ITEM_LABELS.emotions,
      p.s && TASTE_ITEM_LABELS.sentences,
      p.kw && TASTE_ITEM_LABELS.keyword,
      p.w && `${TASTE_ITEM_LABELS.works} ${p.w.length}개`,
    ].filter(Boolean) as string[];
  }
  return [
    p.n && "닉네임",
    p.ol && CARD_ITEM_LABELS.oneLiner,
    p.l && CARD_ITEM_LABELS.liked,
    p.d && CARD_ITEM_LABELS.disliked,
    p.ke && CARD_ITEM_LABELS.keyElements,
    p.mi && CARD_ITEM_LABELS.interpretation,
    p.q && "인용 메모",
  ].filter(Boolean) as string[];
}

// ───────── 받는 쪽: 나와 비교하기 (이 브라우저 안에서만 계산, 어디로도 보내지 않아요) ─────────

export const COMPARE_MIN_RECORDS = 3;

export type Comparison = {
  myCount: number;
  same: string[];
  onlyTheirs: string[];
  onlyMine: string[];
  sameEmotions: string[];
  /** 0~1 단순 겹침 정도 */
  overlap: number;
  level: "많이 닮았어요" | "조금 닮았어요" | "서로 다른 결이에요";
  sentences: string[];
  /** 상대의 대표 작품 중 내가 좋아할 만한 것 */
  forMe: { t: string; ty?: string; because: string[] }[];
  /** 내 기록 중 상대가 좋아할 만한 것 */
  forThem: { id: string; t: string; ty?: string; because: string[] }[];
};

export function compareTaste(shared: SharedTaste, all: RewindRecord[]): Comparison | null {
  const mine = computeTaste(all, { period: "all", contentType: "" });
  if (mine.records.length < COMPARE_MIN_RECORDS) return null;
  const myTop = mine.liked.slice(0, 8).map((s) => s.point);
  const myTop3 = myTop.slice(0, 3);
  // 상대의 좋았던 포인트: Top 3 + 대표 작품에 붙은 포인트
  const theirs = [...new Set([...(shared.l ?? []).map((x) => x.p), ...(shared.w ?? []).flatMap((w) => w.p ?? [])])];
  const theirTop = (shared.l ?? []).map((x) => x.p);
  const same = theirs.filter((p) => myTop.includes(p));
  const onlyTheirs = (theirTop.length ? theirTop : theirs).filter((p) => !myTop.includes(p)).slice(0, 3);
  const onlyMine = myTop3.filter((p) => !theirs.includes(p));
  const myEmotions = mine.emotions.slice(0, 5).map((e) => e.emotion);
  const sameEmotions = (shared.e ?? []).filter((e) => myEmotions.includes(e));

  const pointPart = theirs.length ? same.length / Math.min(theirs.length, Math.max(myTop.length, 1)) : 0;
  const emoPart = shared.e?.length ? sameEmotions.length / shared.e.length : pointPart;
  const overlap = Math.min(1, pointPart * 0.7 + emoPart * 0.3);
  const level = overlap >= 0.55 ? "많이 닮았어요" : overlap >= 0.25 ? "조금 닮았어요" : "서로 다른 결이에요";

  const q = (xs: string[]) => xs.map((x) => `'${x}'`).join(", ");
  const sentences: string[] = [];
  if (same.length) sentences.push(`두 분 모두 ${q(same.slice(0, 3))}에 자주 끌렸어요.`);
  const pt = (w: string, a: string, b: string) => josa(w, a, b).slice(w.length);
  if (sameEmotions.length) sentences.push(`작품을 보고 ${q(sameEmotions)}${pt(sameEmotions.at(-1)!, "을", "를")} 자주 느낀 점도 닮았어요.`);
  if (onlyTheirs.length) sentences.push(`상대는 ${q(onlyTheirs)} 쪽을, 나는 ${onlyMine.length ? q(onlyMine) : "다른 포인트"} 쪽을 더 자주 골랐어요.`);
  if (shared.d && mine.disliked[0]?.point === shared.d.p) sentences.push(`아쉬움을 느끼는 지점도 '${shared.d.p}'${pt(shared.d.p, "으로", "로")} 같아요.`);
  if (!sentences.length) sentences.push("겹치는 포인트가 아직 적어요. 서로의 대표 작품에서 새로운 취향을 찾아볼 수 있어요.");

  const myTitles = new Set(all.map((r) => r.title.trim().toLowerCase()));
  const forMe = (shared.w ?? [])
    .filter((w) => !myTitles.has(w.t.trim().toLowerCase()))
    .map((w) => ({ t: w.t, ty: w.ty, because: (w.p ?? []).filter((p) => myTop.includes(p)) }))
    .filter((w) => w.because.length)
    .slice(0, 3);
  const theirTitles = new Set((shared.w ?? []).map((w) => w.t.trim().toLowerCase()));
  const forThem = mine.records
    .filter((r) => !theirTitles.has(r.title.trim().toLowerCase()) && r.watchStatus !== "wish")
    .map((r) => ({ r, because: r.points.filter((p) => p.type === "liked" && theirTop.includes(p.point)).map((p) => p.point) }))
    .filter((x) => x.because.length)
    .sort((a, b) => b.because.length - a.because.length || (b.r.rating ?? 0) - (a.r.rating ?? 0))
    .slice(0, 3)
    .map(({ r, because }) => ({ id: r.id, t: r.title, ty: r.contentType, because }));

  return { myCount: mine.records.length, same, onlyTheirs, onlyMine, sameEmotions, overlap, level, sentences, forMe, forThem };
}
