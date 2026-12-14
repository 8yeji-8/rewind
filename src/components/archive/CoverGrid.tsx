"use client";

import Link from "next/link";
import { recordHref } from "@/lib/archive";
import { hashText } from "@/lib/card";
import { useCoverTheme } from "@/lib/coverColor";
import type { RewindRecord } from "@/lib/types";
import { RecordCover } from "./RecordCover";

function formatDate(d: string) {
  const [y, m, day] = d.split("-");
  return `${y}.${m}.${day}`;
}

/** 기록마다 정해지는 살짝 비뚤어진 각도와 높이 (매번 같은 값) */
function wobble(id: string) {
  const n = parseInt(hashText(id), 36);
  return { rotate: ((n % 9) - 4) * 0.5, y: ((Math.floor(n / 9) % 5) - 2) * 3 };
}

/** 표지 카드 한 장: 표지 사진의 메인 컬러가 카드 바탕이 돼요. 분야, 날짜, 제목만 */
function CoverCard({ record }: { record: RewindRecord }) {
  const { theme } = useCoverTheme(record.coverImageId, record.contentType);
  const w = wobble(record.id);
  return (
    <Link
      href={recordHref(record)}
      className="group block rounded-[22px] p-[9px] pb-3.5 shadow-paper transition-transform duration-200 [transform:translateY(var(--y))_rotate(var(--r))] hover:[transform:translateY(-6px)_rotate(0deg)]"
      style={{ backgroundColor: theme.bg, color: theme.ink, "--y": `${w.y}px`, "--r": `${w.rotate}deg` } as React.CSSProperties}
    >
      <RecordCover record={record} />
      <div className="mt-2.5 flex items-center justify-between px-1 text-xs font-bold">
        <span className="truncate">{record.contentType ?? "기타"}</span>
        <span className="shrink-0">{formatDate(record.experiencedAt)}</span>
      </div>
      <p className="mt-1 line-clamp-2 min-h-[2.4em] px-1 text-[17px] font-black leading-[1.2] tracking-[-0.03em]">{record.title || "제목 없음"}</p>
    </Link>
  );
}

/** 표지 진열장: 한 줄에 5개 (넓은 화면은 6개). 카드마다 살짝 비뚤게 */
export function CoverGrid({ records }: { records: RewindRecord[] }) {
  return (
    <ul className="grid grid-cols-5 gap-x-6 gap-y-9 xl:grid-cols-6">
      {records.map((r) => (
        <li key={r.id}>
          <CoverCard record={r} />
        </li>
      ))}
    </ul>
  );
}
