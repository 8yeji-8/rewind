"use client";

import { watchOptions } from "@/lib/constants";
import { useChips } from "@/lib/chips";
import type { RewindRecord, WatchStatus } from "@/lib/types";
import { ChipSelect } from "./ChipSelect";
import { CoverInput } from "./CoverInput";
import { Field, inputClass } from "./Field";
import { PhotosInput } from "./PhotosInput";

type Props = {
  record: RewindRecord;
  patch: (p: Partial<RewindRecord>) => void;
  onError: (message: string) => void;
  /** 자유 기록처럼 제목 칸이 따로 있으면 숨김 */
  hideTitle?: boolean;
  /** 자유 기록처럼 사진을 본문 블록에서 받으면 숨김 */
  hidePhotos?: boolean;
  /** 링크 칸으로 바로 이동할 때 쓰는 id */
  linkInputId?: string;
};

/** 모든 기록 모드에서 같이 쓰는 콘텐츠 정보 입력 영역 (지시서 6.1) */
export function ContentInfoSection({ record, patch, onError, hideTitle, hidePhotos, linkInputId }: Props) {
  const chips = useChips();
  return (
    <div className="flex flex-col gap-7">
      {!hideTitle && (
        <Field label="콘텐츠 이름" hint="이것만 적어도 저장할 수 있어요">
          <input
            value={record.title}
            onChange={(e) => patch({ title: e.target.value })}
            placeholder="책, 영화, 노래, 전시 등 무엇이든 좋아요"
            className={`${inputClass} h-12 text-lg font-semibold`}
          />
        </Field>
      )}

      <Field label="콘텐츠 종류" optional hint="고르지 않으면 '기타'로 저장돼요">
        <ChipSelect
          options={chips.contentTypes}
          selected={record.contentType ? [record.contentType] : []}
          onChange={(s) => {
            // 새 종류에 없는 감상 상태(예: 전시의 "하차")면 다녀옴·봤음 쪽으로 맞춰요
            const allowed = watchOptions(s[0]).some((o) => o.value === record.watchStatus);
            patch(allowed ? { contentType: s[0] } : { contentType: s[0], watchStatus: "done", droppedAt: undefined });
          }}
          single
          customKind="contentType"
        />
      </Field>

      <div className="grid grid-cols-[1fr_200px] gap-6">
        <Field label="제작자" optional>
          <input
            value={record.creator ?? ""}
            onChange={(e) => patch({ creator: e.target.value || undefined })}
            placeholder="작가, 감독, 아티스트, 브랜드 등"
            className={inputClass}
          />
        </Field>
        <Field label="감상일">
          <input type="date" value={record.experiencedAt} onChange={(e) => patch({ experiencedAt: e.target.value })} className={inputClass} />
        </Field>
      </div>

      <Field label="감상 상태">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-line bg-sheet p-0.5">
            {watchOptions(record.contentType).map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => patch({ watchStatus: s.value as WatchStatus })}
                className={`h-9 rounded-full px-4 text-sm ${record.watchStatus === s.value ? "bg-navy text-sheet" : "text-ink-soft hover:text-ink"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          {record.watchStatus === "dropped" && (
            <input
              value={record.droppedAt ?? ""}
              onChange={(e) => patch({ droppedAt: e.target.value || undefined })}
              placeholder="어디까지 봤나요? (회차, 페이지, 시간 등)"
              className={`${inputClass} w-72`}
            />
          )}
        </div>
      </Field>

      <Field label="표지 이미지" optional>
        <CoverInput record={record} patch={patch} onError={onError} linkInputId={linkInputId} />
      </Field>

      {!hidePhotos && (
        <Field label="첨부 사진" optional hint="책 문장, 전시 사진, 티켓 등 여러 장 넣을 수 있어요">
          <PhotosInput ids={record.photoIds} onChange={(photoIds) => patch({ photoIds })} onError={onError} />
        </Field>
      )}
    </div>
  );
}
