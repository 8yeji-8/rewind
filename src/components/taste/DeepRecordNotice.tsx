"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { isAnalyzable } from "@/lib/links";
import { hideNotice, isNoticeHidden, useSettings } from "@/lib/prefs";
import type { RewindRecord } from "@/lib/types";

const KEY = "taste-deep-record";
const HIDE_DAYS = 7;
const MIN_SHARE = 0.2;

/** 1분 기록이 대부분일 때 취향 지도 위 안내 (3차 S4). 닫으면 7일 동안 숨겨요 */
export function DeepRecordNotice({ all }: { all: RewindRecord[] }) {
  const settings = useSettings();
  const used = all.filter(isAnalyzable);
  const rich = used.filter((r) => r.mode === "deep" || r.mode === "free").length;
  if (!used.length || rich / used.length >= MIN_SHARE || isNoticeHidden(settings, KEY)) return null;
  return (
    <div className="mb-6 flex items-center gap-3 rounded-[24px] bg-sky px-5 py-4" role="note">
      <p className="mr-auto text-[15px] font-bold">
        심층 기록을 하면 지도가 더 선명해져요
        <span className="mt-0.5 block text-xs font-medium text-ink/70">
          지금은 1분 기록이 대부분이에요. AI 인터뷰로 이유까지 남기면 숨은 경향을 더 잘 찾을 수 있어요.
        </span>
      </p>
      <Link href="/record/deep" className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-ink px-4 text-sm font-bold text-sheet">
        심층 기록 하러 가기 <ArrowRight size={14} aria-hidden />
      </Link>
      <button
        type="button"
        onClick={() => hideNotice(KEY, HIDE_DAYS)}
        aria-label="안내 닫기 (7일 동안 숨김)"
        title="7일 동안 숨겨요"
        className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-ink/10"
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  );
}
