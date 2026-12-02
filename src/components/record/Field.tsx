import type { ReactNode } from "react";

/** 입력 항목 하나: 이름 + (선택) 표시 + 내용 */
export function Field({ label, optional, hint, children }: { label: string; optional?: boolean; hint?: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-sm font-semibold text-ink">{label}</span>
        {optional && <span className="text-xs text-ink-soft">선택</span>}
        {hint && <span className="text-xs text-ink-soft">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export const inputClass =
  "h-10 w-full rounded-[3px] border border-line bg-sheet px-3 text-[15px] text-ink placeholder:text-ink-soft/70 focus:border-navy focus:outline-none";

export const textareaClass =
  "w-full rounded-[3px] border border-line bg-sheet px-3 py-2 text-[15px] leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-navy focus:outline-none";
