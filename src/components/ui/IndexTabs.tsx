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

/** 알약 모양 화면 전환 탭. 선택된 탭은 검정으로 채워져요 */
export function IndexTabs({ tabs, value, onChange, children }: Props) {
  return (
    <div>
      <div role="tablist" className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const active = t.value === value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.value)}
              className={`h-10 rounded-full border-[1.5px] border-ink px-4 text-sm font-bold transition-colors ${
                active ? "bg-ink text-sheet" : "bg-transparent text-ink hover:bg-ink/5"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="mt-8">
        {children}
      </div>
    </div>
  );
}
