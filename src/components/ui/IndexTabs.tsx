"use client";

import type { ReactNode } from "react";

type Tab = { value: string; label: string };

type Props = {
  tabs: Tab[];
  value: string;
  onChange: (value: string) => void;
  /** 탭 아래 서류철 면에 들어갈 내용 */
  children?: ReactNode;
};

/** 서류철 인덱스 탭 모양의 화면 전환 탭 */
export function IndexTabs({ tabs, value, onChange, children }: Props) {
  return (
    <div>
      <div role="tablist" className="flex items-end gap-1 pl-3">
        {tabs.map((t) => {
          const active = t.value === value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.value)}
              className={`relative -mb-px rounded-t-[6px] border border-line px-5 text-sm transition-colors ${
                active
                  ? "z-10 h-10 border-b-sheet bg-sheet font-semibold text-ink"
                  : "h-9 bg-[#EEEAE2] text-ink-soft hover:bg-[#F3F0E9] hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="rounded-[5px] border border-line bg-sheet p-6 shadow-paper">
        {children}
      </div>
    </div>
  );
}
