"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, HelpCircle, Save } from "lucide-react";
import { Button, Card, DirectionSelector, PageHeader } from "@/components/ui";
import { ChipSelect } from "@/components/record/ChipSelect";
import { ContentInfoSection } from "@/components/record/ContentInfoSection";
import { Field } from "@/components/record/Field";
import { PointPicker } from "@/components/record/PointPicker";
import { QuoteEditor } from "@/components/record/QuoteEditor";
import { AutoTextarea } from "@/components/record/AutoTextarea";
import { RatingInput } from "@/components/record/RatingInput";
import { RecommendedDirections } from "@/components/record/RecommendedDirections";
import { SentenceStarters } from "@/components/record/SentenceStarters";
import { firstBlank, type DirectionCard } from "@/lib/helpers";
import { type PointDirection } from "@/lib/constants";
import { useChips } from "@/lib/chips";
import { useRecordEditor } from "@/lib/useRecordEditor";
import { celebrate } from "@/lib/toast";
import { DeleteRecordButton } from "@/components/record/DeleteRecordButton";
import type { RewindRecord } from "@/lib/types";

const QUOTA_MESSAGE = "브라우저 저장 공간이 부족해요. 사진을 줄이거나, 마이페이지에서 데이터를 내보낸 뒤 정리해 주세요.";

function QuickRecordEditor() {
  const router = useRouter();
  const chips = useChips();
  const params = useSearchParams();
  const id = params.get("id");
  const { record, notFound, patch, complete, discard, savedAt, saveError, setSaveError } = useRecordEditor("quick", id, (newId) =>
    router.replace(`/record/quick?id=${newId}`, { scroll: false }),
  );
  const [dropSuggest, setDropSuggest] = useState<"hidden" | "show" | "done">("hidden");
  const [quotesOpen, setQuotesOpen] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [helperOpen, setHelperOpen] = useState(false);
  const [feelingOnly, setFeelingOnly] = useState(false);
  const oneLinerRef = useRef<HTMLTextAreaElement>(null);
  const emotionRef = useRef<HTMLDivElement>(null);
  // 추천의 "이미 봤어요": 제목·종류·제작자를 채운 채로 시작 (3차 B)
  const prefilled = useRef(false);
  useEffect(() => {
    const title = params.get("title");
    if (id || !record || !title || prefilled.current) return;
    prefilled.current = true;
    patch({ title: title.slice(0, 120), contentType: params.get("type") || undefined, creator: params.get("creator") || undefined });
  }, [id, record, params, patch]);

  if (notFound) {
    return <Card>기록을 찾지 못했어요. 이미 지워졌을 수 있어요.</Card>;
  }
  if (!record) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const direction = record.pointDirection ?? "liked";
  const showQuotes = quotesOpen ?? record.quotes.length > 0;

  const update = (p: Partial<RewindRecord>) => {
    // 하차를 고르면 아쉬운 점도 기록할지 한 번 제안
    if (p.watchStatus === "dropped" && direction === "liked" && dropSuggest === "hidden") setDropSuggest("show");
    patch(p);
  };
  const onError = (m: string) => setSaveError(m === "quota" ? QUOTA_MESSAGE : m);

  // 추천 기록 방향 카드를 고르면 연결된 포인트를 자동 선택
  const pickDirection = (card: DirectionCard) => {
    const type = direction === "disliked" ? "disliked" : "liked";
    if (!record.points.some((p) => p.type === type && p.point === card.point)) {
      update({ points: [...record.points, { point: card.point, type, confirmed: true }] });
    }
    setHelperOpen(false);
  };

  // 문장 시작 도우미: 한 줄 평에 채우고 빈칸을 바로 고칠 수 있게 선택
  const pickStarter = (text: string) => {
    const prev = record.oneLiner?.trim();
    const next = prev ? `${prev} ${text}` : text;
    update({ oneLiner: next });
    setTimeout(() => {
      const el = oneLinerRef.current;
      if (!el) return;
      el.focus();
      const blank = firstBlank(next.slice(next.length - text.length));
      if (blank) el.setSelectionRange(next.length - text.length + blank[0], next.length - text.length + blank[1]);
    }, 0);
  };

  const startFeelingOnly = () => {
    setHelperOpen(false);
    setFeelingOnly(true);
    setTimeout(() => emotionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  };

  const onSave = async () => {
    setSaving(true);
    const wasDraft = record?.status !== "done";
    const saved = await complete();
    setSaving(false);
    if (saved) {
      if (wasDraft) await celebrate(saved);
      router.push(`/record/${saved.id}`);
    }
  };

  return (
    <>
      <PageHeader
        title="1분 기록"
        description="한 화면에서 끝나는 가벼운 기록이에요. 콘텐츠 이름만 적어도 저장할 수 있고, 나머지는 모두 건너뛰어도 돼요."
      />

      <div className="flex flex-col gap-6 pb-28">
        <Card title="무엇을 남길까요?">
          <DirectionSelector value={direction} onChange={(d: PointDirection) => update({ pointDirection: d })} />
          <p className="mt-2 text-sm text-ink-soft">기록하는 도중에 바꿔도 이미 고른 포인트는 그대로 남아 있어요.</p>
        </Card>

        <Card title="콘텐츠 정보">
          <ContentInfoSection record={record} patch={update} onError={onError} />
          {dropSuggest === "show" && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-terracotta/50 bg-note-pink/30 px-4 py-3 text-sm">
              <span className="mr-auto">하차하셨네요. 아쉬웠던 점도 함께 남겨 볼까요?</span>
              <Button size="sm" variant="secondary" onClick={() => { update({ pointDirection: "disliked" }); setDropSuggest("done"); }}>
                아쉬웠던 점으로
              </Button>
              <Button size="sm" variant="secondary" onClick={() => { update({ pointDirection: "both" }); setDropSuggest("done"); }}>
                둘 다로
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDropSuggest("done")}>
                그대로 둘게요
              </Button>
            </div>
          )}
        </Card>

        <Card title="어땠나요?">
          <div className="flex flex-col gap-7">
            <Field label="별점" optional>
              <RatingInput value={record.rating} onChange={(rating) => update({ rating })} />
            </Field>
            <div ref={emotionRef}>
              <Field label="감정" optional hint="여러 개 골라도 돼요">
                <ChipSelect options={chips.emotions} selected={record.emotions} onChange={(emotions) => update({ emotions })} customKind="emotion" />
              </Field>
            </div>
            {feelingOnly && (
              <div className="flex items-center gap-3 rounded-2xl bg-note-yellow/50 px-4 py-3 text-sm">
                <span className="mr-auto">느낌만 남기기: 감정만 고르고 아래 저장하기를 눌러 주세요.</span>
                <button type="button" onClick={() => setFeelingOnly(false)} className="text-ink-soft underline underline-offset-4 hover:text-ink">
                  포인트도 고를래요
                </button>
              </div>
            )}
          </div>
        </Card>

        {!feelingOnly && (
        <>
        <Card
          title="포인트"
          action={
            !helperOpen && (
              <Button variant="ghost" size="sm" icon={<HelpCircle size={15} aria-hidden />} onClick={() => setHelperOpen(true)}>
                잘 모르겠어요
              </Button>
            )
          }
        >
          {helperOpen && (
            <div className="mb-6">
              <RecommendedDirections contentType={record.contentType} onPick={pickDirection} onFeelingOnly={startFeelingOnly} onClose={() => setHelperOpen(false)} />
            </div>
          )}
          <PointPicker direction={direction} contentType={record.contentType} points={record.points} onChange={(points) => update({ points })} />
          <SentenceStarters
            points={record.points.filter((p) => direction === "both" || p.type === direction)}
            onPick={pickStarter}
          />
        </Card>

        <Card title="한 줄 평" action={<span className="text-xs text-ink-soft">선택</span>}>
          <AutoTextarea
            ref={oneLinerRef}
            singleLine
            value={record.oneLiner ?? ""}
            onChange={(v) => update({ oneLiner: v || undefined })}
            placeholder="지금 떠오르는 한 문장을 적어 주세요"
            aria-label="한 줄 평"
          />
        </Card>

        <section className="rounded-[28px] bg-sheet">
          <button
            type="button"
            onClick={() => setQuotesOpen(!showQuotes)}
            aria-expanded={showQuotes}
            className="flex w-full items-center justify-between px-6 py-5 text-left"
          >
            <span className="text-base font-semibold">
              인용 메모 <span className="ml-1 text-xs font-normal text-ink-soft">선택 · 문장, 가사, 대사</span>
              {record.quotes.length > 0 && <span className="ml-2 text-sm font-normal text-ink-soft">{record.quotes.length}개</span>}
            </span>
            <ChevronDown size={18} className={`text-ink-soft transition-transform ${showQuotes ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {showQuotes && (
            <div className="px-6 pb-6">
              <QuoteEditor quotes={record.quotes} onChange={(quotes) => update({ quotes })} />
            </div>
          )}
        </section>
        </>
        )}
      </div>

      {/* 아래 고정 저장 막대 */}
      <div className="fixed bottom-0 left-60 right-0 z-20 border-t border-line bg-sheet/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-10 py-3">
          <p className={`mr-auto text-sm ${saveError ? "text-terracotta" : "text-ink-soft"}`}>
            {saveError ??
              (savedAt
                ? `${record.status === "done" ? "자동 저장했어요" : "작성 중으로 자동 저장했어요"} · ${savedAt.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`
                : "입력하면 자동으로 저장돼요")}
          </p>
          {id && <DeleteRecordButton recordId={record.id} title={record.title} beforeDelete={discard} />}
          <Button size="lg" onClick={onSave} disabled={saving || !record.title.trim()} icon={<Save size={17} aria-hidden />}>
            저장하기
          </Button>
        </div>
      </div>
    </>
  );
}

export default function QuickRecordPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">불러오는 중이에요…</p>}>
      <QuickRecordEditor />
    </Suspense>
  );
}
