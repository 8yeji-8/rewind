"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Inbox } from "lucide-react";
import { findIdea, putInDrawer } from "@/lib/ideas";
import { toast } from "@/lib/toast";
import type { IdeaOrigin, RewindRecord } from "@/lib/types";

type Props = {
  record: RewindRecord;
  origin: IdeaOrigin;
  /** 서랍에 들어갈 원문 (그대로 복사해요) */
  content: string;
  sourceField?: string;
  className?: string;
};

/** "서랍에 넣기" 작은 알약 버튼. 이미 들어 있으면 "서랍에 있어요"로 바뀌고 누르면 서랍에서 그 카드를 열어요 */
export function DrawerButton({ record, origin, content, sourceField, className = "" }: Props) {
  const existing = useLiveQuery(async () => (content.trim() ? ((await findIdea(record.id, origin, content)) ?? null) : null), [record.id, origin, content]);
  if (!content.trim() || existing === undefined) return null;
  const base = `inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition-colors ${className}`;
  if (existing) {
    return (
      <Link href={`/ideas?id=${existing.id}`} className={`${base} bg-ink/5 text-ink-soft hover:text-ink`} title="아이디어 서랍에서 보기">
        <Check size={13} aria-hidden /> 서랍에 있어요
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={async () => {
        await putInDrawer(record, origin, content, sourceField);
        toast("아이디어 서랍에 넣었어요.");
      }}
      className={`${base} border-[1.5px] border-ink/20 text-ink hover:border-ink`}
      title="이 문장을 그대로 아이디어 서랍에 넣어요"
    >
      <Inbox size={13} aria-hidden /> 서랍에 넣기
    </button>
  );
}
