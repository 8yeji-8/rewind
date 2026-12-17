"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Search, X } from "lucide-react";
import { IndexTabs, PageHeader } from "@/components/ui";
import { CalendarView } from "@/components/archive/CalendarView";
import { ContentTypeView } from "@/components/archive/ContentTypeView";
import { CoverGrid } from "@/components/archive/CoverGrid";
import { EmptyShelf } from "@/components/archive/EmptyShelf";
import { FolderView } from "@/components/archive/FolderView";
import { PointView } from "@/components/archive/PointView";
import { inputClass } from "@/components/record/Field";
import { WATCH_STATUSES } from "@/lib/constants";
import { useChips } from "@/lib/chips";
import { EMPTY_FILTER, MODE_LABELS, SORTS, applyFilter, applySort, type ArchiveFilter, type SortKey } from "@/lib/archive";
import { db } from "@/lib/db";

const VIEWS = [
  { value: "all", label: "전체" },
  { value: "type", label: "콘텐츠별" },
  { value: "point", label: "포인트별" },
  { value: "folder", label: "내 폴더" },
  { value: "calendar", label: "캘린더" },
];

const selectClass = "h-10 rounded-full border-[1.5px] border-transparent bg-sheet px-4 text-sm font-semibold text-ink focus:border-ink focus:outline-none";

function ArchiveContent() {
  const router = useRouter();
  const chips = useChips();
  const params = useSearchParams();
  const view = params.get("view") ?? "all";
  const pointType = params.get("type") === "disliked" ? "disliked" : "liked";

  const records = useLiveQuery(() => db.records.toArray(), []);
  const [filter, setFilter] = useState<ArchiveFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<SortKey>("latest");

  const setParams = (next: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === undefined) sp.delete(k);
      else sp.set(k, v);
    }
    router.replace(`/archive?${sp.toString()}`, { scroll: false });
  };

  const visible = useMemo(() => (records ? applySort(applyFilter(records, filter), sort) : []), [records, filter, sort]);

  if (!records) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const doneCount = records.filter((r) => r.status === "done").length;
  const draftCount = records.length - doneCount;
  const emotionOptions = [...new Set([...chips.emotions, ...records.flatMap((r) => r.emotions)])];
  const filtering = JSON.stringify(filter) !== JSON.stringify(EMPTY_FILTER);
  const patch = (p: Partial<ArchiveFilter>) => setFilter((f) => ({ ...f, ...p }));

  return (
    <>
      <PageHeader
        title="아카이브"
        description={
          records.length
            ? `기록 ${doneCount}개${draftCount ? `, 쓰는 중 ${draftCount}개` : ""}`
            : "지금까지 남긴 기록을 표지로 모아 볼 수 있어요."
        }
      />

      {records.length === 0 ? (
        <EmptyShelf />
      ) : (
        <>
          {/* 검색·필터·정렬 */}
          <div className="mb-8 flex flex-wrap items-center gap-2">
            <div className="relative w-72">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
              <input
                value={filter.query}
                onChange={(e) => patch({ query: e.target.value })}
                placeholder="제목, 제작자, 본문, 인용 메모 검색"
                aria-label="검색"
                className={`${inputClass} !h-10 !rounded-full pl-10 text-sm`}
              />
            </div>
            <select aria-label="감상 상태" value={filter.watchStatus} onChange={(e) => patch({ watchStatus: e.target.value as ArchiveFilter["watchStatus"] })} className={selectClass}>
              <option value="">감상 상태 전체</option>
              {WATCH_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select aria-label="감정" value={filter.emotion} onChange={(e) => patch({ emotion: e.target.value })} className={selectClass}>
              <option value="">감정 전체</option>
              {emotionOptions.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
            <select aria-label="기록 모드" value={filter.mode} onChange={(e) => patch({ mode: e.target.value as ArchiveFilter["mode"] })} className={selectClass}>
              <option value="">기록 모드 전체</option>
              {Object.entries(MODE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-sheet px-4 text-sm font-semibold">
              <input type="checkbox" checked={filter.draftOnly} onChange={(e) => patch({ draftOnly: e.target.checked })} className="accent-ink" />
              작성 중만 보기
            </label>
            {filtering && (
              <button type="button" onClick={() => setFilter(EMPTY_FILTER)} className="inline-flex h-10 items-center gap-1 px-2 text-sm font-semibold text-ink-soft hover:text-ink">
                <X size={14} aria-hidden /> 조건 지우기
              </button>
            )}
            <select aria-label="정렬" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`${selectClass} ml-auto`}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <IndexTabs tabs={VIEWS} value={view} onChange={(v) => setParams({ view: v, folder: undefined, point: undefined, type: undefined })}>
            {filtering && view !== "folder" && <p className="mb-6 text-sm text-ink-soft">조건에 맞는 기록 {visible.length}개</p>}
            {visible.length === 0 && view !== "folder" ? (
              <p className="py-12 text-center text-ink-soft">조건에 맞는 기록이 없어요.</p>
            ) : view === "type" ? (
              <ContentTypeView records={visible} />
            ) : view === "point" ? (
              <PointView records={visible} type={pointType} onTypeChange={(t) => setParams({ type: t, point: undefined })} focusPoint={params.get("point") ?? undefined} />
            ) : view === "folder" ? (
              <FolderView records={visible} allRecords={records} folderId={params.get("folder") ?? undefined} />
            ) : view === "calendar" ? (
              <CalendarView records={visible} />
            ) : (
              <CoverGrid records={visible} />
            )}
          </IndexTabs>
        </>
      )}
    </>
  );
}

export default function ArchivePage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">불러오는 중이에요…</p>}>
      <ArchiveContent />
    </Suspense>
  );
}
