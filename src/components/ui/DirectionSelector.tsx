"use client";

import { POINT_DIRECTIONS, type PointDirection } from "@/lib/constants";

type Props = {
  value: PointDirection;
  onChange: (value: PointDirection) => void;
};

/** 포인트 기록 방향 선택 버튼: 좋았던 점 / 아쉬웠던 점 / 둘 다 */
export function DirectionSelector({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="포인트 기록 방향" className="inline-flex rounded-full bg-sheet p-1">
      {POINT_DIRECTIONS.map((d) => {
        const active = d.value === value;
        const activeCls =
          d.value === "disliked"
            ? "bg-orange text-ink"
            : d.value === "both"
              ? "bg-forest text-mint"
              : "bg-ink text-sheet";
        return (
          <button
            key={d.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(d.value)}
            className={`h-9 min-w-24 rounded-full px-4 text-sm font-bold transition-colors ${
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
