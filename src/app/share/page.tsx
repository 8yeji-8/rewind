"use client";
// 3차 C: 받은 사람이 여는 공유 페이지. 링크 주소(#뒤)에 담긴 내용만으로 그려요. AI 호출 없음.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, Download, Lock, Sparkles } from "lucide-react";
import { Button, PageHeader, buttonClass } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { CardPoster, TastePoster } from "@/components/share/SharePosters";
import { db } from "@/lib/db";
import { POSTER_SIZES, savePoster, type PosterSize } from "@/lib/saveImage";
import { COMPARE_MIN_RECORDS, compareTaste, decodePayload, type Comparison, type SharePayload, type SharedTaste } from "@/lib/share";

function CompareSection({ shared }: { shared: SharedTaste }) {
  const all = useLiveQuery(() => db.records.toArray(), []);
  const [result, setResult] = useState<Comparison | null | "none">(null);
  if (!all) return null;
  const mine = all.filter((r) => r.status === "done" && !r.noAnalysis).length;

  if (mine < COMPARE_MIN_RECORDS) {
    return (
      <section className="rounded-[28px] bg-ink px-7 py-7 text-sheet">
        <p className="text-[26px] font-black leading-tight tracking-[-0.04em]">나도 내 취향 지도 만들기</p>
        <p className="mt-2 text-sm font-medium text-sheet/75">
          {mine ? `기록이 ${COMPARE_MIN_RECORDS}개 이상 쌓이면 이 취향과 비교해 볼 수 있어요. (지금 ${mine}개)` : "작품을 보고 1분만 기록해도 취향이 쌓이기 시작해요. 기록은 이 브라우저에만 저장돼요."}
        </p>
        <Link href="/record/quick" className="group mt-5 flex items-center justify-between rounded-full bg-lime py-2.5 pl-6 pr-2.5 text-[17px] font-extrabold text-ink">
          첫 기록 남기기
          <span className="flex size-9 items-center justify-center rounded-full bg-ink text-sheet"><ArrowRight size={16} aria-hidden /></span>
        </Link>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="rounded-[28px] bg-sheet px-7 py-7">
        <p className="text-[22px] font-black tracking-[-0.03em]">나와 비교하기</p>
        <p className="mt-2 text-sm font-medium text-ink-soft">이 브라우저에 있는 내 기록 {mine}개로 겹치는 취향을 찾아요.</p>
        <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-ink-soft">
          <Lock size={12} aria-hidden /> 계산은 이 브라우저 안에서만 해요. 내 기록은 어디로도 보내지 않아요.
        </p>
        <Button className="mt-5 w-full" onClick={() => setResult(compareTaste(shared, all) ?? "none")} icon={<Sparkles size={15} aria-hidden />}>
          나와 비교하기
        </Button>
      </section>
    );
  }
  if (result === "none") return <p className="text-sm font-medium text-ink-soft">비교할 기록이 아직 부족해요.</p>;

  const pills = (xs: string[], cls: string) =>
    xs.length ? (
      <div className="flex flex-wrap gap-1.5">
        {xs.map((x) => (
          <span key={x} className={`inline-flex h-8 items-center rounded-full px-3 text-sm font-bold ${cls}`}>{x}</span>
        ))}
      </div>
    ) : (
      <p className="text-sm font-medium text-ink-soft">없어요</p>
    );

  return (
    <section className="flex flex-col gap-4 rounded-[28px] bg-sheet px-7 py-7" aria-label="나와 비교한 결과">
      <div>
        <p className="text-xs font-bold text-ink-soft">취향 궁합 · 내 기록 {result.myCount}개 기준</p>
        <p className="mt-1 text-[30px] font-black leading-tight tracking-[-0.04em]">{result.level}</p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper" aria-hidden>
          <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(6, Math.round(result.overlap * 100))}%` }} />
        </div>
      </div>
      <ul className="flex flex-col gap-1.5">
        {result.sentences.map((s) => (
          <li key={s} className="text-[15px] font-semibold leading-relaxed">{s}</li>
        ))}
      </ul>
      <div className="grid gap-3">
        <div>
          <p className="mb-1.5 text-xs font-bold text-ink-soft">겹치는 포인트</p>
          {pills(result.same, "bg-lime")}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-bold text-ink-soft">상대만 자주 고른 포인트</p>
          {pills(result.onlyTheirs, "bg-lilac")}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-bold text-ink-soft">나만 자주 고른 포인트</p>
          {pills(result.onlyMine, "bg-sky")}
        </div>
      </div>
      {(result.forMe.length > 0 || result.forThem.length > 0) && (
        <div className="flex flex-col gap-3 border-t border-ink/10 pt-4">
          <p className="text-[17px] font-extrabold">서로 좋아할 만한 작품</p>
          {result.forMe.map((w) => (
            <p key={w.t} className="text-sm">
              <span className="font-bold">상대의 「{w.t}」</span> <span className="text-ink-soft">→ 내가 좋아하는 {w.because.map((b) => `'${b}'`).join(", ")}</span>
            </p>
          ))}
          {result.forThem.map((w) => (
            <p key={w.id} className="text-sm">
              <Link href={`/record/${w.id}`} className="font-bold underline underline-offset-4">나의 「{w.t}」</Link>{" "}
              <span className="text-ink-soft">→ 상대가 좋아하는 {w.because.map((b) => `'${b}'`).join(", ")}</span>
            </p>
          ))}
          {result.forThem.length > 0 && <p className="text-xs font-medium text-ink-soft">나의 작품을 알려 주고 싶다면 직접 메시지로 보내 주세요.</p>}
        </div>
      )}
    </section>
  );
}

export default function SharePage() {
  const [data, setData] = useState<SharePayload | null | "bad" | "loading">("loading");
  const [size, setSize] = useState<PosterSize>("4:5");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = async () => {
      const code = window.location.hash.slice(1);
      if (!code) return setData("bad");
      setData((await decodePayload(code)) ?? "bad");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (data === "loading") return <p className="text-ink-soft">링크를 여는 중이에요…</p>;
  if (data === "bad" || !data) {
    return (
      <>
        <PageHeader title="열 수 없는 링크예요" description="링크가 중간에 잘렸거나, 지금은 열 수 없는 형식이에요. 보낸 분께 링크를 다시 받아 주세요." />
        <Link href="/" className={buttonClass("primary")}>Re:wind 홈으로</Link>
      </>
    );
  }

  const name = data.n ? `${data.n}님` : "누군가";
  return (
    <>
      <PageHeader
        title={data.k === "t" ? `${name}의 취향 페이지` : `${name}의 분석 카드`}
        description="Re:wind로 받은 공유 링크예요. 읽기 전용이고, 링크 안에 담긴 내용만 보여요."
      />
      <div className="flex items-start gap-8">
        {data.k === "t" ? <TastePoster ref={ref} data={data} size={size} width={540} /> : <CardPoster ref={ref} data={data} size={size} width={540} />}
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {data.k === "t" ? (
            <CompareSection shared={data} />
          ) : (
            <section className="rounded-[28px] bg-ink px-7 py-7 text-sheet">
              <p className="text-[24px] font-black leading-tight tracking-[-0.04em]">나도 이 작품을 봤다면</p>
              <p className="mt-2 text-sm font-medium text-sheet/75">내 감상도 남겨 두면 나중에 취향을 비교해 볼 수 있어요. 기록은 이 브라우저에만 저장돼요.</p>
              <Link
                href={`/record/quick?title=${encodeURIComponent(data.t)}${data.ty ? `&type=${encodeURIComponent(data.ty)}` : ""}${data.cr ? `&creator=${encodeURIComponent(data.cr)}` : ""}`}
                className="mt-5 flex items-center justify-between rounded-full bg-lime py-2.5 pl-6 pr-2.5 text-[17px] font-extrabold text-ink"
              >
                1분 기록 남기기
                <span className="flex size-9 items-center justify-center rounded-full bg-ink text-sheet"><ArrowRight size={16} aria-hidden /></span>
              </Link>
            </section>
          )}
          <section className="rounded-[28px] bg-sheet px-7 py-6">
            <p className="text-[17px] font-extrabold">이미지로 저장</p>
            <div className="mt-3 flex gap-2">
              <select value={size} onChange={(e) => setSize(e.target.value as PosterSize)} className={`${inputClass} !h-10 !rounded-full !py-0 text-sm font-semibold`} aria-label="이미지 크기">
                {POSTER_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <Button
                variant="secondary"
                disabled={busy}
                icon={<Download size={15} aria-hidden />}
                onClick={async () => {
                  if (!ref.current) return;
                  setBusy(true);
                  try {
                    await savePoster(ref.current, size, data.k === "t" ? `rewind-취향-${data.n ?? "공유"}` : `rewind-카드-${data.t}`);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "만드는 중…" : "저장"}
              </Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
