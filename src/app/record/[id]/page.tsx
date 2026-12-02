"use client";

import { use } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { MessageCircle, Pencil, Star } from "lucide-react";
import { AutoCover, ButtonLink, Card, Chip, MaskingTape, PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import { WATCH_STATUSES, noteColorOfPoint } from "@/lib/constants";
import { useImageUrl } from "@/lib/useImageUrl";

function Photo({ id }: { id: string }) {
  const url = useImageUrl(id);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="첨부 사진" className="h-32 w-32 rounded-[4px] border border-line object-cover" /> : null;
}

/**
 * 기록 보기 (임시 버전).
 * 2단계에서 저장이 잘 됐는지 확인하는 용도이고, 3단계에서 기록 상세 화면으로 다듬습니다.
 */
export default function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const record = useLiveQuery(() => db.records.get(id), [id], null);
  const coverUrl = useImageUrl(record?.coverImageId);

  if (record === null) return <p className="text-ink-soft">불러오는 중이에요…</p>;
  if (!record) {
    return (
      <Card>
        기록을 찾지 못했어요.{" "}
        <Link href="/" className="text-navy underline">
          홈으로
        </Link>
      </Card>
    );
  }

  const liked = record.points.filter((p) => p.type === "liked");
  const disliked = record.points.filter((p) => p.type === "disliked");
  const watch = WATCH_STATUSES.find((s) => s.value === record.watchStatus)?.label;

  return (
    <>
      <PageHeader
        title={record.title || "제목 없음"}
        description={[record.contentType, record.creator, record.experiencedAt, watch].filter(Boolean).join(" · ")}
        action={
          <ButtonLink href={`/record/quick?id=${record.id}`} variant="secondary" icon={<Pencil size={15} aria-hidden />}>
            수정하기
          </ButtonLink>
        }
      />

      <div className="grid grid-cols-[220px_1fr] items-start gap-8">
        <div className="relative">
          {record.status === "draft" && <MaskingTape label="작성 중" color="pink" rotate={-4} className="absolute -top-3 left-3 z-10" />}
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="표지" className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover shadow-paper" />
          ) : (
            <AutoCover title={record.title} contentType={record.contentType} creator={record.creator} />
          )}
        </div>

        <Card>
          <dl className="flex flex-col gap-5 text-[15px]">
            {record.rating && (
              <div>
                <dt className="mb-1 text-sm text-ink-soft">별점</dt>
                <dd className="flex items-center gap-1">
                  <Star size={18} className="fill-olive text-olive" aria-hidden /> {record.rating.toFixed(1)}
                </dd>
              </div>
            )}
            {record.oneLiner && (
              <div>
                <dt className="mb-1 text-sm text-ink-soft">한 줄 평</dt>
                <dd className="text-lg font-semibold">{record.oneLiner}</dd>
              </div>
            )}
            {record.emotions.length > 0 && (
              <div>
                <dt className="mb-2 text-sm text-ink-soft">감정</dt>
                <dd className="flex flex-wrap gap-2">
                  {record.emotions.map((e) => <Chip key={e} label={e} selected />)}
                </dd>
              </div>
            )}
            {liked.length > 0 && (
              <div>
                <dt className="mb-2 text-sm text-ink-soft">좋았던 포인트</dt>
                <dd className="flex flex-wrap gap-2">
                  {liked.map((p) => <Chip key={p.point} label={p.point} variant="liked" color={noteColorOfPoint(p.point)} selected />)}
                </dd>
              </div>
            )}
            {disliked.length > 0 && (
              <div>
                <dt className="mb-2 text-sm text-ink-soft">아쉬웠던 포인트</dt>
                <dd className="flex flex-col gap-2">
                  {disliked.map((p) => (
                    <div key={p.point} className="flex flex-wrap items-center gap-2">
                      <Chip label={p.point} variant="disliked" selected />
                      {p.reasons?.length ? <span className="text-sm text-terracotta">{p.reasons.join(", ")}</span> : null}
                    </div>
                  ))}
                </dd>
              </div>
            )}
            {record.quotes.filter((q) => q.text.trim()).length > 0 && (
              <div>
                <dt className="mb-2 text-sm text-ink-soft">인용 메모</dt>
                <dd className="flex flex-col gap-3">
                  {record.quotes.filter((q) => q.text.trim()).map((q) => (
                    <blockquote key={q.id} className="border-l-2 border-note-pink pl-4">
                      <p className="whitespace-pre-wrap">{q.text}</p>
                      <p className="mt-1 text-xs text-ink-soft">{[q.kind, q.location, q.note].filter(Boolean).join(" · ")}</p>
                    </blockquote>
                  ))}
                </dd>
              </div>
            )}
            {record.photoIds.length > 0 && (
              <div>
                <dt className="mb-2 text-sm text-ink-soft">첨부 사진</dt>
                <dd className="flex flex-wrap gap-3">
                  {record.photoIds.map((pid) => <Photo key={pid} id={pid} />)}
                </dd>
              </div>
            )}
            {record.sourceUrl && (
              <div>
                <dt className="mb-1 text-sm text-ink-soft">링크</dt>
                <dd>
                  <a href={record.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-navy underline underline-offset-4">
                    {record.sourceUrl}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </Card>
      </div>

      <div className="mt-10 flex flex-col items-center gap-2">
        <button type="button" disabled className="inline-flex h-12 items-center gap-2 rounded-[3px] border border-navy px-6 text-navy opacity-50">
          <MessageCircle size={17} aria-hidden /> 더 이야기해 볼까요?
        </button>
        <p className="text-xs text-ink-soft">AI 인터뷰는 5단계에서 연결돼요.</p>
      </div>
    </>
  );
}
