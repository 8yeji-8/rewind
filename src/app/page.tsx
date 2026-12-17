"use client";

import Link from "next/link";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, Sparkles } from "lucide-react";
import { MODE_LABELS, recordHref } from "@/lib/archive";
import { useCoverTheme } from "@/lib/coverColor";
import { db } from "@/lib/db";
import { loadSamples } from "@/lib/sampleData";
import { FollowUpPrompts } from "@/components/home/FollowUpPrompts";
import { HomeRecommend } from "@/components/home/HomeRecommend";
import { WrappedBanner } from "@/components/home/WrappedBanner";
import type { RewindRecord } from "@/lib/types";

const MODES = [
  { href: "/record/quick", label: "1분 기록", tags: ["가볍게", "한 화면"], desc: "이름만 적어도 저장돼요", bg: "bg-lime", fg: "text-ink", btn: "bg-ink text-sheet", border: "border-ink" },
  { href: "/record/deep", label: "심층 기록", tags: ["질문에 답하기", "AI 인터뷰"], desc: "질문에 하나씩 답하며 깊게 남겨요", bg: "bg-cobalt", fg: "text-sheet", btn: "bg-sheet text-ink", border: "border-sheet" },
  { href: "/record/free", label: "자유 기록", tags: ["빈 페이지"], desc: "하고 싶은 말을 자유롭게 써요", bg: "bg-orange", fg: "text-ink", btn: "bg-ink text-sheet", border: "border-ink" },
];

function Circle({ className = "" }: { className?: string }) {
  return (
    <span className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 ${className}`}>
      <ArrowRight size={18} strokeWidth={2.2} aria-hidden />
    </span>
  );
}

/** 최근 기록 한 줄: 달력 앱처럼 날짜 숫자를 크게, 색 카드를 겹쳐 쌓아요 */
/** 기록이 하나도 없을 때: 샘플 기록으로 둘러보기 (처음 여는 분, 과제 확인용) */
function SampleTour() {
  const [busy, setBusy] = useState(false);
  return (
    <section className="flex flex-col gap-5 rounded-[32px] bg-ink px-8 py-9 text-sheet">
      <span className="inline-flex h-[26px] w-fit items-center gap-1 rounded-full border-[1.5px] border-sheet px-2.5 text-xs font-bold">
        <Sparkles size={13} aria-hidden /> 처음이신가요?
      </span>
      <p className="text-[34px] font-black leading-[1.1] tracking-[-0.04em]">
        샘플 기록으로
        <br />
        먼저 둘러보세요
      </p>
      <p className="text-[15px] font-medium leading-relaxed text-sheet/75">
        개발자가 직접 남긴 실제 기록 18개를 불러와 분석 카드, 세상의 평가, 취향 지도, AI 추천, 아이디어 서랍을 바로 볼 수 있어요. 직접 쓴 기록과 함께 둘 수 있고, 마이페이지에서 언제든 지울 수 있어요.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await loadSamples();
          } finally {
            setBusy(false);
          }
        }}
        className="group flex items-center justify-between rounded-full bg-lime py-3 pl-7 pr-3 text-left text-[20px] font-extrabold tracking-[-0.03em] text-ink disabled:opacity-60"
      >
        {busy ? "불러오는 중…" : "샘플 기록으로 둘러보기"}
        <Circle className="bg-ink text-sheet" />
      </button>
      <ol className="flex flex-col gap-1 text-sm font-medium text-sheet/75">
        <li>둘러보는 순서: 홈 → 기록 하나 열기 → 분석 카드 → 취향 지도 → 아이디어 서랍</li>
      </ol>
    </section>
  );
}

function StackRow({ record, first }: { record: RewindRecord; first: boolean }) {
  const { theme } = useCoverTheme(record.coverImageId, record.contentType);
  const [, m, d] = record.experiencedAt.split("-");
  return (
    <Link
      href={recordHref(record)}
      className={`relative grid grid-cols-[52px_minmax(0,1fr)_auto] items-start gap-3 rounded-[22px] px-5 pb-8 pt-3.5 transition-transform hover:-translate-y-1 ${first ? "" : "-mt-6"}`}
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <span className="leading-none">
        <span className="block font-[family-name:var(--font-num)] text-[28px] font-black tracking-[-0.04em]">{d}</span>
        <span className="mt-1 block text-xs font-bold">{Number(m)}월</span>
      </span>
      <span className="truncate pt-1 text-base font-extrabold tracking-[-0.03em]">{record.title || "제목 없음"}</span>
      <span className="mt-0.5 inline-flex h-[26px] items-center rounded-full border-[1.5px] border-current px-2.5 text-xs font-bold">{record.contentType ?? "기타"}</span>
    </Link>
  );
}

export default function HomePage() {
  const records = useLiveQuery(() => db.records.orderBy("updatedAt").reverse().toArray(), []);
  // 아직 답하지 않은 생각 씨앗 하나 (가장 최근 카드)
  const seed = useLiveQuery(async () => {
    const cards = await db.cards.toArray();
    const open = cards.filter((c) => c.thoughtSeed && !c.thoughtSeed.answer).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    for (const c of open) {
      const r = await db.records.get(c.recordId);
      if (r) return { card: c, record: r };
    }
    return null;
  }, []);

  if (!records) return <p className="text-ink-soft">불러오는 중이에요…</p>;
  const drafts = records.filter((r) => r.status === "draft").slice(0, 2);
  const recent = records
    .filter((r) => r.status === "done")
    .sort((a, b) => b.experiencedAt.localeCompare(a.experiencedAt) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  const first = records.length === 0;

  return (
    <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-10">
      <WrappedBanner records={records} />
      <section>
        <h1 className="text-[56px] font-black leading-[1.02] tracking-[-0.05em]">
          오늘은 무엇을
          <br />
          기록할까요?
        </h1>
        <p className="mt-4 text-[15px] font-medium text-ink-soft">
          {first ? "첫 기록을 남겨 볼까요? 편한 방식 하나를 골라 시작해 보세요." : "편한 방식으로 시작해 보세요. 모든 칸은 건너뛰어도 돼요."}
        </p>

        <div className="mt-8 flex flex-col gap-2">
          {MODES.map((m) => (
            <Link key={m.href} href={m.href} className={`group flex items-center gap-4 rounded-[28px] py-6 pl-7 pr-5 ${m.bg} ${m.fg}`}>
              <div className="min-w-0 flex-1">
                <p className="text-[24px] font-extrabold leading-tight tracking-[-0.035em]">{m.label}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {m.tags.map((t) => (
                    <span key={t} className={`inline-flex h-[26px] items-center rounded-full border-[1.5px] px-2.5 text-xs font-bold ${m.border}`}>
                      {t}
                    </span>
                  ))}
                  <span className="ml-1 text-[13px] font-medium opacity-85">{m.desc}</span>
                </div>
              </div>
              <Circle className={m.btn} />
            </Link>
          ))}
        </div>
      </section>

      {first && <SampleTour />}

      {!first && (
        <section className="flex flex-col gap-4">
          {drafts.length > 0 && (
            <>
              <h2 className="text-base font-extrabold">이어서 쓰기</h2>
              {drafts.map((r) => (
                <Link key={r.id} href={recordHref(r)} className="group flex flex-col gap-3.5 rounded-[24px] bg-sheet px-5 py-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-[26px] items-center rounded-full border-[1.5px] border-ink px-2.5 text-xs font-bold">{MODE_LABELS[r.mode]}</span>
                    <span className="text-[13px] font-semibold text-ink-soft">
                      {new Date(r.createdAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}부터
                    </span>
                  </div>
                  <p className="truncate text-xl font-extrabold tracking-[-0.035em]">{r.title || "제목 없음"}</p>
                  <div className="flex items-center justify-between border-t border-ink/10 pt-3 text-sm font-bold">
                    이어서 쓰기
                    <span className="flex size-9 items-center justify-center rounded-full bg-ink text-sheet">
                      <ArrowRight size={16} aria-hidden />
                    </span>
                  </div>
                </Link>
              ))}
            </>
          )}

          <FollowUpPrompts />

          {seed && (
            <Link href={`/record/${seed.record.id}`} className="flex flex-col gap-2 rounded-[24px] bg-forest px-5 py-4 text-mint">
              <span className="text-xs font-bold">생각 씨앗, {seed.record.title}</span>
              <p className="text-base font-extrabold leading-snug tracking-[-0.02em]">{seed.card.thoughtSeed!.question}</p>
              <span className="text-xs font-bold underline underline-offset-4">카드에서 답하기</span>
            </Link>
          )}

          <HomeRecommend />

          <div className="mt-4 flex items-baseline justify-between">
            <h2 className="text-base font-extrabold">최근 기록</h2>
            <Link href="/archive" className="text-[13px] font-bold underline-offset-4 hover:underline">
              아카이브 전체 보기
            </Link>
          </div>
          {recent.length ? (
            <div className="flex flex-col">
              {recent.map((r, i) => (
                <StackRow key={r.id} record={r} first={i === 0} />
              ))}
            </div>
          ) : (
            <p className="text-sm font-medium text-ink-soft">저장을 마친 기록이 여기에 보여요.</p>
          )}
        </section>
      )}
    </div>
  );
}
