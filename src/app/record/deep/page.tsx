"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { HelpCircle, MessageCircle } from "lucide-react";
import { Button, Card, DirectionSelector, PageHeader } from "@/components/ui";
import { ContentInfoSection } from "@/components/record/ContentInfoSection";
import { ChipSelect } from "@/components/record/ChipSelect";
import { Field, textareaClass } from "@/components/record/Field";
import { QuoteEditor } from "@/components/record/QuoteEditor";
import { AutoTextarea } from "@/components/record/AutoTextarea";
import { RatingInput } from "@/components/record/RatingInput";
import { PointPicker } from "@/components/record/PointPicker";
import { RecommendedDirections } from "@/components/record/RecommendedDirections";
import { db } from "@/lib/db";
import type { DirectionCard } from "@/lib/helpers";
import { type PointDirection } from "@/lib/constants";
import { useChips } from "@/lib/chips";
import { useRecordEditor } from "@/lib/useRecordEditor";
import { DeleteRecordButton } from "@/components/record/DeleteRecordButton";
import type { RewindRecord } from "@/lib/types";

const QUOTA_MESSAGE = "브라우저 저장 공간이 부족해요. 사진을 줄이거나, 마이페이지에서 데이터를 내보낸 뒤 정리해 주세요.";

function DeepRecordStart() {
  const router = useRouter();
  const chips = useChips();
  const params = useSearchParams();
  const id = params.get("id");
  const { record, notFound, patch, flush, discard, savedAt, saveError, setSaveError } = useRecordEditor("deep", id, (newId) =>
    router.replace(`/record/deep?id=${newId}`, { scroll: false }),
  );
  const [helperOpen, setHelperOpen] = useState(false);
  const [askedNoPoints, setAskedNoPoints] = useState(false);
  const [starting, setStarting] = useState(false);
  const turnCount = useLiveQuery(async () => (record ? db.interviewTurns.where("recordId").equals(record.id).count() : 0), [record?.id]);

  if (notFound) return <Card>기록을 찾지 못했어요. 이미 지워졌을 수 있어요.</Card>;
  if (!record) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const resuming = (turnCount ?? 0) > 0;
  const direction = record.pointDirection ?? "liked";
  const shownPoints = record.points.filter((p) => direction === "both" || p.type === direction);
  const onError = (m: string) => setSaveError(m === "quota" ? QUOTA_MESSAGE : m);
  const update = (p: Partial<RewindRecord>) => patch(p);

  const pickDirection = (card: DirectionCard) => {
    const type = direction === "disliked" ? "disliked" : "liked";
    if (!record.points.some((p) => p.type === type && p.point === card.point)) {
      update({ points: [...record.points, { point: card.point, type, confirmed: true }] });
    }
    setHelperOpen(false);
  };

  const start = async (force = false) => {
    // 포인트 없이 다음으로 가면 추천 기록 방향을 먼저 보여 줌 (지시서 6.3)
    if (!shownPoints.length && !force && !resuming) {
      setHelperOpen(true);
      setAskedNoPoints(true);
      setTimeout(() => document.getElementById("points")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
      return;
    }
    setStarting(true);
    const saved = await flush();
    setStarting(false);
    if (saved) router.push(`/record/deep/interview?id=${saved.id}&start=1`);
  };

  return (
    <>
      <PageHeader
        title="심층 기록"
        description="기록 정보를 적고 나면 AI가 질문을 하나씩 건네요. 답하다 보면 내 감상이 조금씩 또렷해져요. 첫인상과 포인트는 비워 둬도 돼요."
      />

      <div className="flex flex-col gap-6 pb-28">
        {resuming && (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-ink-soft/50 bg-sheet px-5 py-4">
            <MessageCircle size={18} className="text-navy" aria-hidden />
            <p className="mr-auto">이미 시작한 인터뷰가 있어요. 멈춘 질문부터 이어서 할 수 있어요.</p>
            <Button size="sm" onClick={() => router.push(`/record/deep/interview?id=${record.id}`)}>인터뷰 이어 하기</Button>
          </div>
        )}

        <Card title="무엇을 남길까요?">
          <DirectionSelector value={direction} onChange={(d: PointDirection) => update({ pointDirection: d })} />
          <p className="mt-2 text-sm text-ink-soft">고른 방향에 맞춰 질문이 달라져요. 좋았던 점이면 좋았던 이유를, 아쉬웠던 점이면 아쉬운 이유와 개선 아이디어를 물어요.</p>
        </Card>

        <Card title="콘텐츠 정보">
          <ContentInfoSection record={record} patch={update} onError={onError} />
        </Card>

        <Card title="첫인상 메모" action={<span className="text-xs text-ink-soft">선택</span>}>
          <textarea
            value={record.firstImpression ?? ""}
            onChange={(e) => update({ firstImpression: e.target.value || undefined })}
            rows={3}
            placeholder="다 보고(듣고) 나서 처음 든 생각을 짧게 적어 주세요. 정리되지 않은 말이어도 괜찮아요."
            className={textareaClass}
          />
        </Card>

        {/* 1분 기록에서 넘어온 기록이면 그때 남긴 내용도 고칠 수 있게 */}
        {(record.rating || record.emotions.length > 0 || record.oneLiner) && (
          <Card title="함께 남긴 내용">
            <div className="flex flex-col gap-7">
              <Field label="별점" optional>
                <RatingInput value={record.rating} onChange={(rating) => update({ rating })} />
              </Field>
              <Field label="감정" optional>
                <ChipSelect options={chips.emotions} selected={record.emotions} onChange={(emotions) => update({ emotions })} customKind="emotion" />
              </Field>
              <Field label="한 줄 평" optional>
                <AutoTextarea singleLine value={record.oneLiner ?? ""} onChange={(v) => update({ oneLiner: v || undefined })} aria-label="한 줄 평" />
              </Field>
            </div>
          </Card>
        )}

        <Card title="인용 메모" action={<span className="text-xs text-ink-soft">선택 · 문장, 가사, 대사</span>}>
          <QuoteEditor quotes={record.quotes} onChange={(quotes) => update({ quotes })} />
        </Card>

        <div id="points" className="scroll-mt-6">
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
                {askedNoPoints && !shownPoints.length && (
                  <p className="mb-3 text-sm">포인트를 아직 고르지 않으셨어요. 이런 방향은 어떠세요? 골라 두면 그 이야기부터 여쭤볼게요.</p>
                )}
                <RecommendedDirections contentType={record.contentType} onPick={pickDirection} onClose={() => setHelperOpen(false)} />
                {askedNoPoints && !shownPoints.length && (
                  <button type="button" onClick={() => start(true)} className="mt-3 text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
                    포인트 없이 바로 시작할게요
                  </button>
                )}
              </div>
            )}
            <PointPicker direction={direction} contentType={record.contentType} points={record.points} onChange={(points) => update({ points })} />
          </Card>
        </div>
      </div>

      {/* 아래 고정 막대 */}
      <div className="fixed bottom-0 left-60 right-0 z-20 border-t border-line bg-sheet/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-10 py-3">
          <p className={`mr-auto text-sm ${saveError ? "text-terracotta" : "text-ink-soft"}`}>
            {saveError ??
              (savedAt
                ? `${record.status === "done" ? "자동 저장했어요" : "작성 중으로 자동 저장했어요"} · ${savedAt.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`
                : !record.title.trim()
                  ? "콘텐츠 이름을 적으면 인터뷰를 시작할 수 있어요"
                  : "입력하면 자동으로 저장돼요")}
          </p>
          {id && <DeleteRecordButton recordId={record.id} title={record.title} beforeDelete={discard} />}
          <Button size="lg" onClick={() => start()} disabled={starting || !record.title.trim()} icon={<MessageCircle size={17} aria-hidden />}>
            {resuming ? "인터뷰 이어 하기" : "인터뷰 시작"}
          </Button>
        </div>
      </div>
    </>
  );
}

export default function DeepRecordPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">불러오는 중이에요…</p>}>
      <DeepRecordStart />
    </Suspense>
  );
}
