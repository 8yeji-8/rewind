"use client";

import { useEffect } from "react";
import { useChips } from "@/lib/chips";
import { groupBy } from "@/lib/archive";
import { josa } from "@/lib/josa";
import type { RewindRecord } from "@/lib/types";
import { CoverGrid } from "./CoverGrid";
import { Section } from "./Section";

type Props = {
  records: RewindRecord[];
  type: "liked" | "disliked";
  onTypeChange: (t: "liked" | "disliked") => void;
  /** 이 포인트 구역으로 바로 이동 (취향 지도에서 넘어올 때) */
  focusPoint?: string;
};

/** 포인트별: "가사가 좋았던 기록" 같은 구역. 좋았던/아쉬웠던 전환 */
export function PointView({ records, type, onTypeChange, focusPoint }: Props) {
  const chips = useChips();
  const groups = groupBy(
    records,
    (r) => [...new Set(r.points.filter((p) => p.type === type).map((p) => p.point))],
    chips.points.map((p) => p.label),
  );

  useEffect(() => {
    if (focusPoint) document.getElementById(`point-${focusPoint}`)?.scrollIntoView({ behavior: "smooth" });
  }, [focusPoint, type]);

  return (
    <div>
      <div className="mb-8 inline-flex rounded-2xl border border-line bg-paper p-1">
        {(["liked", "disliked"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onTypeChange(t)}
            aria-pressed={type === t}
            className={`h-9 rounded-full px-4 text-sm font-medium ${
              type === t ? (t === "liked" ? "bg-navy text-sheet" : "bg-terracotta text-sheet") : "text-ink-soft hover:text-ink"
            }`}
          >
            {t === "liked" ? "좋았던 포인트" : "아쉬웠던 포인트"}
          </button>
        ))}
      </div>
      {groups.length === 0 ? (
        <p className="py-10 text-center text-ink-soft">{type === "liked" ? "좋았던" : "아쉬웠던"} 포인트를 고른 기록이 아직 없어요.</p>
      ) : (
        <div className="flex flex-col gap-10">
          {groups.map((g) => (
            <Section
              key={g.key}
              id={`point-${g.key}`}
              title={
                <span className={focusPoint === g.key ? "rounded bg-note-yellow px-1" : ""}>
                  {josa(g.key, "이", "가")} {type === "liked" ? "좋았던" : "아쉬웠던"} 기록
                </span>
              }
              count={g.items.length}
            >
              <CoverGrid records={g.items} />
            </Section>
          ))}
        </div>
      )}
    </div>
  );
}
