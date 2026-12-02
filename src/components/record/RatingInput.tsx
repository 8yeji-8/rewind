"use client";

import { Star } from "lucide-react";

/** 별점 0.5 단위. 별의 왼쪽 반을 누르면 0.5, 오른쪽 반은 1. 같은 점수를 다시 누르면 지워집니다 */
export function RatingInput({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  const v = value ?? 0;
  return (
    <div className="flex items-center gap-3">
      <div className="flex" role="group" aria-label="별점">
        {[1, 2, 3, 4, 5].map((n) => {
          const fill = v >= n ? 1 : v >= n - 0.5 ? 0.5 : 0;
          return (
            <span key={n} className="relative h-8 w-8">
              <Star size={28} strokeWidth={1.5} className="absolute left-0.5 top-0.5 text-line" aria-hidden />
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star size={28} strokeWidth={1.5} className="absolute left-0.5 top-0.5 fill-olive text-olive" aria-hidden />
              </span>
              {[n - 0.5, n].map((score, i) => (
                <button
                  key={score}
                  type="button"
                  aria-label={`${score}점`}
                  onClick={() => onChange(v === score ? undefined : score)}
                  className={`absolute top-0 h-full w-1/2 ${i === 0 ? "left-0" : "right-0"}`}
                />
              ))}
            </span>
          );
        })}
      </div>
      <span className="w-16 text-sm text-ink-soft">{value ? `${value.toFixed(1)}점` : "별점 없음"}</span>
    </div>
  );
}
