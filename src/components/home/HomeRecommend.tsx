"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Sparkles } from "lucide-react";
import { latestBatch } from "@/lib/recommend";

/** 홈의 작은 추천 칸: 최근 받은 추천 1~2개, 받은 적이 없으면 안내만 (3차 B) */
export function HomeRecommend() {
  const items = useLiveQuery(async () => (await latestBatch()).slice(0, 2), []);
  if (!items) return null;
  return (
    <Link href="/taste-map?tab=recommend" className="flex flex-col gap-2 rounded-[24px] bg-sky px-5 py-4">
      <span className="inline-flex items-center gap-1 text-xs font-bold">
        <Sparkles size={13} aria-hidden /> 내 기록으로 받은 추천
      </span>
      {items.length ? (
        <ul className="flex flex-col gap-1">
          {items.map((r) => (
            <li key={r.id} className="truncate text-base font-extrabold tracking-[-0.02em]">
              {r.title} <span className="text-xs font-bold text-ink/60">{r.contentType}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base font-extrabold leading-snug tracking-[-0.02em]">기록이 쌓였다면, 웹에서 확인한 작품을 추천 받아 보세요.</p>
      )}
      <span className="text-xs font-bold underline underline-offset-4">{items.length ? "추천 모두 보기" : "추천 받기"}</span>
    </Link>
  );
}
