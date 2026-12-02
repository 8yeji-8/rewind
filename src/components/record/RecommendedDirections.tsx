"use client";

import { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { directionCards, type DirectionCard } from "@/lib/helpers";

type Props = {
  contentType?: string;
  /** 카드를 고르면 연결된 포인트 */
  onPick: (card: DirectionCard) => void;
  /** "느낌만 남기기" */
  onFeelingOnly?: () => void;
  onClose: () => void;
};

/** 추천 기록 방향: 콘텐츠 종류에 맞는 상황 문장 카드 3개 */
export function RecommendedDirections({ contentType, onPick, onFeelingOnly, onClose }: Props) {
  const all = directionCards(contentType);
  const [start, setStart] = useState(0);
  const shown = [0, 1, 2].map((i) => all[(start + i) % all.length]);

  return (
    <div className="rounded-[5px] border border-dashed border-olive/60 bg-paper/70 p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold">이런 순간이 있었나요?</p>
        <button type="button" onClick={onClose} aria-label="추천 닫기" className="text-ink-soft hover:text-ink">
          <X size={16} />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {shown.map((c, i) => (
          <button
            key={`${start}-${i}`}
            type="button"
            onClick={() => onPick(c)}
            className="flex min-h-24 flex-col justify-between rounded-[4px] border border-line bg-sheet p-4 text-left shadow-paper transition-colors hover:border-navy"
            style={{ rotate: `${[-0.6, 0.4, -0.3][i]}deg` }}
          >
            <span className="text-[15px] leading-snug">{c.text}</span>
            <span className="mt-3 text-xs text-ink-soft">→ {c.point}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between text-sm">
        <button type="button" onClick={() => setStart((s) => (s + 3) % all.length)} className="inline-flex items-center gap-1 text-ink-soft hover:text-ink">
          <RefreshCw size={14} aria-hidden /> 다른 방향 보기
        </button>
        {onFeelingOnly && (
          <button type="button" onClick={onFeelingOnly} className="text-ink-soft underline underline-offset-4 hover:text-ink">
            느낌만 남기기
          </button>
        )}
      </div>
    </div>
  );
}
