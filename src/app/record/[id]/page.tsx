"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, Check, FolderPlus, MessageCircle, Pencil, Star, Trash2 } from "lucide-react";
import { Button, ButtonLink, Card, Chip, Dialog, MaskingTape } from "@/components/ui";
import { RecordCover } from "@/components/archive/RecordCover";
import { inputClass } from "@/components/record/Field";
import { MODE_LABELS, editHref, recordHref } from "@/lib/archive";
import { createFolder, db, deleteRecord, saveRecord, setRecordInFolder } from "@/lib/db";
import { answerToText, planSlots } from "@/lib/interview";
import { WATCH_STATUSES, noteColorOfPoint } from "@/lib/constants";
import { useImageUrl } from "@/lib/useImageUrl";
import type { InterviewTurn, RewindRecord } from "@/lib/types";

function Photo({ id }: { id: string }) {
  const url = useImageUrl(id);
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="첨부 사진" className="h-32 w-32 rounded-[4px] border border-line object-cover" />
    </a>
  ) : null;
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="mb-2 text-sm text-ink-soft">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function SuggestTag() {
  return <span className="ml-1 rounded-[2px] border border-dashed border-ink-soft/60 px-1 text-[11px] text-ink-soft">제안</span>;
}

/** 인터뷰 질문과 답 (분석 카드는 6단계에서 만들어짐) */
function InterviewLog({ turns }: { turns: InterviewTurn[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {turns.map((t) => (
        <li key={t.id}>
          <p className="text-sm text-ink-soft">Q. {t.question}</p>
          <p className="mt-1 whitespace-pre-wrap">{answerToText(t)}</p>
        </li>
      ))}
    </ol>
  );
}

/** 폴더에 넣기 창: 체크로 넣고 빼기, 새 폴더 바로 만들기 */
function FolderDialog({ record, onClose }: { record: RewindRecord; onClose: () => void }) {
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const [name, setName] = useState("");
  const add = async () => {
    if (!name.trim()) return;
    const f = await createFolder(name);
    await setRecordInFolder(record.id, f.id, true);
    setName("");
  };
  return (
    <Dialog open onClose={onClose} title="폴더에 넣기" footer={<Button onClick={onClose}>완료</Button>}>
      <ul className="mb-4 flex max-h-64 flex-col gap-1 overflow-y-auto">
        {folders?.length === 0 && <li className="py-2 text-sm text-ink-soft">아직 폴더가 없어요. 아래에서 만들어 주세요.</li>}
        {folders?.map((f) => {
          const inside = record.folderIds.includes(f.id);
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => setRecordInFolder(record.id, f.id, !inside)}
                aria-pressed={inside}
                className="flex w-full items-center gap-3 rounded-[3px] px-2 py-2 text-left hover:bg-paper"
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-[3px] border ${inside ? "border-navy bg-navy text-sheet" : "border-line bg-sheet"}`}>
                  {inside && <Check size={13} />}
                </span>
                {f.name}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && add()}
          placeholder="새 폴더 이름"
          className={`${inputClass} h-9`}
        />
        <Button variant="secondary" size="md" className="h-9 shrink-0" onClick={add} disabled={!name.trim()} icon={<FolderPlus size={15} aria-hidden />}>
          만들기
        </Button>
      </div>
    </Dialog>
  );
}

/** 기록 상세 화면 (분석 카드는 6단계에서 추가) */
export default function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const record = useLiveQuery(() => db.records.get(id), [id], null);
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const turns = useLiveQuery(() => db.interviewTurns.where("recordId").equals(id).sortBy("order"), [id]) ?? [];
  const [dialog, setDialog] = useState<"folder" | "delete" | null>(null);

  if (record === null) return <p className="text-ink-soft">불러오는 중이에요…</p>;
  if (!record) {
    return (
      <Card>
        기록을 찾지 못했어요. 이미 지워졌을 수 있어요.{" "}
        <Link href="/archive" className="text-navy underline">
          아카이브로
        </Link>
      </Card>
    );
  }

  const liked = record.points.filter((p) => p.type === "liked");
  const disliked = record.points.filter((p) => p.type === "disliked");
  const watch = WATCH_STATUSES.find((s) => s.value === record.watchStatus)?.label;
  const quotes = record.quotes.filter((q) => q.text.trim());
  const myFolders = (folders ?? []).filter((f) => record.folderIds.includes(f.id));
  const edit = record.status === "draft" ? recordHref(record) : editHref(record);
  const answeredTurns = turns.filter((t) => t.status === "answered");
  // 건너뛰었거나 잘 모르겠다고 한 질문 (쉬운 질문으로 바꿔서 답했으면 제외) → 6단계 생각 씨앗 후보
  const openTurns = turns.filter(
    (t) => (t.status === "skipped" || t.status === "unsure") && !turns.some((r) => r.replacedFromTurnId === t.id && r.status === "answered"),
  );
  const usedSlots = turns.reduce((m, t) => Math.max(m, t.slot ?? -1), -1) + 1;
  const canAskMore = usedSlots < planSlots(record).length;

  // "더 이야기해 볼까요?": 같은 기록에 인터뷰를 이어서 시작 (1분 기록은 심층 기록으로 전환)
  const startInterview = async () => {
    if (record.mode === "quick") await saveRecord({ ...record, mode: "deep" });
    router.push(`/record/deep/interview?id=${record.id}&start=1`);
  };

  return (
    <>
      <Link href="/archive" className="mb-6 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft size={15} aria-hidden /> 아카이브
      </Link>

      <div className="grid grid-cols-[240px_1fr] items-start gap-10">
        <div className="sticky top-10">
          <RecordCover record={record} />
          <dl className="mt-5 flex flex-col gap-2 text-sm">
            {[
              ["종류", record.contentType ?? "기타"],
              ["제작자", record.creator],
              ["감상일", record.experiencedAt],
              ["감상 상태", record.watchStatus === "dropped" && record.droppedAt ? `${watch} (${record.droppedAt})` : watch],
              ["기록 방식", MODE_LABELS[record.mode]],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-16 shrink-0 text-ink-soft">{k}</dt>
                  <dd className="min-w-0 break-words">{v}</dd>
                </div>
              ))}
          </dl>
        </div>

        <div className="min-w-0">
          <div className="mb-6 flex items-start gap-4">
            <div className="mr-auto min-w-0">
              <h1 className="break-keep text-3xl font-bold tracking-tight">{record.title || "제목 없음"}</h1>
              {record.rating ? (
                <p className="mt-2 flex items-center gap-1 text-[15px]">
                  <Star size={17} className="fill-olive text-olive" aria-hidden /> {record.rating.toFixed(1)}
                </p>
              ) : null}
            </div>
            {/* 상단 메뉴 */}
            <div className="flex shrink-0 gap-1">
              <ButtonLink href={edit} variant="ghost" size="sm" icon={<Pencil size={15} aria-hidden />}>
                {record.status === "draft" ? "이어서 쓰기" : "수정"}
              </ButtonLink>
              <Button variant="ghost" size="sm" onClick={() => setDialog("folder")} icon={<FolderPlus size={15} aria-hidden />}>
                폴더에 넣기
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setDialog("delete")} icon={<Trash2 size={15} aria-hidden />}>
                삭제
              </Button>
            </div>
          </div>

          {/* 수첩 한 페이지 */}
          <section className="relative rounded-[5px] border border-line bg-sheet px-8 py-8 shadow-paper">
            <MaskingTape color="sage" rotate={-2} width={90} className="absolute -top-3 left-8" />
            <dl className="flex flex-col gap-7 text-[15px]">
              {record.oneLiner && (
                <Item label="한 줄 평">
                  <p className="text-xl font-semibold leading-snug">{record.oneLiner}</p>
                </Item>
              )}
              {record.firstImpression && (
                <Item label="첫인상">
                  <p className="whitespace-pre-wrap leading-relaxed">{record.firstImpression}</p>
                </Item>
              )}
              {record.freeText && (
                <Item label="자유 기록">
                  <p className="whitespace-pre-wrap leading-relaxed">{record.freeText}</p>
                </Item>
              )}
              {answeredTurns.length > 0 && (
                <Item label="AI 인터뷰">
                  <InterviewLog turns={answeredTurns} />
                </Item>
              )}
              {openTurns.length > 0 && (
                <Item label="아직 답하지 않은 질문">
                  <ul className="flex flex-col gap-1.5 text-ink-soft">
                    {openTurns.map((t) => (
                      <li key={t.id}>· {t.question}</li>
                    ))}
                  </ul>
                </Item>
              )}
              {record.emotions.length > 0 && (
                <Item label="감정">
                  <div className="flex flex-wrap gap-2">
                    {record.emotions.map((e) => (
                      <Chip key={e} label={e} selected />
                    ))}
                  </div>
                </Item>
              )}
              {liked.length > 0 && (
                <Item label="좋았던 포인트">
                  <div className="flex flex-wrap items-center gap-2">
                    {liked.map((p) => (
                      <span key={p.point} className="inline-flex items-center">
                        <Chip label={p.point} variant="liked" color={noteColorOfPoint(p.point)} selected />
                        {!p.confirmed && <SuggestTag />}
                      </span>
                    ))}
                  </div>
                </Item>
              )}
              {disliked.length > 0 && (
                <Item label="아쉬웠던 포인트">
                  <div className="flex flex-col gap-2">
                    {disliked.map((p) => (
                      <div key={p.point} className="flex flex-wrap items-center gap-2">
                        <Chip label={p.point} variant="disliked" selected />
                        {p.reasons?.length ? <span className="text-sm text-terracotta">{p.reasons.join(", ")}</span> : null}
                        {!p.confirmed && <SuggestTag />}
                      </div>
                    ))}
                  </div>
                </Item>
              )}
              {quotes.length > 0 && (
                <Item label="인용 메모">
                  <div className="flex flex-col gap-4">
                    {quotes.map((q) => (
                      <blockquote key={q.id} className="border-l-2 border-note-pink pl-4">
                        <p className="whitespace-pre-wrap">{q.text}</p>
                        <p className="mt-1 text-xs text-ink-soft">{[q.kind, q.location, q.note].filter(Boolean).join(" · ")}</p>
                      </blockquote>
                    ))}
                  </div>
                </Item>
              )}
              {record.photoIds.length > 0 && (
                <Item label="첨부 사진">
                  <div className="flex flex-wrap gap-3">
                    {record.photoIds.map((pid) => (
                      <Photo key={pid} id={pid} />
                    ))}
                  </div>
                </Item>
              )}
              {record.sourceUrl && (
                <Item label="링크">
                  <a href={record.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-navy underline underline-offset-4">
                    {record.sourceUrl}
                  </a>
                </Item>
              )}
              {myFolders.length > 0 && (
                <Item label="들어 있는 폴더">
                  <div className="flex flex-wrap gap-2">
                    {myFolders.map((f) => (
                      <Link key={f.id} href={`/archive?view=folder&folder=${f.id}`} className="rounded-[3px] border border-line bg-paper px-2.5 py-1 text-sm hover:border-ink-soft">
                        {f.name}
                      </Link>
                    ))}
                  </div>
                </Item>
              )}
            </dl>
            {!record.oneLiner && !record.emotions.length && !record.points.length && !quotes.length && !record.freeText && !record.firstImpression && !answeredTurns.length && (
              <p className="text-ink-soft">아직 이름만 남긴 기록이에요. 떠오르는 게 있으면 언제든 덧붙여 주세요.</p>
            )}
          </section>

          {record.status === "done" && canAskMore && (
            <div className="mt-10 flex flex-col items-center gap-2">
              <Button variant="secondary" size="lg" onClick={startInterview} icon={<MessageCircle size={17} aria-hidden />}>
                {turns.length ? "AI 질문 이어서 받기" : record.mode === "free" ? "AI 질문 받아 보기" : "더 이야기해 볼까요?"}
              </Button>
              <p className="text-xs text-ink-soft">
                {record.mode === "quick" ? "같은 기록에 AI 인터뷰를 이어서 해요. 심층 기록으로 바뀌어요." : "같은 기록에 AI 인터뷰를 이어서 해요."}
              </p>
            </div>
          )}
        </div>
      </div>

      {dialog === "folder" && <FolderDialog record={record} onClose={() => setDialog(null)} />}
      <Dialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        title="기록을 지울까요?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              취소
            </Button>
            <Button
              className="!border-terracotta !bg-terracotta"
              onClick={async () => {
                await deleteRecord(record.id);
                router.push("/archive");
              }}
            >
              지우기
            </Button>
          </>
        }
      >
        &quot;{record.title || "제목 없음"}&quot; 기록과 사진이 모두 지워지고, 폴더와 취향 지도에서도 빠져요. 지운 기록은 되돌릴 수 없어요.
      </Dialog>
    </>
  );
}
