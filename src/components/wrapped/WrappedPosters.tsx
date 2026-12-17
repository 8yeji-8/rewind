"use client";
// 3차 D: 올해의 Re:wind 카드 한 장 한 장. 내용이 없는 카드는 목록에서 빠져요.
import { forwardRef, type ReactNode } from "react";
import { RecordCover } from "@/components/archive/RecordCover";
import { PosterFoot, PosterTop, ScaledPoster } from "@/components/share/Poster";
import type { PosterSize } from "@/lib/saveImage";
import type { RewindRecord, YearlyWrapped } from "@/lib/types";
import { typeSentence, type WrappedData } from "@/lib/wrapped";

type PosterProps = { size: PosterSize; width: number };
type Theme = { bg: string; dark?: boolean };

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

function Frame({ theme, title, eyebrow, children, size, width, foot }: PosterProps & { theme: Theme; title: string; eyebrow: string; children?: ReactNode; foot?: string }, ref: React.ForwardedRef<HTMLDivElement>) {
  return (
    <ScaledPoster ref={ref} size={size} width={width} className={`gap-10 px-[72px] py-[64px] ${theme.dark ? "text-sheet" : "text-ink"}`} style={{ backgroundColor: theme.bg }}>
      <PosterTop label={eyebrow} dark={theme.dark} />
      <h2 className="break-keep text-[72px] font-black leading-[1.05] tracking-[-0.05em]">{title}</h2>
      {children}
      <PosterFoot dark={theme.dark} text={foot} />
    </ScaledPoster>
  );
}
const FrameRef = forwardRef(Frame);

export type WrappedCard = { key: string; label: string; render: (p: PosterProps & { ref: React.Ref<HTMLDivElement> }) => ReactNode };

/** 결산 카드 목록 만들기 (내용이 없는 카드는 건너뜀) */
export function buildWrappedCards(d: WrappedData, saved: YearlyWrapped | undefined, byId: Map<string, RewindRecord>): WrappedCard[] {
  const eyebrow = d.title.startsWith("지금까지") ? `${d.title}` : `${d.year} Re:wind`;
  const cards: WrappedCard[] = [];

  cards.push({
    key: "cover",
    label: "표지",
    render: ({ ref, size, width }) => (
      <ScaledPoster ref={ref} size={size} width={width} className="gap-8 bg-ink px-[72px] py-[64px] text-sheet">
        <PosterTop label="Re:wind 결산" right={d.year} dark />
        <h1 className="break-keep text-[112px] font-black leading-[0.98] tracking-[-0.055em]">
          {d.title.startsWith("지금까지") ? (
            <>지금까지의<br />{d.year}년</>
          ) : (
            <>{d.year}년의<br />Re:wind</>
          )}
        </h1>
        <p className="text-[34px] font-bold text-sheet/75">
          올해 남긴 기록 <span className="font-[family-name:var(--font-num)] text-[64px] font-black text-lime">{d.records.length}</span>개
        </p>
        <div className="mt-auto grid grid-cols-6 gap-3.5">
          {d.collage.map((r, i) => (
            <div key={r.id} style={{ transform: `rotate(${((i * 7) % 5) - 2}deg)` }}>
              <RecordCover record={r} showDraft={false} />
            </div>
          ))}
        </div>
        <PosterFoot dark />
      </ScaledPoster>
    ),
  });

  if (d.types.length) {
    const max = d.types[0].count;
    cards.push({
      key: "types",
      label: "많이 기록한 종류",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#2F6BFF", dark: true }} eyebrow={eyebrow} title={typeSentence(d.types)}>
          <ul className="flex flex-col gap-5">
            {d.types.slice(0, 6).map((t) => (
              <li key={t.type}>
                <div className="flex items-baseline justify-between text-[34px] font-extrabold">
                  <span>{t.type}</span>
                  <span className="font-[family-name:var(--font-num)] font-black">{t.count}</span>
                </div>
                <div className="mt-2 h-5 rounded-full bg-sheet/20">
                  <div className="h-full rounded-full bg-lime" style={{ width: `${Math.max(6, (t.count / max) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </FrameRef>
      ),
    });
  }

  if (d.liked.length) {
    cards.push({
      key: "liked",
      label: "좋았던 포인트 Top 3",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#DDF163" }} eyebrow={eyebrow} title="올해 나를 끌어당긴 것">
          <ol className="flex flex-col gap-7">
            {d.liked.map((x, i) => (
              <li key={x.point} className="flex items-center gap-8 border-t-[3px] border-ink/15 pt-7 first:border-t-0 first:pt-0">
                <span className="w-14 font-[family-name:var(--font-num)] text-[64px] font-black">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[64px] font-black leading-none tracking-[-0.045em]">{x.point}</p>
                  <p className="mt-3 truncate text-[26px] font-bold text-ink/65">{x.count}번{x.work ? ` · 대표 작품 「${x.work.title}」` : ""}</p>
                </div>
                {x.work && (
                  <div className="w-[150px] shrink-0 rounded-[15px] shadow-[0_0_0_3px_rgba(0,0,0,0.14)]">
                    <RecordCover record={x.work} showDraft={false} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </FrameRef>
      ),
    });
  }

  if (d.disliked.length) {
    cards.push({
      key: "disliked",
      label: "아쉬웠던 포인트",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#FFFFFF" }} eyebrow={eyebrow} title="아쉬움이 남았던 순간">
          <div className="flex flex-col gap-10">
            {d.disliked.map((x) => (
              <div key={x.point}>
                <p className="text-[72px] font-black leading-none tracking-[-0.045em] text-terracotta">{x.point}</p>
                <p className="mt-3 text-[26px] font-bold text-ink/60">{x.count}번 아쉬웠어요</p>
                {x.reasons.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-3">
                    <span className="mr-1 self-center text-[24px] font-extrabold text-ink/55">자주 나온 이유</span>
                    {x.reasons.map((r) => (
                      <span key={r} className="inline-flex h-[60px] items-center rounded-full border-[3px] border-ink px-6 text-[28px] font-extrabold">{r}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </FrameRef>
      ),
    });
  }

  if (d.emotions.length) {
    cards.push({
      key: "emotions",
      label: "자주 느낀 감정",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#F49BB4" }} eyebrow={eyebrow} title="올해 자주 느낀 감정">
          <div className="flex flex-wrap items-center gap-4">
            {d.emotions.map((e, i) => (
              <span
                key={e.emotion}
                className={`inline-flex items-center gap-3 rounded-full border-[3px] border-ink font-black tracking-[-0.03em] ${i === 0 ? "h-[120px] bg-ink px-12 text-[64px] text-sheet" : "h-[80px] px-8 text-[38px]"}`}
              >
                {e.emotion}
                <span className="font-[family-name:var(--font-num)] text-[0.55em]">{e.count}</span>
              </span>
            ))}
          </div>
        </FrameRef>
      ),
    });
  }

  if (saved?.keyword) {
    const kw = saved.keyword;
    const ev = kw.evidenceRecordIds.map((id) => byId.get(id)).filter(Boolean) as RewindRecord[];
    cards.push({
      key: "keyword",
      label: "올해의 키워드",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#E6B935" }} eyebrow={`${eyebrow} · AI 제안`} title="올해의 키워드">
          <p className="break-keep text-[110px] font-black leading-none tracking-[-0.055em]">‘{kw.word}’</p>
          <p className="break-keep text-[36px] font-bold leading-[1.35]">{kw.sentence}</p>
          {ev.length > 0 && (
            <div>
              <p className="text-[24px] font-extrabold text-ink/60">근거가 된 기록</p>
              <div className="mt-3 flex gap-4">
                {ev.slice(0, 5).map((r) => (
                  <div key={r.id} className="w-[150px] rounded-[15px] shadow-[0_0_0_3px_rgba(0,0,0,0.14)]">
                    <RecordCover record={r} showDraft={false} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </FrameRef>
      ),
    });
  }

  if (d.question) {
    const q = d.question;
    cards.push({
      key: "question",
      label: "가장 많이 생각한 질문",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#0E4A2B", dark: true }} eyebrow={eyebrow} title="올해 가장 많이 생각한 질문">
          <p className="break-keep text-[44px] font-black leading-[1.25] tracking-[-0.035em] text-mint">{q.question}</p>
          <div className="rounded-[40px] bg-sheet/10 px-10 py-9">
            <p className="text-[24px] font-extrabold text-sheet/60">내가 덧붙인 생각</p>
            <p className="mt-3 line-clamp-4 whitespace-pre-line break-keep text-[32px] font-bold leading-[1.4]">{clip(q.answer, 160)}</p>
          </div>
          <p className="text-[26px] font-bold text-sheet/70">— 「{q.record.title}」에서 시작된 생각</p>
        </FrameRef>
      ),
    });
  }

  if (d.change) {
    const c = d.change;
    cards.push({
      key: "change",
      label: "취향 지도 변화",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#9CC2FF" }} eyebrow={eyebrow} title="취향 지도는 이렇게 움직였어요">
          <div className="grid grid-cols-2 gap-6">
            {[
              ["상반기", c.first],
              ["하반기", c.second],
            ].map(([h, p]) => (
              <div key={h} className="rounded-[40px] bg-sheet px-10 py-10">
                <p className="text-[26px] font-extrabold text-ink/60">{h}</p>
                <p className="mt-4 break-keep text-[64px] font-black leading-none tracking-[-0.045em]">{p}</p>
              </div>
            ))}
          </div>
          <p className="break-keep text-[38px] font-extrabold leading-[1.3] tracking-[-0.03em]">{c.sentence}</p>
        </FrameRef>
      ),
    });
  }

  if (d.surprise) {
    const s = d.surprise;
    cards.push({
      key: "surprise",
      label: "의외의 취향",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#C7B4F3" }} eyebrow={eyebrow} title="올해의 의외의 취향">
          <div className="flex items-center gap-8">
            <div className="w-[200px] shrink-0 rounded-[15px] shadow-[0_0_0_3px_rgba(0,0,0,0.14)]">
              <RecordCover record={s.record} showDraft={false} />
            </div>
            <p className="break-keep text-[54px] font-black leading-[1.05] tracking-[-0.045em]">{s.record.title}</p>
          </div>
          <p className="break-keep text-[30px] font-bold leading-[1.35] text-ink/75">{clip(s.question, 90)}</p>
          <div className="rounded-[40px] bg-sheet px-10 py-9">
            <p className="text-[24px] font-extrabold text-ink/60">내가 남긴 답</p>
            <p className="mt-3 line-clamp-3 break-keep text-[32px] font-bold leading-[1.4]">{clip(s.answer, 130)}</p>
          </div>
        </FrameRef>
      ),
    });
  }

  if (d.ideas) {
    const ideas = d.ideas;
    cards.push({
      key: "ideas",
      label: "아이디어 서랍",
      render: ({ ref, size, width }) => (
        <FrameRef ref={ref} size={size} width={width} theme={{ bg: "#BDF2CF" }} eyebrow={eyebrow} title="아이디어 서랍">
          <p className="text-[40px] font-extrabold">
            올해 모은 아이디어 <span className="font-[family-name:var(--font-num)] text-[120px] font-black leading-none">{ideas.count}</span>개
          </p>
          {ideas.pick && (
            <div className="rounded-[40px] bg-sheet px-10 py-9">
              <span className="inline-flex h-[48px] items-center rounded-full bg-ink px-5 text-[22px] font-extrabold text-sheet">{ideas.pick.status === "done" ? "완성" : "키우는 중"}</span>
              {ideas.pick.title && <p className="mt-4 text-[38px] font-black tracking-[-0.03em]">{ideas.pick.title}</p>}
              <p className="mt-3 line-clamp-3 break-keep text-[30px] font-bold leading-[1.4]">{clip(ideas.pick.content, 120)}</p>
            </div>
          )}
        </FrameRef>
      ),
    });
  }

  cards.push({
    key: "end",
    label: "마무리",
    render: ({ ref, size, width }) => (
      <ScaledPoster ref={ref} size={size} width={width} className="items-start justify-center gap-8 bg-lime px-[72px] py-[64px] text-ink">
        <PosterTop label="Re:wind 결산" right={d.year} />
        <div className="my-auto">
          <p className="text-[40px] font-extrabold">기록 {d.records.length}개, 고마웠어요.</p>
          <p className="mt-6 break-keep text-[128px] font-black leading-[0.95] tracking-[-0.06em]">
            내년에도
            <br />
            Re:wind
          </p>
        </div>
        <PosterFoot />
      </ScaledPoster>
    ),
  });

  return cards;
}
