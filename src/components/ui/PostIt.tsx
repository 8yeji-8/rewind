import type { ReactNode } from "react";
import { NOTE_COLORS, type NoteColor } from "@/lib/constants";
import { MaskingTape } from "./MaskingTape";

type Props = {
  color?: NoteColor;
  /** 기울기(도). 지시서 기준 -4 ~ 4 */
  rotate?: number;
  size?: "sm" | "md" | "lg";
  /** 위에 마스킹 테이프를 붙일지 */
  taped?: boolean;
  /** 점선 빈자리로 표시 (기록이 부족할 때) */
  placeholder?: boolean;
  className?: string;
  children?: ReactNode;
};

const sizes = {
  sm: "w-32 min-h-32 p-3 text-sm",
  md: "w-44 min-h-44 p-4 text-[15px]",
  lg: "w-56 min-h-56 p-5 text-base",
};

/** 포스트잇 한 장 */
export function PostIt({ color = "yellow", rotate = 0, size = "md", taped = false, placeholder = false, className = "", children }: Props) {
  const clamped = Math.max(-4, Math.min(4, rotate));

  if (placeholder) {
    return (
      <div
        className={`flex items-center justify-center rounded-[2px] border-2 border-dashed border-line text-ink-soft ${sizes[size]} ${className}`}
        style={{ rotate: `${clamped}deg` }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-[2px] text-ink shadow-note ${sizes[size]} ${className}`}
      style={{ rotate: `${clamped}deg`, backgroundColor: NOTE_COLORS[color] }}
    >
      {taped && <MaskingTape color="sage" width={64} rotate={-clamped - 2} className="absolute -top-3 left-1/2 -translate-x-1/2" />}
      {/* 포스트잇 아래쪽 살짝 그늘진 접착면 느낌 */}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-black/[0.04] to-transparent" />
      <div className="relative">{children}</div>
    </div>
  );
}
