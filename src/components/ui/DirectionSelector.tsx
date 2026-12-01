"use client";

import { POINT_DIRECTIONS, type PointDirection } from "@/lib/constants";

type Props = {
  value: PointDirection;
  onChange: (value: PointDirection) => void;
};

/** 포인트 기록 방향 선택 버튼: 좋았던 점 / 아쉬웠던 점 / 둘 다 */
export function DirectionSelector({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="포인트 기록 방향" className="inline-flex rounded-[4px] border border-line bg-sheet p-1">
      {POINT_DIRECTIONS.map((d) => {
        const active = d.value === value;
        const activeCls =
          d.value === "disliked"
            ? "bg-terracotta text-sheet"
            : d.value === "both"
              ? "bg-olive text-sheet"
              : "bg-navy text-sheet";
        return (
          <button
            key={d.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(d.value)}
            className={`h-9 min-w-24 rounded-[3px] px-4 text-sm font-medium transition-colors ${
              active ? activeCls : "text-ink-soft hover:bg-ink/5 hover:text-ink"
            }`}
          >
            {d.label}
          </button>
        );
      })}
    </div>
  );
}
