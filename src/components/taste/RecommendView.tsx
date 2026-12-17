"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Bookmark, Check, ExternalLink, EyeOff, Globe, RefreshCw, Sparkles } from "lucide-react";
import { inputClass } from "@/components/record/Field";
import { db } from "@/lib/db";
import { aiNeedText, fetchAiStatus } from "@/lib/interviewClient";
import { isAnalyzable } from "@/lib/links";
import { RECOMMEND_MIN_RECORDS, getRecommendations, latestBatch, notInterested, seenRecommendation, wantRecommendation } from "@/lib/recommend";
import type { Recommendation, RewindRecord } from "@/lib/types";

const TYPE_INFO = {
  match: { label: "취향 저격", desc: "좋았던 포인트·감정과 잘 맞는 작품", bg: "bg-lime" },
  expand: { label: "취향 확장", desc: "좋아하는 포인트는 같지만, 자주 기록하지 않은 종류로", bg: "bg-sky" },
} as const;

function RecCard({ rec, byId }: { rec: Recommendation; byId: Map<string, RewindRecord> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const evidence = rec.evidenceRecordIds.map((id) => byId.get(id)).filter(Boolean) as RewindRecord[];
  return (
    <li className="flex flex-col gap-3 rounded-[24px] bg-sheet px-5 py-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex h-6 items-center rounded-full border-[1.5px] border-ink px-2.5 text-[11px] font-bold">{rec.contentType}</span>
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-lilac px-2.5 text-[11px] font-bold">
          <Sparkles size={11} aria-hidden /> AI 제안
        </span>
        {rec.feedback === "want" && <span className="text-[11px] font-bold text-ink-soft">보고 싶은 작품에 담았어요</span>}
        {rec.feedback === "seen" && <span className="text-[11px] font-bold text-ink-soft">이미 봤다고 하셨어요</span>}
      </div>
      <div>
        <p className="text-xl font-extrabold leading-snug tracking-[-0.03em]">{rec.title}</p>
        {(rec.creator || rec.year) && <p className="mt-0.5 text-sm font-semibold text-ink-soft">{[rec.creator, rec.year].filter(Boolean).join(" · ")}</p>}
      </div>
      <p className="text-[15px] leading-relaxed">{rec.shortIntro}</p>
      <p className="rounded-[16px] bg-paper px-4 py-3 text-[15px] font-semibold leading-relaxed">{rec.reason}</p>
      {rec.caution && <p className="text-sm font-medium text-ink-soft">{rec.caution}</p>}
      {evidence.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          <span className="text-ink-soft">근거 기록</span>
          {evidence.map((r) => (
            <Link key={r.id} href={`/record/${r.id}`} className="inline-flex h-7 items-center rounded-full border-[1.5px] border-ink/20 px-2.5 hover:border-ink">
              {r.title}
            </Link>
          ))}
        </div>
      )}
      <div className="rounded-[14px] border-[1.5px] border-dashed border-ink/20 px-3 py-2">
        <p className="flex items-center gap-1 text-[11px] font-bold text-ink-soft">
          <Globe size={12} aria-hidden /> 웹에서 찾은 정보
        </p>
        <ul className="mt-1 flex flex-col gap-0.5">
          {rec.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-xs font-semibold underline underline-offset-2 hover:text-ink-soft">
                {s.title} <ExternalLink size={11} aria-hidden className="shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      </div>
      {rec.feedback === "want" && rec.recordId ? (
        <Link href={`/record/${rec.recordId}`} className="text-sm font-bold underline underline-offset-4">보고 싶음 기록 보기</Link>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await wantRecommendation(rec);
              setBusy(false);
            }}
            className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-4 text-sm font-bold text-sheet disabled:opacity-50"
          >
            <Bookmark size={14} aria-hidden /> 보고 싶어요
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => router.push(await seenRecommendation(rec))}
            className="inline-flex h-9 items-center gap-1 rounded-full border-[1.5px] border-ink/30 px-4 text-sm font-bold hover:border-ink"
          >
            <Check size={14} aria-hidden /> 이미 봤어요
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => notInterested(rec)}
            className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-ink/5 hover:text-ink"
          >
            <EyeOff size={14} aria-hidden /> 관심 없어요
          </button>
        </div>
      )}
    </li>
  );
}

/** 취향 지도 "추천" 탭 (3차 B) */
export function RecommendView({ all, types }: { all: RewindRecord[]; types: string[] }) {
  const items = useLiveQuery(() => latestBatch(), []);
  const [aiReady, setAiReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [filterType, setFilterType] = useState("");
  useEffect(() => {
    fetchAiStatus().then(setAiReady);
  }, []);
  const analyzed = all.filter(isAnalyzable).length;
  const enough = analyzed >= RECOMMEND_MIN_RECORDS;
  const byId = new Map(all.map((r) => [r.id, r]));
  const allTypes = [...new Set([...types, "책", "영화", "드라마", "음악", "앨범", "전시", "공연", "게임", "웹툰"])];

  const run = async () => {
    setBusy(true);
    setMsg(null);
    const res = await getRecommendations(all, allTypes, filterType);
    setBusy(false);
    if (!res.ok) setMsg(res.needAi ? aiNeedText() : res.message);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-center gap-3 rounded-[28px] bg-ink px-7 py-6 text-sheet">
        <div className="mr-auto min-w-0">
          <p className="text-xl font-extrabold tracking-[-0.03em]">내 기록으로 받는 추천</p>
          <p className="mt-1 text-sm font-medium text-sheet/70">
            버튼을 눌렀을 때만 내 기록 요약을 AI로 보내고, 웹 검색으로 실제로 있는 작품만 골라요. 이미 기록한 작품과 관심 없다고 한 작품은 빼요.
          </p>
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className={`${inputClass} !h-10 !w-40 !rounded-full !py-0 font-semibold text-ink`} aria-label="추천 받을 콘텐츠 종류">
          <option value="">모든 종류</option>
          {allTypes.map((t) => (
            <option key={t} value={t}>{t}만</option>
          ))}
        </select>
        <button
          type="button"
          onClick={run}
          disabled={busy || !aiReady || !enough}
          title={!aiReady ? aiNeedText() : !enough ? `분석된 기록이 ${RECOMMEND_MIN_RECORDS}개 이상이면 추천을 받을 수 있어요.` : undefined}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-lime px-5 text-sm font-extrabold text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw size={15} aria-hidden className={busy ? "animate-spin" : ""} />
          {busy ? "웹에서 찾는 중…" : items?.length ? "다시 받기" : "추천 받기"}
        </button>
      </section>
      {!enough && <p className="text-sm font-semibold text-ink-soft">분석된 기록이 {RECOMMEND_MIN_RECORDS}개 이상이면 추천을 받을 수 있어요. (지금 {analyzed}개)</p>}
      {enough && !aiReady && <p className="text-sm font-semibold text-ink-soft">{aiNeedText()}</p>}
      {busy && <p className="text-sm font-semibold" role="status">웹에서 작품을 하나씩 확인하고 있어요. 1~2분 걸릴 수 있어요.</p>}
      {msg && <p className="text-sm font-semibold text-terracotta">{msg}</p>}

      {items?.length ? (
        (["match", "expand"] as const).map((t) => {
          const list = items.filter((i) => i.type === t);
          if (!list.length) return null;
          return (
            <section key={t} className={`rounded-[32px] ${TYPE_INFO[t].bg} px-6 py-6`} aria-label={TYPE_INFO[t].label}>
              <h2 className="text-lg font-extrabold tracking-tight">{TYPE_INFO[t].label}</h2>
              <p className="mt-0.5 text-xs font-semibold text-ink/70">{TYPE_INFO[t].desc}</p>
              <ul className="mt-4 grid grid-cols-3 gap-3">
                {list.map((r) => (
                  <RecCard key={r.id} rec={r} byId={byId} />
                ))}
              </ul>
            </section>
          );
        })
      ) : items && !busy ? (
        <p className="rounded-[28px] bg-sheet px-7 py-10 text-center text-[15px] font-medium text-ink-soft">아직 받은 추천이 없어요. 위의 추천 받기를 눌러 보세요.</p>
      ) : null}
      {items?.length ? (
        <p className="text-xs font-medium text-ink-soft">
          {new Date(items[0].createdAt).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}에 받은 추천이에요{items[0].filterType ? ` (${items[0].filterType}만)` : ""}. 소개와 이유는 AI가 쓴 문장이라 작품 정보는 출처에서 한 번 더 확인해 주세요.
        </p>
      ) : null}
    </div>
  );
}
