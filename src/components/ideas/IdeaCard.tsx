"use client";

import { Check } from "lucide-react";
import { RecordCover } from "@/components/archive/RecordCover";
import { NOTE_COLORS, noteColorOfPoint } from "@/lib/constants";
import { ORIGIN_LABEL, STATUS_LABEL, cardFieldLabel } from "@/lib/ideas";
import type { Idea, RewindRecord } from "@/lib/types";

/** 카드 위 색 띠: 첫 포인트의 그룹 색. 포인트가 없으면 회색 */
export function ideaColor(idea: Idea) {
  return idea.points[0] ? NOTE_COLORS[noteColorOfPoint(idea.points[0])] : "#D4D4D0";
}

/** 출처 라벨: "자동 수집 · 개선 아이디어", "분석 카드 · 내 해석" 등 */
export function originText(idea: Idea) {
  const field = idea.origin === "card_field" ? cardFieldLabel(idea.sourceField) : undefined;
  return [idea.autoCollected ? "자동 수집" : null, ORIGIN_LABEL[idea.origin], field].filter(Boolean).join(" · ");
}

export function AiBadge() {
  return <span className="inline-flex h-6 items-center rounded-full bg-ink px-2.5 text-[11px] font-bold text-sheet">AI 제안</span>;
}

type Props = {
  idea: Idea;
  records: RewindRecord[];
  selectable?: boolean;
  selected?: boolean;
  onClick: () => void;
};

/** 아이디어 카드 한 장: 흰 둥근 면 + 위쪽 포인트 색 띠, 아래 출처 표지 */
export function IdeaCard({ idea, records, selectable, selected, onClick }: Props) {
  const archived = idea.status === "archived";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selectable ? selected : undefined}
      className={`group relative flex w-full flex-col overflow-hidden rounded-[24px] bg-sheet text-left transition-transform hover:-translate-y-1 ${
        selected ? "ring-[3px] ring-ink" : ""
      } ${archived ? "opacity-60" : ""}`}
    >
      <span className="block h-3 w-full" style={{ backgroundColor: ideaColor(idea) }} aria-hidden />
      {selectable && (
        <span
          className={`absolute right-4 top-6 flex size-6 items-center justify-center rounded-full border-[1.5px] ${
            selected ? "border-ink bg-ink text-sheet" : "border-ink/30 bg-sheet"
          }`}
          aria-hidden
        >
          {selected && <Check size={14} strokeWidth={3} />}
        </span>
      )}
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <div className={`flex flex-wrap items-center gap-1.5 ${selectable ? "pr-8" : ""}`}>
          {idea.isAiGenerated && <AiBadge />}
          <span className="inline-flex h-6 items-center rounded-full border-[1.5px] border-ink px-2.5 text-[11px] font-bold">{STATUS_LABEL[idea.status]}</span>
          <span className="text-[11px] font-semibold text-ink-soft">{originText(idea)}</span>
        </div>
        {idea.title && <p className="mt-3 text-[17px] font-extrabold leading-snug tracking-[-0.02em]">{idea.title}</p>}
        <p className={`whitespace-pre-wrap text-[14px] leading-relaxed ${idea.title ? "mt-1.5 line-clamp-3 text-ink-soft" : "mt-3 line-clamp-5 font-semibold"}`}>
          {idea.content}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-4">
          {records.length > 0 ? (
            <>
              <span className="flex -space-x-2">
                {records.slice(0, 3).map((r) => (
                  <span key={r.id} className="w-7 rounded-[8px] ring-2 ring-sheet">
                    <RecordCover record={r} compact showDraft={false} />
                  </span>
                ))}
              </span>
              <span className="min-w-0 truncate text-xs font-bold">
                {records[0].title}
                {records.length > 1 && <span className="font-semibold text-ink-soft"> 외 {records.length - 1}개</span>}
              </span>
            </>
          ) : (
            <span className="text-xs font-semibold text-ink-soft">연결된 기록 없음</span>
          )}
          {idea.memos.length > 0 && <span className="ml-auto shrink-0 text-xs font-semibold text-ink-soft">메모 {idea.memos.length}</span>}
        </div>
      </div>
    </button>
  );
}
