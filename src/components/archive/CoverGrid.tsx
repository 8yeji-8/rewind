"use client";

import Link from "next/link";
import { recordHref } from "@/lib/archive";
import type { RewindRecord } from "@/lib/types";
import { RecordCover } from "./RecordCover";

function formatDate(d: string) {
  const [y, m, day] = d.split("-");
  return `${y}. ${Number(m)}. ${Number(day)}.`;
}

/** 표지 진열장: 한 줄에 6개 (좁은 화면은 5개) */
export function CoverGrid({ records }: { records: RewindRecord[] }) {
  return (
    <ul className="grid grid-cols-5 gap-x-5 gap-y-8 xl:grid-cols-6">
      {records.map((r) => (
        <li key={r.id}>
          <Link href={recordHref(r)} className="group block">
            <RecordCover record={r} className="transition-transform group-hover:-translate-y-1" />
            <p className="mt-2.5 truncate text-[15px] font-semibold text-ink group-hover:text-navy">{r.title || "제목 없음"}</p>
            <p className="mt-0.5 truncate text-xs text-ink-soft">
              {r.contentType ?? "기타"} · {formatDate(r.experiencedAt)}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
