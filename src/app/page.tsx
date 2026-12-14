"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight } from "lucide-react";
import { MODE_LABELS, recordHref } from "@/lib/archive";
import { useCoverTheme } from "@/lib/coverColor";
import { db } from "@/lib/db";
import type { RewindRecord } from "@/lib/types";

const MODES = [
  { href: "/record/quick", label: "1분 기록", tags: ["가볍게", "한 화면"], desc: "이름만 적어도 저장돼요", bg: "bg-lime", fg: "text-ink", btn: "bg-ink text-sheet", border: "border-ink" },
  { href: "/record/deep", label: "심층 기록", tags: ["질문에 답하기", "AI 인터뷰"], desc: "질문에 하나씩 답하며 깊게 남겨요", bg: "bg-cobalt", fg: "text-sheet", btn: "bg-sheet text-ink", border: "border-sheet" },
  { href: "/record/free", label: "자유 기록", tags: ["빈 페이지"], desc: "하고 싶은 말을 자유롭게 써요", bg: "bg-orange", fg: "text-ink", btn: "bg-ink text-sheet", border: "border-ink" },
];

function Circle({ className = "" }: { className?: string }) {
  return (
    <span className={`flex size-[52px] shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 ${className}`}>
      <ArrowRight size={20} strokeWidth={2.2} aria-hidden />
    </span>
  );
}

/** 최근 기록 한 줄: 달력 앱처럼 날짜 숫자를 크게, 색 카드를 겹쳐 쌓아요 */
function StackRow({ record, first }: { record: RewindRecord; first: boolean }) {
  const { theme } = useCoverTheme(record.coverImageId, record.contentType);
  const [, m, d] = record.experiencedAt.split("-");
  return (
    <Link
      href={recordHref(record)}
      className={`relative grid grid-cols-[64px_minmax(0,1fr)_auto] items-start gap-3.5 rounded-[26px] px-5 pb-9 pt-4 transition-transform hover:-translate-y-1 ${first ? "" : "-mt-6"}`}
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <span className="leading-none">
        <span className="block font-[family-name:var(--font-num)] text-[34px] font-black tracking-[-0.04em]">{d}</span>
        <span className="mt-1 block text-xs font-bold">{Number(m)}월</span>
      </span>
      <span className="truncate pt-1 text-lg font-extrabold tracking-[-0.03em]">{record.title || "제목 없음"}</span>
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
    <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-12">
      <section>
        <h1 className="text-[76px] font-black leading-[0.98] tracking-[-0.055em]">
          오늘은 무엇을
          <br />
          기록할까요?
        </h1>
        <p className="mt-5 text-base font-medium text-ink-soft">
          {first ? "첫 기록을 남겨 볼까요? 편한 방식 하나를 골라 시작해 보세요." : "편한 방식으로 시작해 보세요. 모든 칸은 건너뛰어도 돼요."}
        </p>

        <div className="mt-10 flex flex-col gap-2.5">
          {MODES.map((m) => (
            <Link key={m.href} href={m.href} className={`group flex items-center gap-4 rounded-[32px] py-8 pl-8 pr-6 ${m.bg} ${m.fg}`}>
              <div className="min-w-0 flex-1">
                <p className="text-[30px] font-extrabold leading-tight tracking-[-0.035em]">{m.label}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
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

        {first && (
          <p className="mt-8 text-sm font-medium text-ink-soft">
            둘러보고 싶다면{" "}
            <Link href="/settings" className="font-bold text-ink underline underline-offset-4">
              설정에서 샘플 기록
            </Link>
            을 불러올 수도 있어요.
          </p>
        )}
      </section>

      {!first && (
        <section className="flex flex-col gap-4">
          {drafts.length > 0 && (
            <>
              <h2 className="text-base font-extrabold">이어서 쓰기</h2>
              {drafts.map((r) => (
                <Link key={r.id} href={recordHref(r)} className="group flex flex-col gap-3.5 rounded-[26px] bg-sheet px-6 py-5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-[26px] items-center rounded-full border-[1.5px] border-ink px-2.5 text-xs font-bold">{MODE_LABELS[r.mode]}</span>
                    <span className="text-[13px] font-semibold text-ink-soft">
                      {new Date(r.createdAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}부터
                    </span>
                  </div>
                  <p className="truncate text-2xl font-extrabold tracking-[-0.035em]">{r.title || "제목 없음"}</p>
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

          {seed && (
            <Link href={`/record/${seed.record.id}`} className="flex flex-col gap-2 rounded-[26px] bg-forest px-6 py-5 text-mint">
              <span className="text-xs font-bold">생각 씨앗, {seed.record.title}</span>
              <p className="text-lg font-extrabold leading-snug tracking-[-0.02em]">{seed.card.thoughtSeed!.question}</p>
              <span className="text-xs font-bold underline underline-offset-4">카드에서 답하기</span>
            </Link>
          )}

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
