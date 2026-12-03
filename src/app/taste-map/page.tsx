"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown, RefreshCw } from "lucide-react";
import { Button, IndexTabs, MaskingTape, PageHeader, PostIt } from "@/components/ui";
import { RecordCover } from "@/components/archive/RecordCover";
import { inputClass } from "@/components/record/Field";
import { hashText } from "@/lib/card";
import { CONTENT_TYPES, noteColorOfPoint } from "@/lib/constants";
import { db } from "@/lib/db";
import {
  MAP_MIN_RECORDS,
  PERIODS,
  SENTENCE_MIN_RECORDS,
  basicSentences,
  computeTaste,
  filterKey,
  tasteBasis,
  type Period,
  type PointStat,
  type Taste,
  type TasteFilter,
} from "@/lib/taste";
import type { RewindRecord, TasteSentenceCache } from "@/lib/types";

/** 이름으로 정해지는 기울기 (-4° ~ 4°) */
function tilt(name: string) {
  return (parseInt(hashText(name), 36) % 9) - 4;
}

// 언급 횟수에 따라 3단계 크기
const TIER_SIZE = { 1: "sm", 2: "sm", 3: "md" } as const;
const TIER_CLASS = { 1: "", 2: "!w-[150px] !min-h-[150px]", 3: "" } as const;

function PointNote({ stat, type }: { stat: PointStat; type: "liked" | "disliked" }) {
  const r = tilt(stat.point + type);
  return (
    <Link
      href={`/archive?view=point&point=${encodeURIComponent(stat.point)}&type=${type}`}
      className="block transition-transform hover:-translate-y-1 hover:scale-[1.02]"
      title={`${stat.point} 기록 보기`}
    >
      <PostIt color={noteColorOfPoint(stat.point)} rotate={r} size={TIER_SIZE[stat.tier]} taped={stat.tier === 3} className={TIER_CLASS[stat.tier]}>
        <p className={`font-bold ${stat.tier === 3 ? "text-xl" : stat.tier === 2 ? "text-lg" : ""}`}>{stat.point}</p>
        <p className="mt-0.5 text-xs text-ink/70">{stat.count}번</p>
        {type === "disliked" && stat.reasons.length > 0 && (
          <p className="mt-1.5 text-xs leading-snug text-terracotta">{stat.reasons.slice(0, 2).map((x) => `${x.reason} ${x.count}`).join(" · ")}</p>
        )}
        <div className="mt-2.5 flex gap-1.5">
          {stat.records.slice(0, stat.tier === 1 ? 2 : 3).map((rec) => (
            <div key={rec.id} className="w-7">
              <RecordCover record={rec} compact showDraft={false} />
            </div>
          ))}
        </div>
      </PostIt>
    </Link>
  );
}

function Page({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="min-h-[420px] px-7 py-6">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-0.5 text-sm text-ink-soft">{sub}</p>
      <div className="mt-6 flex flex-wrap items-start gap-x-3 gap-y-6">{children}</div>
    </div>
  );
}

/** 취향 문장 쪽지 + 근거 보기 */
function Sentences({ taste, all, fkey }: { taste: Taste; all: RewindRecord[]; fkey: string }) {
  const cache = useLiveQuery(async () => (await db.tasteSentences.get(fkey)) ?? null, [fkey]);
  const [state, setState] = useState<"idle" | "working" | "error">("idle");
  const [open, setOpen] = useState<number | null>(null);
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
      <p className="text-sm text-ink-soft">
        기록이 {SENTENCE_MIN_RECORDS}개 이상 쌓이면 취향 문장이 생겨요. (지금 {taste.records.length}개)
      </p>
    );
  }
  const byId = new Map(all.map((r) => [r.id, r]));
  return (
    <div>
      <div className="flex flex-wrap items-start gap-4">
        {cache?.sentences.map((s, i) => (
          <div
            key={i}
            className="relative w-[330px] rounded-[2px] border border-line bg-sheet px-5 pb-4 pt-5 shadow-note"
            style={{ rotate: `${tilt(s.text) / 2}deg`, backgroundImage: "repeating-linear-gradient(transparent 0 27px, #e6e1d8 27px 28px)", backgroundPosition: "0 14px" }}
          >
            <MaskingTape color={i === 1 ? "pink" : i === 2 ? "blue" : "yellow"} width={60} rotate={-3} className="absolute -top-2.5 left-5" />
            <p className="leading-7">{s.text}</p>
            <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="mt-2 inline-flex items-center gap-1 text-xs text-ink-soft hover:text-ink">
              근거 보기 ({s.evidenceRecordIds.length}) <ChevronDown size={13} className={open === i ? "rotate-180" : ""} aria-hidden />
            </button>
            {open === i && (
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {s.evidenceRecordIds.map((id) => {
                  const r = byId.get(id);
                  return r ? (
                    <li key={id}>
                      <Link href={`/record/${id}`} className="text-navy underline-offset-4 hover:underline">
                        {r.title}
                      </Link>{" "}
                      <span className="text-xs text-ink-soft">{r.contentType ?? "기타"}</span>
                    </li>
                  ) : null;
                })}
              </ul>
            )}
          </div>
        ))}
        {!cache && state === "working" && <p className="text-sm text-ink-soft">취향 문장을 쓰고 있어요…</p>}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button variant="ghost" size="sm" disabled={state === "working"} onClick={() => generate(true)} icon={<RefreshCw size={14} className={state === "working" ? "animate-spin" : ""} aria-hidden />}>
          취향 문장 새로 고치기
        </Button>
        {cache?.generatedBy === "basic" && <span className="text-xs text-ink-soft">AI 없이 기록 수를 세어 만든 문장이에요</span>}
        {state === "error" && <span className="text-xs text-terracotta">취향 문장을 만들지 못했어요. 잠시 후 다시 시도해 주세요.</span>}
      </div>
    </div>
  );
}

export default function TasteMapPage() {
  const all = useLiveQuery(() => db.records.toArray(), []);
  const [period, setPeriod] = useState<Period>("all");
  const [contentType, setContentType] = useState("");
  const filter: TasteFilter = { period, contentType };
  const taste = useMemo(() => (all ? computeTaste(all, { period, contentType }) : null), [all, period, contentType]);
  const types = useMemo(() => {
    const used = new Set((all ?? []).filter((r) => r.status === "done").map((r) => r.contentType ?? "기타"));
    return [...CONTENT_TYPES.filter((t) => used.has(t)), ...[...used].filter((t) => !(CONTENT_TYPES as readonly string[]).includes(t))];
  }, [all]);

  if (!all || !taste) return <p className="text-ink-soft">불러오는 중이에요…</p>;
  const empty = taste.records.length < MAP_MIN_RECORDS;

  return (
    <>
      <PageHeader
        title="취향 지도"
        description="기록에 남긴 포인트와 감정을 모아 수첩에 붙여 두었어요. 포스트잇을 누르면 그 포인트의 기록을 볼 수 있어요."
        action={
          <select value={contentType} onChange={(e) => setContentType(e.target.value)} className={`${inputClass} !h-9 !w-44 !py-0`} aria-label="콘텐츠 종류">
            <option value="">모든 콘텐츠</option>
            {types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        }
      />

      <IndexTabs tabs={PERIODS} value={period} onChange={(v) => setPeriod(v as Period)}>
        {empty ? (
          <div className="py-4">
            <p className="mb-6 text-center text-ink-soft">
              기록이 쌓이면 이 수첩이 채워져요. {all.some((r) => r.status === "done") && taste.records.length < MAP_MIN_RECORDS ? `(이 조건의 기록 ${taste.records.length}개 · ${MAP_MIN_RECORDS}개부터 보여요)` : ""}
            </p>
            <div className="grid grid-cols-2 divide-x divide-dashed divide-line rounded-[4px] border border-line bg-paper/60">
              {["나를 끌어당기는 것", "나를 멀어지게 하는 것"].map((t, side) => (
                <Page key={t} title={t} sub="포스트잇 자리">
                  {[0, 1, 2].map((i) => (
                    <PostIt key={i} placeholder size={i === 0 ? "md" : "sm"} rotate={(i - 1) * 2 + side}>
                      <span className="text-xs">?</span>
                    </PostIt>
                  ))}
                </Page>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {/* 위: 취향 문장 */}
            <section aria-label="취향 문장">
              <Sentences taste={taste} all={all} fkey={filterKey(filter)} />
            </section>

            {/* 수첩 양면 */}
            <div className="relative grid grid-cols-2 rounded-[4px] border border-line bg-paper/60" aria-label="취향 수첩">
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line shadow-[0_0_10px_2px_rgba(47,45,42,0.06)]" />
              <Page title="나를 끌어당기는 것" sub={`좋았던 포인트 · 기록 ${taste.records.length}개에서`}>
                {taste.liked.length ? taste.liked.map((s) => <PointNote key={s.point} stat={s} type="liked" />) : <p className="text-sm text-ink-soft">아직 좋았던 포인트가 없어요.</p>}
              </Page>
              <Page title="나를 멀어지게 하는 것" sub="아쉬웠던 포인트와 자주 나온 이유">
                {taste.disliked.length ? taste.disliked.map((s) => <PointNote key={s.point} stat={s} type="disliked" />) : <p className="text-sm text-ink-soft">아직 아쉬웠던 포인트가 없어요.</p>}
              </Page>
            </div>

            {/* 아래: 감정 스티커 */}
            <section aria-label="감정 스티커">
              <h2 className="mb-3 text-sm font-semibold">자주 고른 감정</h2>
              {taste.emotions.length ? (
                <div className="flex flex-wrap gap-3">
                  {taste.emotions.map((e, i) => (
                    <span
                      key={e.emotion}
                      className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-sheet px-3.5 py-1.5 shadow-note"
                      style={{ rotate: `${tilt(e.emotion) / 2}deg`, fontSize: `${Math.max(13, 17 - i)}px` }}
                    >
                      {e.emotion} <span className="text-xs text-ink-soft">{Number.isInteger(e.score) ? e.score : e.score.toFixed(1)}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-ink-soft">아직 고른 감정이 없어요.</p>
              )}
            </section>
            <p className="text-xs text-ink-soft">확인한 포인트는 1, 자유 기록에서 확인하지 않은 제안은 0.5로 세요. &quot;분석하지 않기&quot;를 켠 기록과 작성 중인 기록은 빠져요.</p>
          </div>
        )}
      </IndexTabs>
    </>
  );
}
