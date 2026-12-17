"use client";

import { noteColorOfPoint, type PointDirection } from "@/lib/constants";
import { orderedPointsFor, reasonsFor, useChips } from "@/lib/chips";
import type { RecordPoint } from "@/lib/types";
import { ChipSelect } from "./ChipSelect";

type Props = {
  direction: PointDirection;
  contentType?: string;
  points: RecordPoint[];
  onChange: (points: RecordPoint[]) => void;
};

/**
 * 포인트 선택. 고른 방향에 맞는 영역만 보여 줍니다.
 * 방향을 바꿔도 이미 고른 포인트는 지우지 않고 숨겨진 영역에 그대로 둡니다.
 */
export function PointPicker({ direction, contentType, points, onChange }: Props) {
  const chips = useChips();
  const options = orderedPointsFor(chips, contentType);
  const liked = points.filter((p) => p.type === "liked");
  const disliked = points.filter((p) => p.type === "disliked");

  const setType = (type: "liked" | "disliked", labels: string[]) => {
    const others = points.filter((p) => p.type !== type);
    const prev = points.filter((p) => p.type === type);
    const next = labels.map((label) => prev.find((p) => p.point === label) ?? { point: label, type, confirmed: true });
    onChange([...others, ...next]);
  };

  const setReasons = (point: string, reasons: string[]) =>
    onChange(points.map((p) => (p.type === "disliked" && p.point === point ? { ...p, reasons } : p)));

  return (
    <div className="flex flex-col gap-6">
      {(direction === "liked" || direction === "both") && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">좋았던 포인트</h3>
          <ChipSelect
            options={options}
            selected={liked.map((p) => p.point)}
            onChange={(l) => setType("liked", l)}
            variant="liked"
            colorOf={noteColorOfPoint}
            customKind="point"
          />
        </div>
      )}

      {(direction === "disliked" || direction === "both") && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">아쉬웠던 포인트</h3>
          <ChipSelect
            options={options}
            selected={disliked.map((p) => p.point)}
            onChange={(l) => setType("disliked", l)}
            variant="disliked"
            customKind="point"
          />
          {disliked.length > 0 && (
            <div className="mt-4 flex flex-col gap-3 border-l-2 border-terracotta/40 pl-4">
              {disliked.map((p) => (
                <div key={p.point}>
                  <p className="mb-1.5 text-sm text-terracotta">{p.point}: 어떤 점이 아쉬웠나요?</p>
                  <ChipSelect
                    options={reasonsFor(chips, p.point)}
                    selected={p.reasons ?? []}
                    onChange={(r) => setReasons(p.point, r)}
                    customKind="reason"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
