"use client";

import { Suspense, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ImagePlus, Link2, Quote } from "lucide-react";
import { Button, Card, PageHeader } from "@/components/ui";
import { ChipSelect } from "@/components/record/ChipSelect";
import { ContentInfoSection } from "@/components/record/ContentInfoSection";
import { Field } from "@/components/record/Field";
import { PhotosInput } from "@/components/record/PhotosInput";
import { PointPicker } from "@/components/record/PointPicker";
import { QuoteEditor } from "@/components/record/QuoteEditor";
import { RatingInput } from "@/components/record/RatingInput";
import { SaveBar } from "@/components/record/SaveBar";
import { EMOTIONS } from "@/lib/constants";
import { newId } from "@/lib/db";
import { useRecordEditor } from "@/lib/useRecordEditor";
import { celebrate } from "@/lib/toast";
import { DeleteRecordButton } from "@/components/record/DeleteRecordButton";

const QUOTA_MESSAGE = "브라우저 저장 공간이 부족해요. 사진을 줄이거나, 설정에서 데이터를 내보낸 뒤 정리해 주세요.";

function Fold({ title, hint, open, onToggle, children }: { title: string; hint?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="rounded-[5px] border border-line bg-sheet shadow-paper">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between px-6 py-5 text-left">
        <span className="text-base font-semibold">
          {title}
          {hint && <span className="ml-2 text-xs font-normal text-ink-soft">{hint}</span>}
        </span>
        <ChevronDown size={18} className={`text-ink-soft transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="px-6 pb-6">{children}</div>}
    </section>
  );
}

function FreeRecordEditor() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id");
  const { record, notFound, patch, complete, discard, savedAt, saveError, setSaveError } = useRecordEditor("free", id, (newRecordId) =>
    router.replace(`/record/free?id=${newRecordId}`, { scroll: false }),
  );
  const [infoOpen, setInfoOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  if (notFound) return <Card>기록을 찾지 못했어요. 이미 지워졌을 수 있어요.</Card>;
  if (!record) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const onError = (m: string) => setSaveError(m === "quota" ? QUOTA_MESSAGE : m);
  const showPhotos = photosOpen || record.photoIds.length > 0;
  const hasContent = !!record.title.trim() || !!record.freeText?.trim();
  const moreCount = (record.rating ? 1 : 0) + record.emotions.length + record.points.length;

  const openLink = () => {
    setInfoOpen(true);
    setTimeout(() => {
      const el = document.getElementById("free-link-input");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus();
    }, 0);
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
      <PageHeader title="자유 기록" description="빈 페이지에 떠오르는 대로 적어 주세요. 정해진 형식은 없고, 제목을 비워 둬도 저장돼요." />

      <div className="flex flex-col gap-6 pb-28">
        {/* 빈 페이지 */}
        <section className="rounded-[5px] border border-line bg-sheet px-10 pb-8 pt-9 shadow-paper">
          <input
            value={record.title}
            onChange={(e) => patch({ title: e.target.value })}
            placeholder="무엇에 대한 기록인가요? (비워 둬도 돼요)"
            aria-label="콘텐츠 이름"
            className="w-full bg-transparent text-2xl font-bold tracking-tight placeholder:font-semibold placeholder:text-ink-soft/50 focus:outline-none"
          />
          <textarea
            value={record.freeText ?? ""}
            onChange={(e) => patch({ freeText: e.target.value })}
            placeholder="본 것, 들은 것, 느낀 것을 자유롭게 적어 주세요."
            aria-label="본문"
            className="mt-6 block min-h-[45vh] w-full resize-none bg-transparent text-[16px] leading-8 placeholder:text-ink-soft/60 focus:outline-none [field-sizing:content]"
            style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 31px, var(--color-grid) 31px 32px)", backgroundAttachment: "local" }}
          />

          {/* 본문 아래 블록 */}
          {showPhotos && (
            <div className="mt-8">
              <p className="mb-2 text-sm font-semibold">사진</p>
              <PhotosInput ids={record.photoIds} onChange={(photoIds) => patch({ photoIds })} onError={onError} />
            </div>
          )}
          {record.quotes.length > 0 && (
            <div className="mt-8">
              <p className="mb-2 text-sm font-semibold">인용 메모</p>
              <QuoteEditor quotes={record.quotes} onChange={(quotes) => patch({ quotes })} />
            </div>
          )}
          {record.sourceUrl && (
            <p className="mt-8 flex items-center gap-2 text-sm">
              <Link2 size={15} className="text-ink-soft" aria-hidden />
              <a href={record.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-navy underline underline-offset-4">
                {record.sourceUrl}
              </a>
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-2 border-t border-dashed border-line pt-5">
            <span className="mr-1 self-center text-sm text-ink-soft">본문에 더하기</span>
            {!showPhotos && (
              <Button variant="secondary" size="sm" icon={<ImagePlus size={15} aria-hidden />} onClick={() => setPhotosOpen(true)}>
                사진
              </Button>
            )}
            {record.quotes.length === 0 && (
              <Button variant="secondary" size="sm" icon={<Quote size={15} aria-hidden />} onClick={() => patch({ quotes: [{ id: newId(), text: "", kind: "문장" }] })}>
                인용 메모
              </Button>
            )}
            <Button variant="secondary" size="sm" icon={<Link2 size={15} aria-hidden />} onClick={openLink}>
              링크
            </Button>
          </div>
        </section>

        <Fold title="콘텐츠 정보" hint="종류, 제작자, 감상일, 표지·링크" open={infoOpen} onToggle={() => setInfoOpen(!infoOpen)}>
          <ContentInfoSection record={record} patch={patch} onError={onError} hideTitle hidePhotos linkInputId="free-link-input" />
        </Fold>

        <Fold title="별점 · 감정 · 포인트" hint={moreCount ? `${moreCount}개 골랐어요` : "선택"} open={moreOpen} onToggle={() => setMoreOpen(!moreOpen)}>
          <div className="flex flex-col gap-7">
            <Field label="별점" optional>
              <RatingInput value={record.rating} onChange={(rating) => patch({ rating })} />
            </Field>
            <Field label="감정" optional>
              <ChipSelect options={EMOTIONS} selected={record.emotions} onChange={(emotions) => patch({ emotions })} customKind="emotion" />
            </Field>
            <PointPicker direction="both" contentType={record.contentType} points={record.points} onChange={(points) => patch({ points })} />
            <p className="text-xs text-ink-soft">고르지 않아도 괜찮아요. 저장하면 글을 읽고 좋았던 점과 아쉬웠던 점을 제안해 드려요.</p>
          </div>
        </Fold>

        <Card>
          <label className="flex cursor-pointer items-start gap-4">
            <span className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center">
              <input type="checkbox" role="switch" checked={!!record.noAnalysis} onChange={(e) => patch({ noAnalysis: e.target.checked || undefined })} className="peer sr-only" />
              <span className="absolute inset-0 rounded-full bg-line transition-colors peer-checked:bg-navy" />
              <span className="absolute left-0.5 h-5 w-5 rounded-full bg-sheet shadow transition-transform peer-checked:translate-x-5" />
            </span>
            <span>
              <span className="block font-semibold">분석하지 않기</span>
              <span className="text-sm text-ink-soft">켜면 AI 분석을 하지 않고, 취향 지도에도 반영하지 않아요. 일기처럼 남겨 두고 싶을 때 써 주세요.</span>
            </span>
          </label>
        </Card>
      </div>

      <SaveBar
        extra={id ? <DeleteRecordButton recordId={record.id} title={record.title} beforeDelete={discard} /> : undefined}
        status={record.status}
        savedAt={savedAt}
        error={saveError}
        disabled={saving || !hasContent}
        onSave={onSave}
        hint="제목이나 본문 중 하나만 있어도 저장할 수 있어요"
      />
    </>
  );
}

export default function FreeRecordPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">불러오는 중이에요…</p>}>
      <FreeRecordEditor />
    </Suspense>
  );
}
