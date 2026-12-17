"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Trash2, X } from "lucide-react";
import { RecordCover } from "@/components/archive/RecordCover";
import { inputClass, textareaClass } from "@/components/record/Field";
import { Button, Chip, Dialog } from "@/components/ui";
import { noteColorOfPoint } from "@/lib/constants";
import { useChips } from "@/lib/chips";
import { IDEA_STATUSES, addIdea, addMemo, contentTypesOf, deleteIdea, formatDate, pointsOf, updateIdea } from "@/lib/ideas";
import { toast } from "@/lib/toast";
import type { Idea, RewindRecord } from "@/lib/types";
import { AiBadge, ideaColor, originText } from "./IdeaCard";

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-xs font-bold text-ink-soft">{children}</p>;
}

function SourceRecord({ record }: { record: RewindRecord }) {
  return (
    <Link href={`/record/${record.id}`} className="flex items-center gap-3 rounded-[18px] bg-sheet p-2.5 pr-4 hover:bg-sheet/70">
      <span className="w-9 shrink-0">
        <RecordCover record={record} compact showDraft={false} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold">{record.title || "제목 없음"}</span>
        <span className="block text-xs font-semibold text-ink-soft">{[record.contentType, record.experiencedAt.replaceAll("-", ".")].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="text-xs font-bold underline underline-offset-4">기록 보기</span>
    </Link>
  );
}

/** 아이디어 상세: 전체 내용, 출처, 메모, 상태 변경, 삭제 */
export function IdeaDetail({
  idea,
  recordsById,
  ideasById,
  onOpenIdea,
  onDeleted,
}: {
  idea: Idea;
  recordsById: Map<string, RewindRecord>;
  ideasById: Map<string, Idea>;
  onOpenIdea: (id: string) => void;
  onDeleted: () => void;
}) {
  const [memo, setMemo] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [title, setTitle] = useState(idea.title ?? "");
  const [content, setContent] = useState(idea.content);
  const records = idea.sourceRecordIds.map((id) => recordsById.get(id)).filter(Boolean) as RewindRecord[];
  const sourceIdeas = (idea.sourceIdeaIds ?? []).map((id) => ideasById.get(id)).filter(Boolean) as Idea[];
  const editableContent = idea.origin === "manual";

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-[24px] bg-sheet">
        <span className="block h-3" style={{ backgroundColor: ideaColor(idea) }} aria-hidden />
        <div className="px-5 pb-5 pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {idea.isAiGenerated && <AiBadge />}
            <span className="text-xs font-semibold text-ink-soft">
              {originText(idea)} · {formatDate(idea.createdAt)}
            </span>
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() !== (idea.title ?? "") && updateIdea(idea.id, { title: title.trim() || undefined })}
            placeholder="제목 (선택)"
            aria-label="제목"
            className="mt-3 w-full bg-transparent text-xl font-extrabold tracking-[-0.02em] placeholder:text-ink-soft/50 focus:outline-none"
          />
          {editableContent ? (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onBlur={() => content.trim() && content.trim() !== idea.content && updateIdea(idea.id, { content: content.trim() })}
              rows={5}
              aria-label="내용"
              className="mt-2 w-full resize-y bg-transparent text-[15px] leading-relaxed focus:outline-none"
            />
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">{idea.content}</p>
          )}
          {!editableContent && !idea.isAiGenerated && <p className="mt-3 text-xs font-medium text-ink-soft">기록에서 가져온 원문 그대로예요.</p>}
          {idea.isAiGenerated && <p className="mt-3 text-xs font-medium text-ink-soft">AI가 재료 카드의 내 말을 엮어 만든 제안이에요.</p>}
        </div>
      </div>

      <div>
        <Label>상태</Label>
        <div className="flex flex-wrap gap-1.5">
          {IDEA_STATUSES.map((s) => (
            <Chip key={s.value} label={s.label} selected={idea.status === s.value} onToggle={() => updateIdea(idea.id, { status: s.value })} />
          ))}
        </div>
      </div>

      {idea.points.length > 0 && (
        <div>
          <Label>관련 포인트</Label>
          <div className="flex flex-wrap gap-1.5">
            {idea.points.map((p) => (
              <Chip key={p} label={p} variant="liked" color={noteColorOfPoint(p)} selected />
            ))}
          </div>
        </div>
      )}

      {records.length > 0 && (
        <div>
          <Label>출처 기록</Label>
          <div className="flex flex-col gap-2">
            {records.map((r) => (
              <SourceRecord key={r.id} record={r} />
            ))}
          </div>
        </div>
      )}

      {sourceIdeas.length > 0 && (
        <div>
          <Label>재료가 된 아이디어</Label>
          <div className="flex flex-col gap-2">
            {sourceIdeas.map((s) => (
              <button key={s.id} type="button" onClick={() => onOpenIdea(s.id)} className="rounded-[18px] bg-sheet px-4 py-3 text-left hover:bg-sheet/70">
                <span className="line-clamp-2 text-sm font-semibold">{s.title || s.content}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <Label>메모</Label>
        {idea.memos.length > 0 && (
          <ul className="mb-3 flex flex-col gap-2">
            {idea.memos.map((m, i) => (
              <li key={i} className="rounded-[18px] bg-sheet px-4 py-3">
                <p className="text-[11px] font-bold text-ink-soft">{formatDate(m.createdAt)}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{m.text}</p>
              </li>
            ))}
          </ul>
        )}
        <textarea value={memo} onChange={(e) => setMemo(e.target.value)} rows={2} className={textareaClass} placeholder="떠오른 생각을 덧붙여 보세요" aria-label="메모 덧붙이기" />
        <div className="mt-2 flex justify-end">
          <Button
            size="sm"
            disabled={!memo.trim()}
            onClick={async () => {
              await addMemo(idea, memo);
              setMemo("");
            }}
          >
            메모 덧붙이기
          </Button>
        </div>
      </div>

      <div className="border-t border-ink/10 pt-5">
        <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} icon={<Trash2 size={14} aria-hidden />}>
          이 아이디어 지우기
        </Button>
      </div>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="아이디어를 지울까요?"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setConfirm(false)}>
              취소
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                await deleteIdea(idea.id);
                setConfirm(false);
                toast("아이디어를 지웠어요.");
                onDeleted();
              }}
            >
              지우기
            </Button>
          </>
        }
      >
        서랍에서만 지워지고, 출처 기록은 그대로 남아요.
      </Dialog>
    </div>
  );
}

/** 새 아이디어 직접 작성: 연결할 기록을 검색해서 붙일 수 있어요 */
export function IdeaEditor({ records, onSaved }: { records: RewindRecord[]; onSaved: (idea: Idea) => void }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [query, setQuery] = useState("");
  const [linked, setLinked] = useState<RewindRecord[]>([]);
  const [points, setPoints] = useState<string[]>([]);
  const [touchedPoints, setTouchedPoints] = useState(false);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return records.filter((r) => !linked.some((l) => l.id === r.id) && [r.title, r.creator].filter(Boolean).join(" ").toLowerCase().includes(q)).slice(0, 6);
  }, [query, records, linked]);

  const chips = useChips();
  const allPoints = chips.points.map((p) => p.label);
  const choosePoints = [...new Set([...pointsOf(linked), ...allPoints])];

  const link = (r: RewindRecord) => {
    const next = [...linked, r];
    setLinked(next);
    setQuery("");
    // 포인트를 직접 고르지 않았다면 연결한 기록의 포인트를 미리 골라 둠
    if (!touchedPoints) setPoints(pointsOf(next));
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Label>제목 (선택)</Label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} aria-label="제목" />
      </div>
      <div>
        <Label>내용</Label>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={5} className={textareaClass} placeholder="떠오른 아이디어를 적어 주세요" aria-label="내용" />
      </div>
      <div>
        <Label>연결할 기록 (선택)</Label>
        {linked.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {linked.map((r) => (
              <span key={r.id} className="inline-flex h-9 items-center gap-1 rounded-full bg-ink pl-3.5 pr-2 text-sm font-bold text-sheet">
                {r.title}
                <button type="button" aria-label={`${r.title} 연결 빼기`} onClick={() => setLinked(linked.filter((l) => l.id !== r.id))} className="rounded-full p-0.5 hover:bg-sheet/20">
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} pl-10`} placeholder="작품 이름으로 찾기" aria-label="연결할 기록 찾기" />
        </div>
        {results.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 rounded-[18px] bg-sheet p-1.5">
            {results.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => link(r)} className="flex w-full items-center gap-3 rounded-[14px] px-2 py-1.5 text-left hover:bg-paper">
                  <span className="w-7 shrink-0">
                    <RecordCover record={r} compact showDraft={false} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{r.title}</span>
                  <Plus size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim() && !results.length && <p className="mt-2 text-xs font-medium text-ink-soft">찾는 기록이 없어요.</p>}
      </div>
      <div>
        <Label>관련 포인트 (선택)</Label>
        <div className="flex flex-wrap gap-1.5">
          {choosePoints.map((p) => (
            <Chip
              key={p}
              label={p}
              variant="liked"
              color={noteColorOfPoint(p)}
              selected={points.includes(p)}
              onToggle={() => {
                setTouchedPoints(true);
                setPoints(points.includes(p) ? points.filter((x) => x !== p) : [...points, p]);
              }}
            />
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          disabled={!content.trim()}
          onClick={async () => {
            const idea = await addIdea({ content, title, origin: "manual", records: linked, points, contentTypes: contentTypesOf(linked) });
            toast("아이디어 서랍에 넣었어요.");
            onSaved(idea);
          }}
        >
          서랍에 넣기
        </Button>
      </div>
    </div>
  );
}
