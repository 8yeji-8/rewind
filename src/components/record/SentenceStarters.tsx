"use client";

import { DISLIKED_STARTER, LIKED_STARTERS } from "@/lib/helpers";
import type { RecordPoint } from "@/lib/types";

/** 고른 포인트 아래 작게 보이는 예시 문장. 누르면 입력창에 채워집니다 */
export function SentenceStarters({ points, onPick }: { points: RecordPoint[]; onPick: (text: string) => void }) {
  const items: { key: string; text: string }[] = [];
  for (const p of points) {
    if (p.type === "liked" && LIKED_STARTERS[p.point]) items.push({ key: `l-${p.point}`, text: LIKED_STARTERS[p.point] });
  }
  if (points.some((p) => p.type === "disliked")) items.push({ key: "d", text: DISLIKED_STARTER });
  if (!items.length) return null;

  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs text-ink-soft">이렇게 시작해 볼까요? 누르면 한 줄 평에 채워져요.</p>
      <ul className="flex flex-col items-start gap-1">
        {items.map((s) => (
          <li key={s.key}>
            <button type="button" onClick={() => onPick(s.text)} className="text-left text-sm text-ink-soft underline decoration-line decoration-dotted underline-offset-4 hover:text-ink hover:decoration-ink-soft">
              {s.text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
