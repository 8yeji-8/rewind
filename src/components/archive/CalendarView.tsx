"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui";
import { recordHref } from "@/lib/archive";
import type { RewindRecord } from "@/lib/types";
import { RecordCover } from "./RecordCover";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n: number) => String(n).padStart(2, "0");

/** 캘린더: 감상일 칸에 그날의 표지 썸네일 */
export function CalendarView({ records }: { records: RewindRecord[] }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });

  const first = new Date(ym.y, ym.m, 1);
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const byDate = new Map<string, RewindRecord[]>();
  for (const r of records) {
    if (!byDate.has(r.experiencedAt)) byDate.set(r.experiencedAt, []);
    byDate.get(r.experiencedAt)!.push(r);
  }
  const monthCount = records.filter((r) => r.experiencedAt.startsWith(`${ym.y}-${pad(ym.m + 1)}`)).length;
  const move = (d: number) => setYm(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => move(-1)} aria-label="이전 달">
          <ChevronLeft size={18} />
        </Button>
        <h3 className="w-36 text-center text-lg font-semibold">
          {ym.y}년 {ym.m + 1}월
        </h3>
        <Button variant="ghost" size="sm" onClick={() => move(1)} aria-label="다음 달">
          <ChevronRight size={18} />
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setYm({ y: now.getFullYear(), m: now.getMonth() })}>
          이번 달
        </Button>
        <span className="ml-auto text-sm text-ink-soft">이번 달 기록 {monthCount}개 · 감상일 기준</span>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-[4px] border border-line">
        {WEEK.map((w, i) => (
          <div key={w} className={`border-b border-line bg-paper py-2 text-center text-xs font-semibold ${i === 0 ? "text-terracotta" : "text-ink-soft"}`}>
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          const key = d ? `${ym.y}-${pad(ym.m + 1)}-${pad(d)}` : "";
          const list = d ? byDate.get(key) ?? [] : [];
          return (
            <div key={i} className={`min-h-28 border-line p-1.5 ${i % 7 ? "border-l" : ""} ${i >= 7 ? "border-t" : ""} ${d ? "bg-sheet" : "bg-paper/50"}`}>
              {d && (
                <>
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${key === todayKey ? "bg-navy text-sheet" : "text-ink-soft"}`}>{d}</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {list.slice(0, 3).map((r) => (
                      <Link key={r.id} href={recordHref(r)} title={r.title} className="block w-9 transition-transform hover:-translate-y-0.5">
                        <RecordCover record={r} showDraft={false} compact />
                      </Link>
                    ))}
                    {list.length > 3 && <span className="self-end text-xs text-ink-soft">+{list.length - 3}</span>}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
