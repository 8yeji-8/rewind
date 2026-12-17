"use client";
// 3차 C·D: 이미지로 저장할 수 있는 고정 크기(1080×1350 / 1080×1920) 카드. 화면에서는 줄여서 보여 줘요.
import { forwardRef, useState, type ReactNode } from "react";
import { Eye } from "lucide-react";
import { POSTER_W, posterH, type PosterSize } from "@/lib/saveImage";

/** 줄여 보여 주는 틀. ref 는 실제 크기 카드(이미지로 저장할 대상)에 붙어요 */
export const ScaledPoster = forwardRef<HTMLDivElement, { size: PosterSize; width: number; children: ReactNode; className?: string; style?: React.CSSProperties }>(
  function ScaledPoster({ size, width, children, className = "", style }, ref) {
    const scale = width / POSTER_W;
    const h = posterH(size);
    return (
      <div className="shrink-0 overflow-hidden rounded-[18px]" style={{ width, height: h * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: POSTER_W, height: h }}>
          <div ref={ref} className={`relative flex flex-col overflow-hidden ${className}`} style={{ width: POSTER_W, height: h, ...style }}>
            {children}
          </div>
        </div>
      </div>
    );
  },
);

/** 스포일러 가리기: 켜져 있으면 흐리게 덮고, 눌러야 보여요 */
export function Spoiler({ hidden, children, dark = false }: { hidden: boolean; children: ReactNode; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!hidden || open) return <>{children}</>;
  return (
    <div className="relative">
      <div aria-hidden style={{ filter: "blur(14px)" }} className="select-none">
        {children}
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`absolute inset-0 m-auto flex h-[64px] w-fit items-center gap-3 rounded-full px-8 text-[26px] font-extrabold ${dark ? "bg-sheet text-ink" : "bg-ink text-sheet"}`}
      >
        <Eye size={28} aria-hidden /> 스포일러가 있어요 · 보기
      </button>
    </div>
  );
}

/** 카드 위쪽 작은 알약 + 날짜 */
export function PosterTop({ label, right, dark = false }: { label: string; right?: string; dark?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={`inline-flex h-[52px] items-center rounded-full border-[3px] px-6 text-[24px] font-extrabold ${dark ? "border-sheet" : "border-ink"}`}>{label}</span>
      {right && <span className="font-[family-name:var(--font-num)] text-[24px] font-black">{right}</span>}
    </div>
  );
}

export function PosterFoot({ dark = false, text = "Re:wind · 기록으로 찾는 내 취향" }: { dark?: boolean; text?: string }) {
  return <p className={`mt-auto pt-8 text-[22px] font-bold ${dark ? "text-sheet/70" : "text-ink/55"}`}>{text}</p>;
}
