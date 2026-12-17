"use client";

import Link from "next/link";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Repeat2, Star } from "lucide-react";
import { db } from "@/lib/db";
import { josa } from "@/lib/josa";
import { compareRevisit, keepSeparate, linkRevisit, previousSameWork, revisitGroup } from "@/lib/revisit";
import type { RewindRecord } from "@/lib/types";

/** 저장한 뒤 같은 작품의 이전 기록이 있으면 묻기 (3차 S2) */
export function RevisitAsk({ record }: { record: RewindRecord }) {
  const prev = useLiveQuery(
    async () => (record.status === "done" && !record.revisitDecision ? (await previousSameWork(record)) ?? null : null),
    [record.id, record.status, record.revisitDecision, record.title, record.contentType, record.experiencedAt],
  );
  const [busy, setBusy] = useState(false);
  if (!prev) return null;
  const name = prev.title;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-[24px] bg-lilac px-5 py-4" role="status">
      <Repeat2 size={18} aria-hidden className="shrink-0" />
      <p className="mr-auto min-w-0 text-[15px] font-bold">
        이전에 기록한 {josa(name, "이", "가")} 있어요. 다시 본 기록으로 이을까요?
        <span className="ml-2 text-xs font-medium text-ink/70">{prev.experiencedAt}</span>
      </p>
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await linkRevisit(record, prev);
          }}
          className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-sm font-bold text-sheet disabled:opacity-60"
        >
          이을게요
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => keepSeparate(record)}
          className="inline-flex h-9 items-center rounded-full border-[1.5px] border-ink/30 px-4 text-sm font-bold hover:border-ink"
        >
          따로 둘게요
        </button>
      </div>
    </div>
  );
}

function Side({ record, label }: { record: RewindRecord; label: string }) {
  const liked = record.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point);
  const disliked = record.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => p.point);
  return (
    <div className="min-w-0 rounded-[20px] bg-sheet px-4 py-4">
      <p className="text-[11px] font-bold text-ink-soft">{label}</p>
      <p className="mt-1 font-[family-name:var(--font-num)] text-lg font-black tracking-[-0.03em]">{record.experiencedAt}</p>
      <p className="mt-1 flex items-center gap-1 text-sm font-bold">
        <Star size={14} aria-hidden className={record.rating ? "fill-ink" : ""} /> {record.rating ? record.rating.toFixed(1) : "별점 없음"}
      </p>
      <dl className="mt-3 flex flex-col gap-1.5 text-sm">
        <div>
          <dt className="text-[11px] font-bold text-ink-soft">좋았던 점</dt>
          <dd>{liked.join(", ") || "-"}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold text-ink-soft">아쉬운 점</dt>
          <dd>{disliked.join(", ") || "-"}</dd>
        </div>
      </dl>
    </div>
  );
}

/** 상세 화면 "이전 기록": 바로 이전 기록과 나란히 비교 + 같은 작품 기록 전체 (3차 S2) */
export function RevisitSection({ record }: { record: RewindRecord }) {
  const data = useLiveQuery(async () => {
    if (!record.revisitGroupId) return null;
    const group = await revisitGroup(record);
    const prev = record.revisitOf ? await db.records.get(record.revisitOf) : undefined;
    return { group, prev };
  }, [record.id, record.revisitGroupId, record.revisitOf, record.updatedAt]);
  if (!data || data.group.length < 2) return null;
  const { group, prev } = data;
  const lines = prev ? compareRevisit(prev, record) : [];
  return (
    <section className="mb-8 rounded-[28px] bg-lilac/60 px-6 py-6" aria-label="이전 기록">
      <h2 className="text-lg font-extrabold tracking-tight">{prev ? "이전 기록" : "다시 본 기록"}</h2>
      <p className="mt-1 text-xs font-medium text-ink-soft">같은 작품을 {group.length}번 기록했어요. 시간순으로 이어져 있어요.</p>
      {prev && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href={`/record/${prev.id}`} className="block hover:opacity-90">
              <Side record={prev} label="이전 기록" />
            </Link>
            <Side record={record} label="이번 기록" />
          </div>
          {lines.length > 0 && (
            <ul className="mt-4 flex flex-col gap-1 text-[15px] font-semibold leading-relaxed">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
        </>
      )}
      <ol className="mt-4 flex flex-wrap gap-1.5">
        {group.map((r, i) => (
          <li key={r.id}>
            {r.id === record.id ? (
              <span className="inline-flex h-8 items-center rounded-full bg-ink px-3 text-xs font-bold text-sheet">
                {i + 1}번째 · {r.experiencedAt} (지금 기록)
              </span>
            ) : (
              <Link href={`/record/${r.id}`} className="inline-flex h-8 items-center rounded-full border-[1.5px] border-ink/30 px-3 text-xs font-bold hover:border-ink">
                {i + 1}번째 · {r.experiencedAt}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
