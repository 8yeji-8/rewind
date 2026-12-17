"use client";
// 3차 D: 올해의 Re:wind. 카드를 한 장씩 넘겨 보고, 카드마다 이미지로 저장해요.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, ChevronRight, Download, Images, RefreshCw, Sparkles } from "lucide-react";
import { Button, PageHeader, buttonClass } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { buildWrappedCards } from "@/components/wrapped/WrappedPosters";
import { db } from "@/lib/db";
import { aiNeedText, fetchAiStatus } from "@/lib/interviewClient";
import { POSTER_SIZES, savePoster, type PosterSize } from "@/lib/saveImage";
import { todayKst } from "@/lib/taste";
import { WRAPPED_MIN_RECORDS, computeWrapped, drawYearKeyword, wrappedRecords, wrappedYears } from "@/lib/wrapped";

const VIEW_W = 480;

export default function WrappedPage() {
  const all = useLiveQuery(() => db.records.toArray(), []);
  const cardsDb = useLiveQuery(() => db.cards.toArray(), []);
  const ideas = useLiveQuery(() => db.ideas.toArray(), []);
  const surprises = useLiveQuery(() => db.surpriseInsights.toArray(), []);
  const [year, setYear] = useState<string | null>(null);
  const saved = useLiveQuery(async () => (year ? ((await db.yearlyWrapped.get(year)) ?? null) : null), [year]);
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState<PosterSize>("4:5");
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [kwState, setKwState] = useState<"idle" | "working">("idle");
  const [kwMsg, setKwMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const autoTried = useRef(new Set<string>());

  const years = useMemo(() => (all ? wrappedYears(all) : []), [all]);
  useEffect(() => {
    if (!all || year) return;
    const q = new URLSearchParams(window.location.search).get("year");
    const thisYear = todayKst().slice(0, 4);
    setYear(q && /^\d{4}$/.test(q) ? q : years.includes(thisYear) || !years.length ? thisYear : years[0]);
  }, [all, year, years]);
  useEffect(() => {
    fetchAiStatus().then(setAiReady);
  }, []);
  useEffect(() => setIndex(0), [year]);

  const data = useMemo(
    () => (all && cardsDb && ideas && surprises && year ? computeWrapped(year, all, cardsDb, ideas, surprises) : null),
    [all, cardsDb, ideas, surprises, year],
  );
  const enough = (data?.records.length ?? 0) >= WRAPPED_MIN_RECORDS;
  const byId = useMemo(() => new Map((all ?? []).map((r) => [r.id, r])), [all]);
  const cards = useMemo(() => (data && saved !== undefined ? buildWrappedCards(data, saved ?? undefined, byId) : []), [data, saved, byId]);

  const makeKeyword = useCallback(async () => {
    if (!year || !all) return;
    setKwState("working");
    setKwMsg(null);
    const res = await drawYearKeyword(year, wrappedRecords(all, year));
    setKwState("idle");
    if (!res.ok) setKwMsg(res.keyProblem ? "API 키가 올바르지 않아요. 키를 다시 확인해 주세요." : res.message === "AI 연결이 필요해요." ? aiNeedText() : res.message);
  }, [year, all]);

  // 올해의 키워드: 처음 열 때 한 번만 만들어 저장해요
  useEffect(() => {
    if (!year || !enough || saved !== null || !aiReady || autoTried.current.has(year)) return;
    autoTried.current.add(year);
    makeKeyword();
  }, [year, enough, saved, aiReady, makeKeyword]);

  // 키보드 좌우 화살표로 넘기기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, select, textarea")) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, cards.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards.length]);

  if (!all || !data || !year) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const save = async (i: number) => {
    const el = refs.current[i];
    if (el) await savePoster(el, size, `rewind-${year}-${String(i + 1).padStart(2, "0")}-${cards[i].label}`);
  };
  const cur = Math.min(index, Math.max(cards.length - 1, 0));

  return (
    <>
      <PageHeader
        title={data.title}
        description={enough ? `${year}년에 남긴 기록 ${data.records.length}개를 카드로 돌아봐요. 숫자는 모두 이 브라우저 안에서 세었어요.` : "한 해의 기록을 카드로 돌아봐요."}
        action={
          years.length > 0 ? (
            <select value={year} onChange={(e) => setYear(e.target.value)} className={`${inputClass} !h-10 !w-36 !rounded-full !py-0 font-semibold`} aria-label="연도">
              {[...new Set([year, ...years])].sort().reverse().map((y) => (
                <option key={y} value={y}>{y}년</option>
              ))}
            </select>
          ) : undefined
        }
      />

      {!enough ? (
        <div className="flex h-[280px] flex-col items-center justify-center gap-4 rounded-[36px] bg-sheet text-center">
          <p className="text-[17px] font-bold">기록이 {WRAPPED_MIN_RECORDS}개 이상 쌓이면 올해의 Re:wind를 만들 수 있어요.</p>
          <p className="text-sm font-medium text-ink-soft">지금 {year}년 기록 {data.records.length}개 · &quot;분석하지 않기&quot;와 &quot;보고 싶음&quot; 기록은 세지 않아요.</p>
          <Link href="/record/quick" className={buttonClass("primary", "sm")}>1분 기록 남기기</Link>
        </div>
      ) : (
        <div className="flex items-start gap-10">
          <div className="flex flex-col items-center gap-4">
            <div className="relative" style={{ width: VIEW_W }}>
              {cards.map((c, i) => (
                <div
                  key={c.key}
                  className={i === cur ? "relative" : "pointer-events-none absolute left-0 top-0 opacity-0"}
                  aria-hidden={i !== cur}
                  aria-label={i === cur ? `${i + 1}번째 카드: ${c.label}` : undefined}
                >
                  {c.render({ ref: (el: HTMLDivElement | null) => { refs.current[i] = el; }, size, width: VIEW_W })}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <Button variant="secondary" size="sm" aria-label="이전 카드" disabled={cur === 0} onClick={() => setIndex(cur - 1)} icon={<ChevronLeft size={16} aria-hidden />} />
              <span className="min-w-20 text-center font-[family-name:var(--font-num)] text-lg font-black">
                {cur + 1} / {cards.length}
              </span>
              <Button variant="secondary" size="sm" aria-label="다음 카드" disabled={cur >= cards.length - 1} onClick={() => setIndex(cur + 1)} icon={<ChevronRight size={16} aria-hidden />} />
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <section className="rounded-[28px] bg-sheet px-7 py-6">
              <p className="text-[17px] font-extrabold">카드 {cards.length}장</p>
              <ol className="mt-3 flex flex-col gap-1">
                {cards.map((c, i) => (
                  <li key={c.key}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-1.5 text-left text-sm font-bold ${i === cur ? "bg-ink text-sheet" : "hover:bg-paper"}`}
                    >
                      <span className="w-5 font-[family-name:var(--font-num)]">{i + 1}</span>
                      {c.label}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs font-medium text-ink-soft">내용이 없는 카드는 건너뛰어요. 키보드 ← → 로도 넘길 수 있어요.</p>
            </section>

            <section className="rounded-[28px] bg-mustard/70 px-7 py-6" aria-label="올해의 키워드">
              <p className="flex items-center gap-1.5 text-[17px] font-extrabold">
                <Sparkles size={16} aria-hidden /> 올해의 키워드 <span className="text-xs font-bold text-ink/60">AI 제안</span>
              </p>
              <p className="mt-1 text-sm font-medium">
                {saved?.keyword
                  ? `‘${saved.keyword.word}’ · ${new Date(saved.generatedAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}에 만들었어요.`
                  : kwState === "working"
                    ? "올해 기록에서 키워드를 찾고 있어요…"
                    : "처음 열 때 한 번 만들어 저장해요."}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                disabled={kwState === "working" || !aiReady}
                title={!aiReady ? aiNeedText() : undefined}
                onClick={makeKeyword}
                icon={<RefreshCw size={14} aria-hidden className={kwState === "working" ? "animate-spin" : ""} />}
              >
                {saved?.keyword ? "다시 만들기" : "만들기"}
              </Button>
              {aiReady === false && !saved?.keyword && <p className="mt-2 text-xs font-semibold">{aiNeedText()} 키워드 카드 없이도 결산은 볼 수 있어요.</p>}
              {kwMsg && <p className="mt-2 text-xs font-semibold text-terracotta">{kwMsg}</p>}
            </section>

            <section className="rounded-[28px] bg-sheet px-7 py-6">
              <p className="text-[17px] font-extrabold">이미지로 저장</p>
              <select value={size} onChange={(e) => setSize(e.target.value as PosterSize)} className={`${inputClass} mt-3 !h-10 !rounded-full !py-0 text-sm font-semibold`} aria-label="이미지 크기">
                {POSTER_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  disabled={!!saving}
                  icon={<Download size={15} aria-hidden />}
                  onClick={async () => {
                    setSaving("one");
                    try {
                      await save(cur);
                    } finally {
                      setSaving(null);
                    }
                  }}
                >
                  {saving === "one" ? "만드는 중…" : "이 카드 저장"}
                </Button>
                <Button
                  className="flex-1"
                  disabled={!!saving}
                  icon={<Images size={15} aria-hidden />}
                  onClick={async () => {
                    try {
                      for (let i = 0; i < cards.length; i++) {
                        setSaving(`${i + 1}/${cards.length}`);
                        await save(i);
                      }
                    } finally {
                      setSaving(null);
                    }
                  }}
                >
                  {saving && saving !== "one" ? `저장 중 ${saving}` : "모두 저장"}
                </Button>
              </div>
              <p className="mt-2 text-xs font-medium text-ink-soft">모두 저장하면 카드마다 이미지 파일이 하나씩 내려받아져요. 브라우저가 여러 파일 받기를 물으면 허용해 주세요.</p>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
