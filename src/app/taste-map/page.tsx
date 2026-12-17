"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarHeart, RefreshCw } from "lucide-react";
import { Button, IndexTabs, PageHeader, buttonClass } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { SurpriseNotes } from "@/components/taste/SurpriseNotes";
import { DeepRecordNotice } from "@/components/taste/DeepRecordNotice";
import { PeriodKeywordNote } from "@/components/taste/PeriodKeywordNote";
import { RecommendView } from "@/components/taste/RecommendView";
import { TasteShareButton } from "@/components/share/TasteShareButton";
import { hashText } from "@/lib/card";
import { useChips } from "@/lib/chips";
import { db } from "@/lib/db";
import {
  MAP_MIN_RECORDS,
  PERIODS,
  SENTENCE_MIN_RECORDS,
  basicSentences,
  computeTaste,
  filterKey,
  periodKeyOf,
  periodLabel,
  todayKst,
  tasteBasis,
  type Period,
  type PointStat,
  type Taste,
  type TasteFilter,
} from "@/lib/taste";
import type { RewindRecord, TasteSentenceCache } from "@/lib/types";

/** 이름으로 정해지는 0~1 사이 값 (매번 같은 자리) */
function seeded(text: string, salt = 0) {
  return (parseInt(hashText(text + salt), 36) % 1000) / 1000;
}

// 경향(취향 문장)마다 색이 번지는 자리와 색 (가로·세로 %, 안쪽 색, 바깥 색)
const FIELDS = [
  { x: 22, y: 42, c1: "#DDF163", c2: "#7FD6FF" },
  { x: 70, y: 30, c1: "#C7B4F3", c2: "#F49BB4" },
  { x: 50, y: 76, c1: "#FF7A2E", c2: "#E6B935" },
  { x: 86, y: 74, c1: "#BDF2CF", c2: "#2F6BFF" },
];

type Sentence = TasteSentenceCache["sentences"][number];

const MAP_H = 580;
/** 선이 글자 위를 지나가도 읽히도록 옅은 흰 테두리 */
const HALO = "0 0 4px rgba(255,255,255,0.85), 0 0 1px rgba(255,255,255,0.9)";
const BOX_W = 250;

type Rect = { x: number; y: number; w: number; h: number };
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** 경향 문장 상자의 대략적인 크기 (px). 18px 굵은 글씨 한 글자 ≈ 17px */
function sentenceRect(text: string, cx: number, cy: number): Rect {
  const lines = Math.max(1, Math.ceil((text.length * 17) / BOX_W));
  const h = 34 + lines * 23;
  return { x: cx - BOX_W / 2 - 10, y: cy - h / 2 - 8, w: BOX_W + 20, h: h + 16 };
}

/** 별자리 지도: 경향마다 색이 번지고, 그 경향을 만든 기록이 점으로 찍혀 얇은 선으로 이어져요.
 *  기록 이름이 문장이나 다른 이름과 겹치지 않도록 빈자리를 찾아 점을 놓아요. */
function Constellation({ sentences, byId }: { sentences: Sentence[]; byId: Map<string, RewindRecord> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(1100);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 1100));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shown = sentences.slice(0, FIELDS.length);
  const pos = new Map<string, { x: number; y: number; left: boolean }>();
  // 이미 차지한 자리: 문장 상자, 놓은 점과 이름
  const taken: Rect[] = shown.map((s, i) => sentenceRect(s.text, (FIELDS[i].x / 100) * W, (FIELDS[i].y / 100) * MAP_H));
  const labelRect = (px: number, py: number, title: string, left: boolean): Rect => {
    const lw = Math.min(220, title.length * 12.5 + 8);
    return { x: left ? px - 12 - lw : px - 8, y: py - 12, w: lw + 20, h: 24 };
  };
  const groups = shown.map((s, i) => {
    const f = FIELDS[i];
    const ids = s.evidenceRecordIds.filter((id) => byId.has(id));
    const pts = ids.map((id, k) => {
      if (!pos.has(id)) {
        const title = byId.get(id)!.title;
        const a0 = (k / Math.max(ids.length, 1)) * Math.PI * 2 + seeded(id) * 0.9 + i;
        let best: { x: number; y: number; left: boolean } | null = null;
        // 각도·거리를 조금씩 바꿔 가며 겹치지 않는 첫 자리를 찾아요
        search: for (const rm of [1, 1.2, 0.85, 1.4, 0.7, 1.6]) {
          for (let step = 0; step < 24; step++) {
            const a = a0 + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 12);
            const r = (0.85 + seeded(id, 1) * 0.3) * rm;
            const x = Math.min(94, Math.max(4, f.x + Math.cos(a) * 19 * r));
            const y = Math.min(94, Math.max(5, f.y + Math.sin(a) * 27 * r));
            const px = (x / 100) * W;
            const py = (y / 100) * MAP_H;
            for (const left of [false, true]) {
              const rect = labelRect(px, py, title, left);
              if (rect.x < 8 || rect.x + rect.w > W - 8) continue;
              if (taken.some((t) => hit(t, rect))) continue;
              best = { x, y, left };
              taken.push(rect);
              break search;
            }
          }
        }
        if (!best) {
          const x = Math.min(94, Math.max(4, f.x + Math.cos(a0) * 19));
          const y = Math.min(94, Math.max(5, f.y + Math.sin(a0) * 27));
          best = { x, y, left: x > 70 };
        }
        pos.set(id, best);
      }
      return { id, ...pos.get(id)! };
    });
  // 점을 각도 순서로 이어서 별자리 모양 선 만들기
    const ordered = [...pts].sort((a, b) => Math.atan2(a.y - f.y, a.x - f.x) - Math.atan2(b.y - f.y, b.x - f.x));
    return { s, f, ordered };
  });
  const bg = shown.map((_, i) => `radial-gradient(circle at ${FIELDS[i].x}% ${FIELDS[i].y}%, ${FIELDS[i].c1} 0, ${FIELDS[i].c2} 12%, rgba(255,255,255,0) 30%)`).join(", ");

  return (
    <div ref={ref} className="relative overflow-hidden rounded-[32px] bg-sheet" style={{ backgroundImage: bg, height: MAP_H }} aria-label="취향 별자리 지도">
      {/* 아주 옅은 그레인 */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16] mix-blend-multiply">
        <filter id="tm-grain"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="100%" height="100%" filter="url(#tm-grain)" />
      </svg>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
        {groups.map(({ ordered }, i) =>
          ordered.length > 1 ? (
            <polyline
              key={i}
              points={[...ordered, ordered[0]].slice(0, ordered.length > 2 ? undefined : -1).map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke="#000"
              strokeOpacity="0.5"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ) : null,
        )}
      </svg>
      {groups.map(({ s, f }, i) => (
        <div key={i} className="absolute w-[250px] -translate-x-1/2 -translate-y-1/2" style={{ left: `${f.x}%`, top: `${f.y}%` }}>
          <span className="inline-flex h-[26px] items-center rounded-full bg-ink px-2.5 text-xs font-bold text-sheet">기록 {s.evidenceRecordIds.length}개</span>
          <p className="mt-2 text-[18px] font-black leading-[1.25] tracking-[-0.035em]" style={{ textShadow: HALO }}>{s.text}</p>
        </div>
      ))}
      {[...pos.entries()].map(([id, p]) => {
        const r = byId.get(id)!;
        return (
          <Link
            key={id}
            href={`/record/${id}`}
            className={`group absolute flex -translate-y-1/2 items-center gap-2 ${p.left ? "flex-row-reverse" : ""}`}
            style={p.left ? { right: `calc(${100 - p.x}% - 7px)`, top: `${p.y}%` } : { left: `calc(${p.x}% - 7px)`, top: `${p.y}%` }}
          >
            <span className="relative flex size-3.5 shrink-0 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-ink/25 transition-transform group-hover:scale-150" />
              <span className="size-2 rounded-full bg-ink" />
            </span>
            <span className="max-w-[220px] truncate whitespace-nowrap text-[12.5px] font-bold group-hover:underline" style={{ textShadow: HALO }}>
              {r.title}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/** 포인트 목록: 날씨 앱처럼 이름 … 횟수 줄 목록 */
function PointList({ title, stats, type }: { title: string; stats: PointStat[]; type: "liked" | "disliked" }) {
  return (
    <section className="rounded-[28px] bg-sheet px-7 py-6">
      <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
      {stats.length ? (
        <ul className="mt-3">
          {stats.slice(0, 8).map((s) => (
            <li key={s.point} className="border-t border-ink/10 first:border-t-0">
              <Link href={`/archive?view=point&point=${encodeURIComponent(s.point)}&type=${type}`} className="flex items-baseline justify-between gap-4 py-2.5 hover:underline">
                <span className="min-w-0">
                  <span className="text-[15px] font-extrabold">{s.point}</span>
                  {type === "disliked" && s.reasons.length > 0 && (
                    <span className="ml-2 text-xs font-semibold text-ink-soft">{s.reasons.slice(0, 2).map((x) => x.reason).join(", ")}</span>
                  )}
                </span>
                <span className="shrink-0 font-[family-name:var(--font-num)] text-lg font-black">{s.count}번</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm font-medium text-ink-soft">아직 없어요.</p>
      )}
    </section>
  );
}

/** 취향 문장 만들기 + 별자리 지도 */
function Sentences({ taste, all, fkey }: { taste: Taste; all: RewindRecord[]; fkey: string }) {
  const cache = useLiveQuery(async () => (await db.tasteSentences.get(fkey)) ?? null, [fkey]);
  const [state, setState] = useState<"idle" | "working" | "error">("idle");
  const tried = useRef(new Set<string>());
  const basis = tasteBasis(taste);
  const enough = taste.records.length >= SENTENCE_MIN_RECORDS;

  const generate = useCallback(
    async (force = false) => {
      const key = `${fkey}:${basis}:${force ? Date.now() : ""}`;
      if (tried.current.has(key)) return;
      tried.current.add(key);
      setState("working");
      let res: { unavailable?: boolean; sentences?: TasteSentenceCache["sentences"]; error?: string } | null = null;
      try {
        const r = await fetch("/api/taste/sentences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            liked: taste.liked.slice(0, 8).map((s) => ({ point: s.point, score: s.score, recordIds: s.records.map((x) => x.id) })),
            disliked: taste.disliked.slice(0, 8).map((s) => ({ point: s.point, score: s.score, reasons: s.reasons.map((x) => x.reason), recordIds: s.records.map((x) => x.id) })),
            emotions: taste.emotions.map((e) => ({ emotion: e.emotion, score: e.score, recordIds: e.recordIds })),
            records: taste.records.slice(0, 60).map((x) => ({
              id: x.id, title: x.title, contentType: x.contentType,
              liked: x.points.filter((p) => p.type === "liked").map((p) => p.point),
              disliked: x.points.filter((p) => p.type === "disliked").map((p) => p.point),
              emotions: x.emotions, oneLiner: x.oneLiner,
            })),
          }),
        });
        res = r.ok ? await r.json() : null;
      } catch {
        res = null;
      }
      const ai = !!res?.sentences?.length;
      if (!ai && !res?.unavailable) {
        setState("error");
        return;
      }
      await db.tasteSentences.put({
        id: fkey,
        basis,
        generatedBy: ai ? "ai" : "basic",
        sentences: ai ? res!.sentences! : basicSentences(taste),
        generatedAt: new Date().toISOString(),
        recordCount: taste.records.length,
      });
      setState("idle");
    },
    [fkey, basis, taste],
  );

  useEffect(() => {
    if (enough && cache !== undefined && state === "idle" && (!cache || cache.basis !== basis)) generate();
  }, [enough, cache, basis, state, generate]);

  if (!enough) {
    return (
      <div className="flex h-[280px] items-center justify-center rounded-[36px] bg-sheet text-center text-[15px] font-medium text-ink-soft">
        기록이 {SENTENCE_MIN_RECORDS}개 이상 쌓이면 숨은 경향이 별자리처럼 이어져요. (지금 {taste.records.length}개)
      </div>
    );
  }
  const byId = new Map(all.map((r) => [r.id, r]));
  return (
    <div>
      {cache?.sentences.length ? (
        <Constellation sentences={cache.sentences} byId={byId} />
      ) : (
        <div className="flex h-[280px] items-center justify-center rounded-[36px] bg-sheet text-[15px] font-medium text-ink-soft">
          {state === "working" ? "기록 속 경향을 찾고 있어요…" : "아직 찾은 경향이 없어요."}
        </div>
      )}
      <div className="mt-4 flex items-center gap-3">
        <Button variant="ghost" size="sm" disabled={state === "working"} onClick={() => generate(true)} icon={<RefreshCw size={14} className={state === "working" ? "animate-spin" : ""} aria-hidden />}>
          경향 다시 찾기
        </Button>
        {cache?.generatedBy === "basic" && <span className="text-xs font-medium text-ink-soft">AI 없이 기록 수를 세어 만든 문장이에요</span>}
        {state === "error" && <span className="text-xs font-semibold text-terracotta">경향을 찾지 못했어요. 잠시 후 다시 시도해 주세요.</span>}
      </div>
    </div>
  );
}

export default function TasteMapPage() {
  const all = useLiveQuery(() => db.records.toArray(), []);
  const chips = useChips();
  const [view, setView] = useState<"map" | "recommend">("map");
  const [period, setPeriod] = useState<Period>("all");
  const [contentType, setContentType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const filter: TasteFilter = { period, contentType, from, to };
  const taste = useMemo(() => (all ? computeTaste(all, { period, contentType, from, to }) : null), [all, period, contentType, from, to]);
  // 홈의 추천 칸에서 넘어오면 추천 탭으로 (?tab=recommend)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "recommend") setView("recommend");
  }, []);
  const choosePeriod = (p: Period) => {
    if (p === "custom" && !from && !to) {
      const today = todayKst();
      setFrom(`${today.slice(0, 7)}-01`);
      setTo(today);
    }
    setPeriod(p);
  };
  const types = useMemo(() => {
    const used = new Set((all ?? []).filter((r) => r.status === "done").map((r) => r.contentType ?? "기타"));
    return [...chips.contentTypes.filter((t) => used.has(t)), ...[...used].filter((t) => !chips.contentTypes.includes(t))];
  }, [all, chips.contentTypes]);

  if (!all || !taste) return <p className="text-ink-soft">불러오는 중이에요…</p>;
  const empty = taste.records.length < MAP_MIN_RECORDS;

  const viewTabs = (
    <div className="mb-6 flex flex-wrap items-center gap-2">
    <div className="mr-auto inline-flex rounded-full bg-sheet p-1" role="tablist" aria-label="취향 지도 보기">
      {([["map", "취향 지도"], ["recommend", "추천"]] as const).map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={view === v}
          onClick={() => setView(v)}
          className={`h-10 rounded-full px-5 text-sm font-extrabold ${view === v ? "bg-ink text-sheet" : "text-ink-soft hover:text-ink"}`}
        >
          {l}
        </button>
      ))}
    </div>
      {view === "map" && !empty && (
        <TasteShareButton taste={taste} fkey={filterKey(filter)} periodKey={periodKeyOf(filter)} contentType={contentType} label={periodLabel(filter)} />
      )}
      <Link href="/wrapped" className={buttonClass("primary", "sm")}>
        <CalendarHeart size={14} aria-hidden /> 올해의 Re:wind
      </Link>
    </div>
  );

  if (view === "recommend") {
    return (
      <>
        <PageHeader title="취향 지도" description="내 기록에서 좋았던 점을 바탕으로, 웹에서 실제로 확인한 작품만 추천해요." />
        {viewTabs}
        <RecommendView all={all} types={types} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="취향 지도"
        description={empty ? "기록이 쌓이면 숨은 경향이 보여요." : `기록 ${taste.records.length}개를 겹쳐 본 경향이에요. 점을 누르면 그 기록으로 가요.`}
        action={
          <select value={contentType} onChange={(e) => setContentType(e.target.value)} className={`${inputClass} !h-10 !w-44 !rounded-full !py-0 font-semibold`} aria-label="콘텐츠 종류">
            <option value="">모든 콘텐츠</option>
            {types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        }
      />

      {viewTabs}
      <IndexTabs tabs={PERIODS} value={period} onChange={(v) => choosePeriod(v as Period)}>
        {period === "custom" && (
          <div className="-mt-4 mb-6 flex flex-wrap items-center gap-2 text-sm font-semibold">
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputClass} !h-10 !w-44 !rounded-full`} aria-label="시작일" />
            <span>~</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputClass} !h-10 !w-44 !rounded-full`} aria-label="종료일" />
            <span className="text-ink-soft">감상일 기준</span>
          </div>
        )}
        {/* 의외의 취향 쪽지: 기간·종류 필터와 상관없이 전체 기록으로 찾아요 */}
        <div className="mb-6">
          <SurpriseNotes all={all} />
        </div>
        <DeepRecordNotice all={all} />
        {empty ? (
          <div className="flex h-[280px] items-center justify-center rounded-[36px] bg-sheet text-center text-[15px] font-medium text-ink-soft">
            기록이 {MAP_MIN_RECORDS}개 이상이면 지도가 그려져요.
            {all.some((r) => r.status === "done") ? ` (이 조건의 기록 ${taste.records.length}개)` : ""}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <Sentences taste={taste} all={all} fkey={filterKey(filter)} />
            <PeriodKeywordNote records={taste.records} periodKey={periodKeyOf(filter)} contentType={contentType} label={periodLabel(filter)} />

            <div className="grid grid-cols-2 gap-4">
              <PointList title="나를 끌어당기는 것" stats={taste.liked} type="liked" />
              <PointList title="나를 멀어지게 하는 것" stats={taste.disliked} type="disliked" />
            </div>

            <section aria-label="자주 고른 감정" className="rounded-[28px] bg-sheet px-7 py-6">
              <h2 className="text-lg font-extrabold tracking-tight">자주 고른 감정</h2>
              {taste.emotions.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {taste.emotions.map((e, i) => (
                    <span key={e.emotion} className={`inline-flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3.5 text-sm font-bold ${i === 0 ? "bg-ink text-sheet" : ""}`}>
                      {e.emotion} <span className="font-[family-name:var(--font-num)] text-xs">{Number.isInteger(e.score) ? e.score : e.score.toFixed(1)}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm font-medium text-ink-soft">아직 고른 감정이 없어요.</p>
              )}
            </section>
            <p className="text-xs font-medium text-ink-soft">확인한 포인트는 1, 자유 기록에서 확인하지 않은 제안은 0.5로 세요. &quot;분석하지 않기&quot;를 켠 기록과 작성 중인 기록은 빠져요.</p>
          </div>
        )}
      </IndexTabs>
    </>
  );
}
