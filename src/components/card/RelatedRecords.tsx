"use client";

import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, FileSearch, RefreshCw, X } from "lucide-react";
import { RecordCover } from "@/components/archive/RecordCover";
import { db } from "@/lib/db";
import { aiNeedText } from "@/lib/interviewClient";
import { josa } from "@/lib/josa";
import {
  DAILY_LIMIT,
  LINK_TYPE_LABEL,
  MIN_ANALYZED,
  SHOW_LINKS,
  findLinks,
  isAnalyzable,
  linksOf,
  otherId,
  relativeWhen,
  runsToday,
  setLinkFeedback,
  type FindResult,
} from "@/lib/links";
import type { RecordLink, RewindRecord } from "@/lib/types";

const FAIL_TEXT: Record<Exclude<FindResult, { ok: true }>["reason"], string> = {
  too_few: `기록이 ${MIN_ANALYZED}개 이상 쌓이면 이어지는 기록을 찾아 드려요.`,
  no_candidates: "아직 겹치는 포인트나 말이 있는 기록이 없어요.",
  limit: `이 기록의 연결은 하루 ${DAILY_LIMIT}번까지 찾을 수 있어요. 내일 다시 찾아 주세요.`,
  get unavailable() {
    return aiNeedText();
  },
  error: "연결을 찾지 못했어요.",
};

/** 근거 보기: 두 기록에서 연결의 근거가 된 부분을 나란히 */
function Evidence({ link, me, other }: { link: RecordLink; me: RewindRecord; other: RewindRecord }) {
  const side = (r: RewindRecord) => (
    <div className="min-w-0 rounded-[18px] bg-paper px-4 py-3">
      <p className="truncate text-xs font-extrabold">{r.title}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {link.evidence
          .filter((e) => e.recordId === r.id)
          .map((e, i) => (
            <li key={i} className="text-sm leading-relaxed">
              <span className="block text-[11px] font-bold text-ink-soft">{e.source}</span>&ldquo;{e.excerpt}&rdquo;
            </li>
          ))}
      </ul>
    </div>
  );
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      {side(me)}
      {side(other)}
    </div>
  );
}

function LinkRow({ link, me, other }: { link: RecordLink; me: RewindRecord; other: RewindRecord }) {
  const [open, setOpen] = useState(false);
  const when = relativeWhen(other.experiencedAt, me.experiencedAt);
  const rewatch = link.linkType === "rewatch";
  return (
    <li className="rounded-[22px] bg-sheet p-4">
      <div className="flex gap-4">
        <Link href={`/record/${other.id}`} className="w-14 shrink-0">
          <RecordCover record={other} compact showDraft={false} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex h-6 items-center rounded-full border-[1.5px] border-ink px-2.5 text-[11px] font-bold">{LINK_TYPE_LABEL[link.linkType]}</span>
            {link.feedback === "agree" && <span className="text-[11px] font-bold text-ink-soft">맞다고 하셨어요</span>}
          </div>
          <p className="mt-2 text-[15px] leading-relaxed">
            <span className="font-bold">
              {when === "같은 날" ? "같은 날" : when} 기록한{" "}
              <Link href={`/record/${other.id}`} className="underline decoration-1 underline-offset-4 hover:decoration-2">
                {other.title}
              </Link>
              {rewatch ? "," : `${josa(other.title, "과", "와").slice(other.title.length)} 이어져요.`}
            </span>{" "}
            {rewatch ? "같은 작품을 다시 보고 남긴 기록이에요." : link.reason}
          </p>
          {!rewatch && <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold text-ink-soft hover:bg-ink/5 hover:text-ink"
            >
              <FileSearch size={14} aria-hidden /> 근거 보기
            </button>
            {!link.feedback && (
              <>
                <button
                  type="button"
                  onClick={() => setLinkFeedback(link.id, "agree")}
                  className="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink/20 px-3 text-xs font-bold hover:border-ink"
                >
                  <Check size={13} aria-hidden /> 맞아요
                </button>
                <button
                  type="button"
                  onClick={() => setLinkFeedback(link.id, "disagree")}
                  className="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink/20 px-3 text-xs font-bold hover:border-ink"
                >
                  <X size={13} aria-hidden /> 아니에요
                </button>
              </>
            )}
          </div>}
          {open && <Evidence link={link} me={me} other={other} />}
        </div>
      </div>
    </li>
  );
}

/** 분석 카드 아래 "이어지는 기록" (2차 기능 B). 연결은 양방향이라 상대 기록에서도 보여요 */
export function RelatedRecords({ record, aiReady }: { record: RewindRecord; aiReady: boolean }) {
  const links = useLiveQuery(() => linksOf(record.id), [record.id]);
  const others = useLiveQuery(async () => {
    const ids = (links ?? []).map((l) => otherId(l, record.id));
    const rs = await db.records.bulkGet(ids);
    return new Map(rs.filter(Boolean).map((r) => [r!.id, r!]));
  }, [links, record.id]);
  const analyzedCount = useLiveQuery(() => db.records.filter(isAnalyzable).count(), []);
  const [state, setState] = useState<"idle" | "working">("idle");
  const [message, setMessage] = useState<string | null>(null);

  if (!links || !others || analyzedCount === undefined || !isAnalyzable(record)) return null;

  const visible = links.filter((l) => l.feedback !== "disagree" && others.has(otherId(l, record.id)));
  // "다시 본 기록"은 AI 판정 없이 늘 보여 주고, AI가 찾은 연결은 그 아래 최대 2개
  const rewatch = visible.filter((l) => l.linkType === "rewatch").sort((a, b) => others.get(otherId(b, record.id))!.experiencedAt.localeCompare(others.get(otherId(a, record.id))!.experiencedAt));
  const aiLinks = visible
    .filter((l) => l.linkType !== "rewatch")
    .sort((a, b) => Number(b.feedback === "agree") - Number(a.feedback === "agree") || b.createdAt.localeCompare(a.createdAt))
    .slice(0, SHOW_LINKS);
  const shown = [...rewatch, ...aiLinks];
  const tooFew = analyzedCount < MIN_ANALYZED;
  const used = runsToday(record.id);

  const run = async () => {
    setState("working");
    setMessage(null);
    const res = await findLinks(record.id);
    setState("idle");
    if (res.ok) setMessage(res.found ? null : "이번에는 뚜렷하게 이어지는 기록을 찾지 못했어요.");
    else setMessage(res.keyProblem ? "API 키가 올바르지 않아요. 키를 다시 확인해 주세요." : FAIL_TEXT[res.reason]);
  };

  return (
    <section className="mt-4 rounded-[28px] bg-mint/60 px-6 py-6" aria-label="이어지는 기록">
      <div className="flex items-center gap-3">
        <h2 className="mr-auto text-lg font-extrabold tracking-tight">이어지는 기록</h2>
        <button
          type="button"
          onClick={run}
          disabled={state === "working" || tooFew || !aiReady || used >= DAILY_LIMIT}
          title={!aiReady ? aiNeedText() : used >= DAILY_LIMIT ? "오늘은 더 찾을 수 없어요" : "새 기록이 쌓였다면 다시 찾아보세요"}
          className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw size={14} aria-hidden className={state === "working" ? "animate-spin" : ""} />
          {aiLinks.length ? "연결 다시 찾기" : "연결 찾기"}
        </button>
      </div>
      <p className="mt-1 text-xs font-medium text-ink-soft">작품 정보가 아니라, 두 기록에서 내가 한 말이 닮은 곳을 이어요.</p>

      {state === "working" ? (
        <p className="mt-4 text-sm font-semibold" role="status">
          지난 기록에서 이어지는 곳을 찾고 있어요…
        </p>
      ) : shown.length ? (
        <ul className="mt-4 flex flex-col gap-2">
          {shown.map((l) => (
            <LinkRow key={l.id} link={l} me={record} other={others.get(otherId(l, record.id))!} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm font-medium text-ink-soft">
          {tooFew ? FAIL_TEXT.too_few : !aiReady ? FAIL_TEXT.unavailable : "아직 이어진 기록이 없어요. 연결 찾기를 눌러 보세요."}
        </p>
      )}
      {message && state === "idle" && <p className="mt-3 text-sm font-semibold">{message}</p>}
    </section>
  );
}
