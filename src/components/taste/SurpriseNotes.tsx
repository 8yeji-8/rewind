"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown, Clock, Heart } from "lucide-react";
import { RecordCover } from "@/components/archive/RecordCover";
import { DrawerButton } from "@/components/ideas/DrawerButton";
import { SidePanel } from "@/components/ideas/SidePanel";
import { textareaClass } from "@/components/record/Field";
import { Button } from "@/components/ui";
import { hashText } from "@/lib/card";
import { db } from "@/lib/db";
import { isAnalyzable } from "@/lib/links";
import { SURPRISE_MAX, SURPRISE_MIN_RECORDS, answerSurprise, markLater, markNotSurprising, syncSurprises } from "@/lib/surprise";
import { toast } from "@/lib/toast";
import type { RewindRecord, SurpriseInsight } from "@/lib/types";

const ROTATE = [-2.5, 1.8, -1.2];

const CRITERION_LABEL: Record<SurpriseInsight["criterion"], string> = {
  low_overlap_high_rating: "별점은 높은데 평소 좋아하던 것과 거의 겹치지 않아요",
  disliked_became_liked: "평소 아쉬웠던 포인트가 이번에는 좋았던 포인트예요",
  rare_type_high_rating: "자주 기록하지 않는 종류인데 별점이 높아요",
};

function Label() {
  return <span className="inline-flex h-6 items-center rounded-full bg-ink px-2.5 text-[11px] font-bold text-sheet">의외의 취향</span>;
}

/** 패널: 근거 보기, 답하기, 원래 좋아해요, 나중에 볼게요 */
function SurprisePanel({ insight, record, byId, onClose }: { insight: SurpriseInsight; record: RewindRecord; byId: Map<string, RewindRecord>; onClose: () => void }) {
  const [text, setText] = useState("");
  const answered = insight.status === "answered";
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-[24px] bg-lilac px-5 pb-5 pt-4">
        <Label />
        <p className="mt-3 text-lg font-extrabold leading-snug tracking-[-0.02em]">{insight.question}</p>
        {insight.questionBy === "template" && <p className="mt-2 text-[11px] font-semibold opacity-75">AI 없이 기록을 세어 만든 질문이에요</p>}
      </div>

      <div>
        <p className="mb-2 text-xs font-bold text-ink-soft">근거 보기</p>
        <div className="flex flex-col gap-2">
          <div className="rounded-[18px] bg-sheet px-4 py-3">
            <p className="text-[11px] font-bold text-ink-soft">평소 경향 (지금까지의 기록에서는)</p>
            <ul className="mt-1.5 flex flex-col gap-2">
              {insight.usualTendency.map((u) => (
                <li key={u.label} className="text-sm">
                  <span className="font-bold">{u.label}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {u.evidenceRecordIds
                      .map((id) => byId.get(id))
                      .filter(Boolean)
                      .slice(0, 6)
                      .map((r) => (
                        <Link key={r!.id} href={`/record/${r!.id}`} className="inline-flex h-6 items-center rounded-full bg-paper px-2.5 text-[11px] font-bold hover:bg-ink/10">
                          {r!.title}
                        </Link>
                      ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <Link href={`/record/${record.id}`} className="flex gap-3 rounded-[18px] bg-sheet p-3 hover:bg-sheet/70">
            <span className="w-12 shrink-0">
              <RecordCover record={record} compact showDraft={false} />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-bold text-ink-soft">이 기록 · {CRITERION_LABEL[insight.criterion]}</span>
              <span className="block text-sm font-extrabold">{record.title}</span>
              <span className="mt-1 block text-xs font-semibold">
                {[record.rating ? `별점 ${record.rating}` : null, ...(insight.focus ?? [])].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}
              </span>
            </span>
          </Link>
        </div>
      </div>

      {answered ? (
        <div>
          <p className="mb-2 text-xs font-bold text-ink-soft">내 답 · {new Date(insight.answeredAt!).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}</p>
          <p className="whitespace-pre-wrap rounded-[18px] bg-sheet px-4 py-3 text-[15px] leading-relaxed">{insight.answer}</p>
          <DrawerButton record={record} origin="surprise_answer" content={insight.answer!} className="mt-2" />
        </div>
      ) : (
        <>
          <div>
            <p className="mb-2 text-xs font-bold text-ink-soft">답하기</p>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className={textareaClass} placeholder="떠오르는 대로 적어 주세요. 이 기록에 '의외의 취향 메모'로 남아요." aria-label="의외의 취향 답" />
            <div className="mt-2 flex justify-end">
              <Button size="sm" disabled={!text.trim()} onClick={() => answerSurprise(insight, text).then(() => toast("기록에 의외의 취향 메모로 남겼어요."))}>
                답 남기기
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-ink/10 pt-5">
            <Button
              variant="secondary"
              size="sm"
              icon={<Heart size={14} aria-hidden />}
              onClick={async () => {
                await markNotSurprising(insight);
                toast("평소 관심 있는 쪽으로 반영할게요.");
                onClose();
              }}
            >
              원래 좋아해요
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<Clock size={14} aria-hidden />}
              onClick={async () => {
                await markLater(insight);
                toast("기록이 5개 더 쌓이면 다시 보여 드릴게요.");
                onClose();
              }}
            >
              나중에 볼게요
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** 취향 지도 위의 "의외의 취향" 쪽지 (2차 기능 C) */
export function SurpriseNotes({ all }: { all: RewindRecord[] }) {
  const insights = useLiveQuery(() => db.surpriseInsights.toArray(), []);
  const [openId, setOpenId] = useState<string | null>(null);
  // 처음에는 접어 두고, 누르면 쪽지를 펼쳐요
  const [expanded, setExpanded] = useState(false);
  const analyzed = all.filter(isAnalyzable);
  // 기록이 추가·수정될 때만 다시 계산
  const basis = useMemo(() => hashText(JSON.stringify(analyzed.map((r) => [r.id, r.updatedAt]))), [analyzed]);
  useEffect(() => {
    void syncSurprises();
  }, [basis]);

  if (!insights) return null;
  const byId = new Map(all.map((r) => [r.id, r]));
  const open = openId ? insights.find((i) => i.id === openId) : undefined;

  if (analyzed.length < SURPRISE_MIN_RECORDS) {
    return (
      <p className="rounded-[22px] border-2 border-dashed border-ink/15 px-5 py-3.5 text-sm font-semibold text-ink-soft">
        기록이 {SURPRISE_MIN_RECORDS}개 이상 쌓이면 의외의 취향을 찾아 드려요. (지금 {analyzed.length}개)
      </p>
    );
  }
  const active = insights.filter((i) => i.status === "active" && byId.has(i.recordId)).slice(0, SURPRISE_MAX);

  return (
    <>
      {active.length > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-lilac pl-2 pr-4 text-sm font-extrabold"
        >
          <Label />
          {expanded ? "접기" : `${active.length}개 · 펼쳐 보기`}
          <ChevronDown size={16} aria-hidden className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      )}
      {active.length > 0 && expanded && (
        <div className="relative z-10 mt-4 flex flex-wrap gap-5 px-6" aria-label="의외의 취향">
          {active.map((i, k) => {
            const r = byId.get(i.recordId)!;
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => setOpenId(i.id)}
                className="flex w-[300px] gap-3.5 rounded-[24px] bg-lilac p-4 text-left shadow-[0_18px_30px_-18px_rgba(0,0,0,0.55)] transition-transform hover:-translate-y-1"
                style={{ rotate: `${ROTATE[k % ROTATE.length]}deg` }}
              >
                <span className="w-14 shrink-0">
                  <RecordCover record={r} compact showDraft={false} />
                </span>
                <span className="min-w-0">
                  <Label />
                  <span className="mt-2 line-clamp-4 block text-[13.5px] font-bold leading-snug">{i.question}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <SidePanel open={!!open} onClose={() => setOpenId(null)} title="의외의 취향">
        {open && byId.get(open.recordId) && <SurprisePanel key={open.id} insight={open} record={byId.get(open.recordId)!} byId={byId} onClose={() => setOpenId(null)} />}
      </SidePanel>
    </>
  );
}
