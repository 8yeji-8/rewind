"use client";
// 3차 C: 공유 카드 그림 (취향 페이지, 분석 카드). 보내는 쪽 미리보기와 받는 쪽 화면이 같은 그림을 써요.
import { forwardRef } from "react";
import { AutoCover } from "@/components/ui";
import type { PosterSize } from "@/lib/saveImage";
import type { SharedCard, SharedTaste } from "@/lib/share";
import { PosterFoot, PosterTop, ScaledPoster, Spoiler } from "./Poster";

const dot = (d: string) => d.replaceAll("-", ".");
const who = (n?: string) => (n ? `${n}님` : "나");

function Block({ className = "", label, children }: { className?: string; label: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-[40px] px-11 py-8 ${className}`}>
      <p className="text-[22px] font-extrabold opacity-70">{label}</p>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Pill({ children, filled = false }: { children: React.ReactNode; filled?: boolean }) {
  return (
    <span className={`inline-flex h-[60px] items-center rounded-full border-[3px] border-ink px-6 text-[28px] font-extrabold ${filled ? "bg-ink text-sheet" : ""}`}>{children}</span>
  );
}

type Props<T> = { data: T; size: PosterSize; width: number };

export const TastePoster = forwardRef<HTMLDivElement, Props<SharedTaste>>(function TastePoster({ data: p, size, width }, ref) {
  const tall = size === "9:16";
  return (
    <ScaledPoster ref={ref} size={size} width={width} className="gap-6 bg-paper px-[72px] py-[60px] text-ink">
      <PosterTop label="Re:wind 취향 페이지" right={dot(p.at)} />
      <div>
        <h1 className="break-keep text-[76px] font-black leading-[1.02] tracking-[-0.05em]">{who(p.n)}의 취향</h1>
        <p className="mt-2 text-[26px] font-bold text-ink/60">{p.per} 기록에서 보인 경향이에요</p>
      </div>

      {p.l?.length ? (
        <Block className="bg-lime" label="나를 끌어당기는 것">
          <ol className="flex flex-col">
            {p.l.map((x, i) => (
              <li key={x.p} className="flex items-baseline gap-6 border-t-[3px] border-ink/15 py-2 first:border-t-0 first:pt-0">
                <span className="w-12 font-[family-name:var(--font-num)] text-[34px] font-black">{i + 1}</span>
                <span className="mr-auto break-keep text-[44px] font-black leading-[1.15] tracking-[-0.04em]">{x.p}</span>
                <span className="font-[family-name:var(--font-num)] text-[30px] font-black">{x.c}번</span>
              </li>
            ))}
          </ol>
        </Block>
      ) : null}

      {(p.d || p.e?.length) && (
        <div className={`grid gap-6 ${p.d && p.e?.length ? "grid-cols-2" : "grid-cols-1"}`}>
          {p.d ? (
            <Block className="bg-lilac" label="나를 멀어지게 하는 것">
              <p className="break-keep text-[44px] font-black leading-[1.1] tracking-[-0.04em]">{p.d.p}</p>
              {p.d.r?.length ? <p className="mt-2 text-[26px] font-bold">{p.d.r.join(", ")}</p> : null}
            </Block>
          ) : null}
          {p.e?.length ? (
            <Block className="bg-sky" label="자주 느낀 감정">
              <div className="flex flex-wrap gap-3">
                {p.e.map((e, i) => (
                  <Pill key={e} filled={i === 0}>{e}</Pill>
                ))}
              </div>
            </Block>
          ) : null}
        </div>
      )}

      {p.s?.length ? (
        <Block className="bg-sheet" label="지금까지의 기록에서는">
          <Spoiler hidden={p.sp}>
            <div className="flex flex-col gap-4">
              {p.s.map((s) => (
                <p key={s} className="break-keep text-[30px] font-extrabold leading-[1.3] tracking-[-0.03em]">{s}</p>
              ))}
            </div>
          </Spoiler>
        </Block>
      ) : null}

      {p.kw ? (
        <Block className="bg-mustard" label="이 기간의 키워드 · AI 제안">
          <p className="text-[52px] font-black leading-none tracking-[-0.04em]">‘{p.kw.w}’</p>
          <Spoiler hidden={p.sp}>
            <p className="mt-3 break-keep text-[26px] font-bold leading-[1.35]">{p.kw.s}</p>
          </Spoiler>
        </Block>
      ) : null}

      {p.w?.length ? (
        <section>
          <p className="text-[24px] font-extrabold text-ink/60">대표 작품</p>
          <div className="mt-3 grid grid-cols-5 gap-4">
            {p.w.map((w) => (
              <AutoCover key={w.t} title={w.t} contentType={w.ty} creator={w.ty ?? "기타"} className="!rounded-[22px]" />
            ))}
          </div>
        </section>
      ) : null}
      {tall && <div className="flex-1" />}
      <PosterFoot />
    </ScaledPoster>
  );
});

export const CardPoster = forwardRef<HTMLDivElement, Props<SharedCard>>(function CardPoster({ data: p, size, width }, ref) {
  return (
    <ScaledPoster ref={ref} size={size} width={width} className="gap-7 bg-paper px-[72px] py-[64px] text-ink">
      <PosterTop label={p.n ? `${p.n}님의 분석 카드` : "Re:wind 분석 카드"} right={dot(p.at)} />
      <div className="flex items-end gap-10">
        <div className="w-[250px] shrink-0">
          <AutoCover title={p.t} contentType={p.ty} className="!rounded-[26px]" />
        </div>
        <div className="min-w-0 pb-2">
          <p className="text-[26px] font-bold text-ink/60">{[p.ty, p.cr].filter(Boolean).join(" · ") || "기록"}</p>
          <h1 className="mt-2 line-clamp-3 break-keep text-[76px] font-black leading-[1.02] tracking-[-0.05em]">{p.t}</h1>
        </div>
      </div>

      {p.ol && (
        <section className="rounded-[44px] bg-ink px-12 py-10 text-sheet">
          <p className="text-[24px] font-extrabold text-sheet/60">한 줄 평</p>
          <p className="mt-3 break-keep text-[44px] font-black leading-[1.2] tracking-[-0.04em]">{p.ol}</p>
        </section>
      )}

      {(p.l?.length || p.d?.length) && (
        <div className="flex flex-col gap-5">
          {p.l?.length ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="mr-2 text-[24px] font-extrabold text-ink/60">좋았던</span>
              {p.l.map((x) => (
                <span key={x} className="inline-flex h-[60px] items-center rounded-full bg-lime px-6 text-[28px] font-extrabold">{x}</span>
              ))}
            </div>
          ) : null}
          {p.d?.length ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="mr-2 text-[24px] font-extrabold text-ink/60">아쉬웠던</span>
              {p.d.map((x) => (
                <span key={x.p} className="inline-flex h-[60px] items-center rounded-full border-[3px] border-terracotta px-6 text-[28px] font-extrabold text-terracotta">
                  {x.p}
                  {x.r?.length ? <span className="ml-2 text-[22px] font-bold">{x.r.join(", ")}</span> : null}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {(p.ke?.length || p.mi) && (
        <section className="rounded-[44px] bg-sheet px-12 py-10">
          <Spoiler hidden={p.sp}>
            <div className="flex flex-col gap-6">
              {p.ke?.length ? (
                <div>
                  <p className="text-[24px] font-extrabold text-ink/60">핵심 장면·요소</p>
                  <ul className="mt-2 flex flex-col gap-1">
                    {p.ke.map((k) => (
                      <li key={k} className="break-keep text-[30px] font-bold leading-[1.35]">· {k}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {p.mi && (
                <div>
                  <p className="text-[24px] font-extrabold text-ink/60">내 해석</p>
                  <p className="mt-2 break-keep text-[30px] font-bold leading-[1.4]">{p.mi}</p>
                </div>
              )}
            </div>
          </Spoiler>
        </section>
      )}

      {p.q && (
        <section className="rounded-[44px] bg-rose px-12 py-10">
          <Spoiler hidden={p.sp}>
            <p className="whitespace-pre-line break-keep text-[34px] font-extrabold leading-[1.35] tracking-[-0.02em]">“{p.q.x}”</p>
          </Spoiler>
          <p className="mt-3 text-[22px] font-bold text-ink/70">— {[p.t, p.q.k, p.q.loc].filter(Boolean).join(" · ")}</p>
        </section>
      )}
      <PosterFoot />
    </ScaledPoster>
  );
});
