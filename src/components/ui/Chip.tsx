"use client";

import { Check } from "lucide-react";
import { NOTE_COLORS, type NoteColor } from "@/lib/constants";

type ChipProps = {
  label: string;
  selected?: boolean;
  /**
   * liked: 좋았던 포인트용. 선택하면 포인트 그룹 색으로 채워짐
   * disliked: 아쉬웠던 포인트용. 선택하면 테라코타 테두리
   * neutral: 감정·이유 등 일반 칩. 선택하면 네이비 테두리
   */
  variant?: "liked" | "disliked" | "neutral";
  /** liked 칩이 채워질 색 */
  color?: NoteColor;
  onToggle?: () => void;
};

/** 라벨 스티커 느낌의 선택 칩. 한 번 누르면 선택, 다시 누르면 해제 */
export function Chip({ label, selected = false, variant = "neutral", color = "yellow", onToggle }: ChipProps) {
  let style: React.CSSProperties | undefined;
  let cls = "border-line bg-sheet text-ink hover:border-ink-soft";

  if (selected) {
    if (variant === "liked") {
      style = { backgroundColor: NOTE_COLORS[color] };
      cls = "border-ink/25 text-ink";
    } else if (variant === "disliked") {
      cls = "border-terracotta bg-sheet text-terracotta ring-1 ring-inset ring-terracotta";
    } else {
      cls = "border-navy bg-sheet text-navy ring-1 ring-inset ring-navy";
    }
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      style={style}
      className={`relative inline-flex h-8 items-center gap-1 rounded-[3px] border pl-2.5 pr-3 text-sm transition-colors ${cls}`}
    >
      {/* 라벨 스티커의 구멍 느낌 */}
      <span aria-hidden className="mr-0.5 h-1.5 w-1.5 rounded-full border border-current opacity-40" />
      {label}
      {selected && variant === "liked" && <Check size={14} strokeWidth={2} aria-hidden />}
    </button>
  );
}
