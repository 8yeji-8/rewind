"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ExternalLink, FileSearch, Globe, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { DrawerButton } from "@/components/ideas/DrawerButton";
import { db } from "@/lib/db";
import { aiNeedText } from "@/lib/interviewClient";
import { canCompareWithWorld, fetchWorldView, isFresh, saveWorldView, workLabel, type FetchResult, type PendingView } from "@/lib/worldview";
import type { AnalysisCard, InterviewTurn, RewindRecord, WorldViewEvidence } from "@/lib/types";

const FAIL_TEXT: Record<Exclude<FetchResult, { ok: true }>["reason"], string> = {
  insufficient: "찾을 수 있는 정보가 부족해요. 작은 전시나 개인 게시물처럼 웹에 이야기가 적은 작품일 수 있어요.",
  search_unavailable: "웹 검색을 사용할 수 없어요. Anthropic Console에서 웹 검색이 켜져 있는지 확인해 주세요.",
  get unavailable() {
    return aiNeedText();
  },
  limit: "오늘은 이 기록의 세상의 평가를 충분히 가져왔어요. 내일 다시 시도해 주세요.",
  error: "세상의 평가를 가져오지 못했어요.",
};

function Pill({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11px] font-bold ${className}`}>{children}</span>;
}

function KeywordRow({ label, words }: { label: string; words: string[] }) {
  if (!words.length) return null;
  return (
    <div>
      <p className="text-xs font-bold opacity-70">{label}</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {words.map((w) => (
          <li key={w} className="rounded-full border-[1.5px] border-ink bg-sheet/70 px-3 py-1 text-sm font-semibold">
            {w}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 근거 보기: 내 기록에서 그대로 옮긴 말 */
function EvidenceToggle({ evidence }: { evidence: WorldViewEvidence[] }) {
  const [open, setOpen] = useState(false);
  if (!evidence.length) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-ink-soft hover:bg-ink/5 hover:text-ink"
      >
        <FileSearch size={13} aria-hidden /> 근거 보기
      </button>
      {open && (
        <ul className="mt-2 flex w-full flex-col gap-1.5 rounded-[16px] bg-paper px-4 py-3">
          {evidence.map((e, i) => (
            <li key={i} className="text-sm leading-relaxed">
              <span className="block text-[11px] font-bold text-ink-soft">내 기록 · {e.source}</span>&ldquo;{e.excerpt}&rdquo;
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** 나의 평가: 내 기록을 그대로 (고쳐 쓰지 않음) */
function MySide({ record, card }: { record: RewindRecord; card?: AnalysisCard }) {
  const liked = record.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point);
  const disliked = record.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => p.point);
  const keyElements = card?.fields.find((f) => f.key === "key_elements" && f.value.trim())?.value;
  const oneLiner = record.oneLiner?.trim();
  const row = (label: string, value: React.ReactNode) => (
    <div>
      <p className="text-xs font-bold text-ink-soft">{label}</p>
      <div className="mt-1.5 text-[15px] leading-relaxed">{value}</div>
    </div>
  );
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-sheet p-5">
      <div className="flex items-center gap-2">
        <h3 className="mr-auto text-base font-extrabold">나의 평가</h3>
        <Pill className="border-[1.5px] border-ink/20">내 기록 그대로</Pill>
      </div>
      {liked.length > 0 && row("좋았던 포인트", liked.join(" · "))}
      {disliked.length > 0 && row("아쉬웠던 포인트", disliked.join(" · "))}
      {keyElements && row("핵심 요소", keyElements)}
      {oneLiner && row("한 줄 평", <>&ldquo;{oneLiner}&rdquo;</>)}
      {!liked.length && !disliked.length && !keyElements && !oneLiner && <p className="text-sm text-ink-soft">포인트나 한 줄 평을 남기면 여기서 나란히 볼 수 있어요.</p>}
    </div>
  );
}

/** 기록 상세 하단 "세상의 평가 vs 나의 평가" (2차 기능 D). 버튼을 눌렀을 때만 웹에서 찾아요 */
export function WorldViewSection({ record, card, turns, aiReady }: { record: RewindRecord; card?: AnalysisCard; turns: InterviewTurn[]; aiReady: boolean }) {
  const saved = useLiveQuery(async () => (await db.worldViews.get(record.id)) ?? null, [record.id]);
  const [state, setState] = useState<"idle" | "working" | "confirm" | "correct">("idle");
  const [pending, setPending] = useState<PendingView | null>(null);
  const [hint, setHint] = useState({ creator: "", year: "" });
  const [message, setMessage] = useState<string | null>(null);

  if (saved === undefined || !canCompareWithWorld(record)) return null;

  const run = async (h?: { creator?: string; year?: string }) => {
    setState("working");
    setMessage(null);
    const res = await fetchWorldView(record, card, turns, h);
    if (res.ok) {
      setPending(res.view);
      setState("confirm");
    } else {
      setMessage(res.message && res.reason !== "error" ? res.message : FAIL_TEXT[res.reason]);
      setState("idle");
    }
  };
  const confirm = async () => {
    if (pending) await saveWorldView(record.id, pending);
    setPending(null);
    setState("idle");
  };

  const view = saved;
  const busy = state === "working";

  return (
    <section className="mt-4 rounded-[28px] bg-sky/35 px-6 py-6" aria-label="세상의 평가 vs 나의 평가">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-extrabold tracking-tight">세상의 평가 vs 나의 평가</h2>
        {view && state === "idle" && (
          <button
            type="button"
            onClick={() => run()}
            disabled={!aiReady}
            title={!aiReady ? aiNeedText() : "웹에서 다시 찾아요"}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw size={14} aria-hidden /> 새로 가져오기
          </button>
        )}
      </div>
      <p className="mt-1 text-xs font-medium text-ink-soft">웹에서 대중·평단의 반응을 찾아 내 기록과 나란히 놓아 봐요. 버튼을 누를 때만 찾아요.</p>

      {busy ? (
        <p className="mt-5 flex items-center gap-2 text-sm font-semibold" role="status">
          <RefreshCw size={15} className="animate-spin" aria-hidden /> 웹에서 찾고 있어요… 30초쯤 걸릴 수 있어요.
        </p>
      ) : state === "confirm" && pending ? (
        <div className="mt-5 rounded-[24px] bg-sheet p-5">
          <p className="text-sm font-bold text-ink-soft">이 작품이 맞나요?</p>
          <p className="mt-1 text-xl font-extrabold tracking-tight">{workLabel(pending)}</p>
          {pending.confidence === "low" && <p className="mt-2 text-xs font-semibold text-ink-soft">찾은 정보가 적어서 정확하지 않을 수 있어요.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={confirm} icon={<Check size={14} aria-hidden />}>
              맞아요
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setHint({ creator: record.creator ?? "", year: "" });
                setState("correct");
              }}
              icon={<X size={14} aria-hidden />}
            >
              아니에요
            </Button>
          </div>
        </div>
      ) : state === "correct" ? (
        <div className="mt-5 rounded-[24px] bg-sheet p-5">
          <p className="text-sm font-bold">제작자나 연도를 알려 주시면 다시 찾아볼게요.</p>
          <div className="mt-3 grid grid-cols-[1fr_120px] gap-2">
            <input value={hint.creator} onChange={(e) => setHint((h) => ({ ...h, creator: e.target.value }))} placeholder="제작자 (감독, 작가, 아티스트 등)" className={inputClass} aria-label="제작자" />
            <input value={hint.year} onChange={(e) => setHint((h) => ({ ...h, year: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) }))} placeholder="연도" inputMode="numeric" className={inputClass} aria-label="연도" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => run(hint)} disabled={!hint.creator.trim() && !hint.year.trim()} icon={<RefreshCw size={14} aria-hidden />}>
              다시 찾기
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPending(null);
                setState("idle");
              }}
            >
              취소
            </Button>
          </div>
        </div>
      ) : view ? (
        <div className="mt-5 flex flex-col gap-3">
          <div className="grid gap-3 md:grid-cols-2">
            {/* 세상의 평가 */}
            <div className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-sky p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-auto text-base font-extrabold">세상의 평가</h3>
                <Pill className="bg-ink text-sheet">
                  <Globe size={12} className="mr-1" aria-hidden /> 웹에서 찾은 정보
                </Pill>
              </div>
              <p className="-mt-2 text-xs font-semibold opacity-70">{workLabel(view)}</p>
              {view.confidence === "low" && <p className="rounded-[14px] bg-sheet/70 px-3 py-2 text-xs font-bold">찾은 정보가 적어서 정확하지 않을 수 있어요.</p>}
              <KeywordRow label="대중 반응" words={view.publicKeywords} />
              <KeywordRow label="평단 반응" words={view.criticKeywords} />
              {view.backgroundSummary && (
                <div>
                  <p className="text-xs font-bold opacity-70">화제가 된 배경</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed">{view.backgroundSummary}</p>
                </div>
              )}
              <div>
                <p className="text-xs font-bold opacity-70">출처</p>
                <ul className="mt-1.5 flex flex-col gap-1">
                  {view.sources.map((s) => (
                    <li key={s.url} className="min-w-0">
                      <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-sm font-semibold underline decoration-1 underline-offset-4 hover:decoration-2">
                        <span className="truncate">{s.title}</span>
                        <ExternalLink size={12} className="shrink-0" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <MySide record={record} card={card} />
          </div>

          {/* 겹치는 점 / 다른 점 */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-[24px] bg-sheet p-5">
              <h3 className="text-base font-extrabold">겹치는 점</h3>
              {view.comparison.overlap.length ? (
                <ul className="mt-3 flex flex-col gap-3">
                  {view.comparison.overlap.map((o, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-x-1 text-[15px] leading-relaxed">
                      <span className="mr-1">{o.text}</span>
                      <EvidenceToggle evidence={o.evidence} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink-soft">뚜렷하게 겹치는 부분은 찾지 못했어요.</p>
              )}
            </div>
            <div className="rounded-[24px] bg-sheet p-5">
              <h3 className="text-base font-extrabold">다른 점</h3>
              {view.comparison.onlyWorld.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-bold text-ink-soft">세상은 주목했지만 내 기록엔 없는 것</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {view.comparison.onlyWorld.map((w) => (
                      <li key={w} className="rounded-full bg-sky/60 px-3 py-1 text-sm font-semibold">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {view.comparison.onlyMe.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-bold text-ink-soft">내가 주목했지만 세상은 별로 말하지 않은 것</p>
                  <ul className="mt-1.5 flex flex-col gap-2">
                    {view.comparison.onlyMe.map((o, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-x-1 text-[15px] leading-relaxed">
                        <span className="mr-1">{o.text}</span>
                        <EvidenceToggle evidence={o.evidence} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!view.comparison.onlyWorld.length && !view.comparison.onlyMe.length && <p className="mt-3 text-sm text-ink-soft">크게 다른 부분은 없었어요.</p>}
            </div>
          </div>

          {/* 나만의 관점 */}
          {view.comparison.myPerspective.text && (
            <div className="rounded-[24px] bg-lilac p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-auto text-base font-extrabold">나만의 관점</h3>
                <DrawerButton record={record} origin="my_perspective" content={view.comparison.myPerspective.text} className="bg-sheet/60" />
              </div>
              <p className="mt-2 text-lg font-bold leading-relaxed">{view.comparison.myPerspective.text}</p>
              <div className="mt-2 flex flex-wrap items-center">
                <EvidenceToggle evidence={view.comparison.myPerspective.evidence} />
              </div>
            </div>
          )}
          <p className="text-[11px] font-medium text-ink-soft">
            {new Date(view.fetchedAt).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}에 가져온 정보예요.{" "}
            {isFresh(view) ? "30일 동안은 저장된 결과를 다시 보여 드려요." : "가져온 지 30일이 지났어요. 새로 가져오면 최신 반응을 볼 수 있어요."}
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={() => run()} disabled={!aiReady} icon={<Globe size={16} aria-hidden />}>
            세상의 평가 보기
          </Button>
          {!aiReady && <span className="text-sm font-medium text-ink-soft">{FAIL_TEXT.unavailable}</span>}
        </div>
      )}
      {message && state === "idle" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{message}</p>
          {message === FAIL_TEXT.error && (
            <Button size="sm" variant="secondary" onClick={() => run()} icon={<RefreshCw size={14} aria-hidden />}>
              다시 시도
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
