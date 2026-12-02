"use client";

import { AutoCover, MaskingTape } from "@/components/ui";
import { CONTENT_TYPE_COLORS, NOTE_COLORS, type ContentType } from "@/lib/constants";
import { useImageUrl } from "@/lib/useImageUrl";
import type { RewindRecord } from "@/lib/types";

/** 기록 표지: 올린 이미지가 있으면 이미지, 없으면 자동 생성 표지. 작성 중이면 라벨 테이프 */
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
    const bg = NOTE_COLORS[CONTENT_TYPE_COLORS[record.contentType as ContentType] ?? "blue"];
    return (
      <div
        className={`flex aspect-[3/4] w-full items-center justify-center rounded-[3px] border border-ink/10 text-xs font-bold text-ink/70 ${className}`}
        style={{ backgroundColor: bg }}
      >
        {(record.title || "?").slice(0, 1)}
      </div>
    );
  }
  return (
    <div className={`relative ${className}`}>
      {showDraft && record.status === "draft" && (
        <MaskingTape label="작성 중" color="pink" rotate={-5} width={64} className="absolute -top-2.5 left-2 z-10" />
      )}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover shadow-paper" />
      ) : (
        <AutoCover title={record.title} contentType={record.contentType} creator={record.creator} />
      )}
    </div>
  );
}
