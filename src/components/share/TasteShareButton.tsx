"use client";
// 취향 지도 "취향 페이지 공유" 버튼: 지금 고른 기간·종류의 취향을 공유 미리보기로 열어요
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui";
import { db } from "@/lib/db";
import { keywordId, recordsHash } from "@/lib/periodKeyword";
import { pickWorks, type TasteSource } from "@/lib/share";
import type { Taste } from "@/lib/taste";
import { ShareDialog } from "./ShareDialog";

export function TasteShareButton({ taste, fkey, periodKey, contentType, label }: { taste: Taste; fkey: string; periodKey: string; contentType: string; label: string }) {
  const [open, setOpen] = useState(false);
  const sentences = useLiveQuery(() => db.tasteSentences.get(fkey), [fkey]);
  const keyword = useLiveQuery(() => db.periodKeywords.get(keywordId(periodKey, contentType)), [periodKey, contentType]);
  const source: TasteSource = {
    periodLabel: contentType ? `${label} · ${contentType}` : label,
    liked: taste.liked.slice(0, 3).map((s) => ({ p: s.point, c: s.count })),
    disliked: taste.disliked[0] ? { p: taste.disliked[0].point, r: taste.disliked[0].reasons.slice(0, 2).map((r) => r.reason) } : undefined,
    emotions: taste.emotions.slice(0, 3).map((e) => e.emotion),
    sentences: (sentences?.sentences ?? []).map((s) => s.text).slice(0, 2),
    // 기록이 바뀐 뒤의 오래된 키워드는 담지 않아요
    keyword: keyword && keyword.recordsHash === recordsHash(taste.records) ? { w: keyword.word, s: keyword.sentence } : undefined,
    works: pickWorks(taste.records),
  };
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} icon={<Share2 size={14} aria-hidden />}>
        취향 페이지 공유
      </Button>
      {open && <ShareDialog open onClose={() => setOpen(false)} target={{ kind: "taste", source }} />}
    </>
  );
}
