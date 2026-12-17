"use client";

import { AutoCover } from "@/components/ui";
import { contentTheme } from "@/lib/constants";
import { useImageUrl } from "@/lib/useImageUrl";
import type { RewindRecord } from "@/lib/types";

/** 기록 표지: 올린 이미지가 있으면 이미지, 없으면 자동 생성 표지. 작성 중이면 작은 알약 표시 */
export function RecordCover({
  record,
  showDraft = true,
  compact = false,
  className = "",
}: {
  record: RewindRecord;
  showDraft?: boolean;
  /** 아주 작은 썸네일 (캘린더 등): 자동 표지는 색과 첫 글자만 */
  compact?: boolean;
  className?: string;
}) {
  const url = useImageUrl(record.coverImageId);
  if (compact && !url) {
    const { bg, ink } = contentTheme(record.contentType);
    return (
      <div
        className={`flex aspect-[4/5] w-full items-center justify-center rounded-[8px] text-xs font-black ${className}`}
        style={{ backgroundColor: bg, color: ink }}
      >
        {(record.title || "?").slice(0, 1)}
      </div>
    );
  }
  return (
    <div className={`relative ${className}`}>
      {showDraft && record.status === "draft" && (
        <span className="absolute left-2 top-2 z-10 inline-flex h-6 items-center rounded-full bg-ink px-2.5 text-[11px] font-bold text-sheet">작성 중</span>
      )}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className={`aspect-[4/5] w-full object-cover ${compact ? "rounded-[8px]" : "rounded-[15px]"}`} />
      ) : (
        <AutoCover title={record.title} contentType={record.contentType} creator={record.creator} />
      )}
    </div>
  );
}
