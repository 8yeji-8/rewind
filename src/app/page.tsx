"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, MessageCircle, NotebookPen, Sprout, Timer } from "lucide-react";
import { MaskingTape, PageHeader, PostIt } from "@/components/ui";
import { CoverGrid } from "@/components/archive/CoverGrid";
import { RecordCover } from "@/components/archive/RecordCover";
import { MODE_LABELS, recordHref } from "@/lib/archive";
import { db } from "@/lib/db";

const MODES = [
  { href: "/record/quick", label: "1분 기록", desc: "한 화면에서 가볍게. 이름만 적어도 저장돼요.", icon: Timer, color: "yellow" as const },
  { href: "/record/deep", label: "심층 기록", desc: "AI가 건네는 질문에 답하며 깊게 남겨요.", icon: MessageCircle, color: "blue" as const },
  { href: "/record/free", label: "자유 기록", desc: "빈 페이지에 하고 싶은 말을 자유롭게.", icon: NotebookPen, color: "sage" as const },
];

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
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
  const drafts = records.filter((r) => r.status === "draft").slice(0, 3);
  const recent = records
    .filter((r) => r.status === "done")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  const first = records.length === 0;

  return (
    <>
      <PageHeader
        title="오늘은 무엇을 기록해 볼까요?"
        description={first ? "첫 기록을 남겨 볼까요? 편한 방식 하나를 골라 시작해 보세요." : "편한 방식으로 시작해 보세요. 모든 칸은 건너뛰어도 돼요."}
      />

      <div className="flex flex-col gap-12">
        <div className="grid grid-cols-3 gap-5">
          {MODES.map(({ href, label, desc, icon: Icon, color }, i) => (
            <Link
              key={href}
              href={href}
              className="group relative flex flex-col rounded-[5px] border border-line bg-sheet px-6 pb-6 pt-7 shadow-paper transition-transform hover:-translate-y-1"
            >
              <MaskingTape color={color} width={70} rotate={[-3, 2, -1][i]} className="absolute -top-2.5 left-6" />
              <Icon size={22} className="text-navy" aria-hidden />
              <span className="mt-4 text-xl font-bold">{label}</span>
              <span className="mt-1.5 text-[15px] text-ink-soft">{desc}</span>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-navy">
                시작하기 <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          ))}
        </div>

        {first ? (
          <p className="text-center text-sm text-ink-soft">
            둘러보고 싶다면{" "}
            <Link href="/settings" className="text-navy underline underline-offset-4">
              설정에서 샘플 기록
            </Link>
            을 불러올 수도 있어요.
          </p>
        ) : (
          <>
            {(drafts.length > 0 || seed) && (
              <div className="grid grid-cols-[1fr_300px] items-start gap-8">
                <Section title="이어서 쓰기">
                  {drafts.length ? (
                    <ul className="flex flex-col gap-3">
                      {drafts.map((r) => (
                        <li key={r.id}>
                          <Link href={recordHref(r)} className="flex items-center gap-4 rounded-[5px] border border-line bg-sheet px-4 py-3 shadow-paper hover:border-ink-soft">
                            <div className="w-10 shrink-0">
                              <RecordCover record={r} compact showDraft={false} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold">{r.title || "제목 없음"}</p>
                              <p className="text-xs text-ink-soft">
                                {MODE_LABELS[r.mode]} · 작성 중 · {new Date(r.updatedAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}
                              </p>
                            </div>
                            <span className="text-sm text-navy">이어서 쓰기</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-soft">작성 중인 기록이 없어요.</p>
                  )}
                </Section>
                {seed && (
                  <Section title="생각 씨앗">
                    <Link href={`/record/${seed.record.id}`} className="block transition-transform hover:-translate-y-1">
                      <PostIt color="sage" rotate={2} size="lg" taped className="!w-full">
                        <Sprout size={16} aria-hidden />
                        <p className="mt-2 leading-relaxed">{seed.card.thoughtSeed!.question}</p>
                        <p className="mt-3 text-xs text-ink/70">{seed.record.title} · 카드에서 답하기</p>
                      </PostIt>
                    </Link>
                  </Section>
                )}
              </div>
            )}

            <Section
              title="최근 기록"
              action={
                <Link href="/archive" className="text-sm text-navy underline-offset-4 hover:underline">
                  아카이브 전체 보기
                </Link>
              }
            >
              {recent.length ? <CoverGrid records={recent} /> : <p className="text-sm text-ink-soft">저장을 마친 기록이 여기에 보여요.</p>}
            </Section>
          </>
        )}
      </div>
    </>
  );
}
