"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { MessageCircle } from "lucide-react";
import { RecordCover } from "@/components/archive/RecordCover";
import { useSettings } from "@/lib/prefs";
import { acceptFollowUp, dismissFollowUp, followUpCandidates, followUpDays } from "@/lib/revisit";
import type { RewindRecord } from "@/lib/types";

function Row({ record }: { record: RewindRecord }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const liked = record.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point);
  const disliked = record.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => p.point);
  return (
    <li className="flex gap-4 rounded-[22px] bg-sheet p-4">
      <Link href={`/record/${record.id}`} className="w-14 shrink-0">
        <RecordCover record={record} compact showDraft={false} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-extrabold tracking-[-0.03em]">{record.title || "제목 없음"}</p>
        <p className="mt-1 text-[13px] font-medium text-ink-soft">
          {liked.length || disliked.length
            ? [liked.length ? `좋았던 점 ${liked.join(", ")}` : "", disliked.length ? `아쉬운 점 ${disliked.join(", ")}` : ""].filter(Boolean).join(" · ")
            : `${new Date(record.createdAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}에 남긴 1분 기록`}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              router.push(await acceptFollowUp(record));
            }}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-ink px-3 text-xs font-bold text-sheet disabled:opacity-60"
          >
            <MessageCircle size={13} aria-hidden /> 이야기해 볼게요
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => dismissFollowUp(record)}
            className="inline-flex h-8 items-center rounded-full border-[1.5px] border-ink/20 px-3 text-xs font-bold hover:border-ink"
          >
            괜찮아요
          </button>
        </div>
      </div>
    </li>
  );
}

/** 홈 "더 이야기해 볼까요?": 저장한 지 3일 지난 1분 기록 (3차 S1) */
export function FollowUpPrompts() {
  const settings = useSettings();
  const list = useLiveQuery(() => followUpCandidates(followUpDays(window.location.search)), []);
  if (!settings.followUpPromptEnabled || !list?.length) return null;
  return (
    <section className="flex flex-col gap-2 rounded-[24px] bg-lilac px-5 py-5" aria-label="더 이야기해 볼까요?">
      <h2 className="text-base font-extrabold">더 이야기해 볼까요?</h2>
      <p className="text-[13px] font-medium text-ink/70">며칠 전에 가볍게 남긴 기록이에요. 조금 더 이야기하면 분석 카드가 생겨요.</p>
      <ul className="mt-1 flex flex-col gap-2">
        {list.map((r) => (
          <Row key={r.id} record={r} />
        ))}
      </ul>
    </section>
  );
}
