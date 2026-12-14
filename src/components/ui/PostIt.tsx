import type { ReactNode } from "react";
import { NOTE_COLORS, type NoteColor } from "@/lib/constants";

type Props = {
  color?: NoteColor;
  /** 기울기(도). 지시서 기준 -4 ~ 4 */
  rotate?: number;
  size?: "sm" | "md" | "lg";
  /** 예전 속성 (무시) */
  taped?: boolean;
  /** 점선 빈자리로 표시 (기록이 부족할 때) */
  placeholder?: boolean;
  className?: string;
  children?: ReactNode;
};

const sizes = {
  sm: "w-32 min-h-32 p-4 text-sm",
  md: "w-44 min-h-44 p-5 text-[15px]",
  lg: "w-56 min-h-56 p-6 text-base",
};

/** 색 면 쪽지 한 장 (예전 포스트잇). 둥근 단색 면 */
export function PostIt({ color = "yellow", rotate = 0, size = "md", placeholder = false, className = "", children }: Props) {
  const clamped = Math.max(-4, Math.min(4, rotate));

  if (placeholder) {
    return (
      <div
        className={`flex items-center justify-center rounded-[22px] border-2 border-dashed border-ink/20 text-ink-soft ${sizes[size]} ${className}`}
        style={{ rotate: `${clamped}deg` }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-[22px] text-ink ${sizes[size]} ${className}`}
      style={{ rotate: `${clamped}deg`, backgroundColor: NOTE_COLORS[color] }}
    >
      <div className="relative">{children}</div>
    </div>
  );
}
