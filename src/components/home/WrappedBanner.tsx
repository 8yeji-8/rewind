"use client";
// 3차 D: 12월 1일부터 홈 맨 위에 "올해의 Re:wind가 준비됐어요" (닫으면 그해에는 다시 안 보여요)
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { hideNotice, isNoticeHidden, useSettings } from "@/lib/prefs";
import { todayKst } from "@/lib/taste";
import { WRAPPED_MIN_RECORDS, wrappedRecords } from "@/lib/wrapped";
import type { RewindRecord } from "@/lib/types";

export function WrappedBanner({ records }: { records: RewindRecord[] }) {
  const settings = useSettings();
  const today = todayKst();
  const year = today.slice(0, 4);
  const key = `wrapped-banner:${year}`;
  if (today.slice(5, 7) !== "12" || isNoticeHidden(settings, key)) return null;
  if (wrappedRecords(records, year).length < WRAPPED_MIN_RECORDS) return null;
  return (
    <div className="relative col-span-2 flex items-center gap-5 rounded-[28px] bg-ink py-5 pl-8 pr-5 text-sheet">
      <div className="mr-auto min-w-0">
        <p className="text-xs font-bold text-lime">{year}년 결산</p>
        <p className="mt-1 text-[24px] font-black tracking-[-0.04em]">올해의 Re:wind가 준비됐어요</p>
      </div>
      <Link href={`/wrapped?year=${year}`} className="group flex items-center gap-3 rounded-full bg-lime py-2 pl-5 pr-2 text-[15px] font-extrabold text-ink">
        돌아보기
        <span className="flex size-8 items-center justify-center rounded-full bg-ink text-sheet"><ArrowRight size={15} aria-hidden /></span>
      </Link>
      <button type="button" aria-label="결산 안내 닫기" onClick={() => hideNotice(key, 45)} className="rounded-full p-1.5 text-sheet/60 hover:bg-sheet/10 hover:text-sheet">
        <X size={18} aria-hidden />
      </button>
    </div>
  );
}
