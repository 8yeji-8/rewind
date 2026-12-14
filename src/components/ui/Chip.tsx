"use client";

import { Check } from "lucide-react";
import { NOTE_COLORS, type NoteColor } from "@/lib/constants";

type ChipProps = {
  label: string;
  selected?: boolean;
  /**
   * liked: 좋았던 포인트용. 선택하면 포인트 그룹 색으로 채워짐
   * disliked: 아쉬웠던 포인트용. 선택하면 오렌지로 채워짐
   * neutral: 감정·이유 등 일반 칩. 선택하면 검정으로 채워짐
   */
  variant?: "liked" | "disliked" | "neutral";
  /** liked 칩이 채워질 색 */
  color?: NoteColor;
  onToggle?: () => void;
};

/** 알약 모양 선택 칩. 한 번 누르면 선택, 다시 누르면 해제 */
export function Chip({ label, selected = false, variant = "neutral", color = "yellow", onToggle }: ChipProps) {
  let style: React.CSSProperties | undefined;
  let cls = "border-ink/25 bg-sheet text-ink hover:border-ink";

  if (selected) {
    if (variant === "liked") {
      style = { backgroundColor: NOTE_COLORS[color] };
      cls = "border-ink text-ink";
    } else if (variant === "disliked") {
      cls = "border-orange bg-orange text-ink";
    } else {
      cls = "border-ink bg-ink text-sheet";
    }
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      style={style}
      className={`relative inline-flex h-9 items-center gap-1 rounded-full border-[1.5px] px-3.5 text-sm font-bold transition-colors ${cls}`}
    >
      {label}
      {selected && variant === "liked" && <Check size={14} strokeWidth={2} aria-hidden />}
    </button>
  );
}
