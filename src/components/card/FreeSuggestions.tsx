"use client";

import { useState } from "react";
import { Check, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { NOTE_COLORS, noteColorOfPoint } from "@/lib/constants";
import { newId, saveRecord } from "@/lib/db";
import { findLinks } from "@/lib/links";
import { josa } from "@/lib/josa";
import type { RewindRecord } from "@/lib/types";

/** 확인(체크) / 지우기(X) 가 붙은 제안 칩. 누르면 원문 근거를 하이라이트 */
function SuggestChip({ label, color, evidence, onConfirm, onRemove, onShow }: {
  label: string; color?: string; evidence?: string; onConfirm: () => void; onRemove: () => void; onShow: (s: string) => void;
}) {
  return (
    <span className="inline-flex items-center overflow-hidden rounded-full border border-dashed border-ink-soft/60 bg-sheet text-sm">
      <button
        type="button"
        onClick={() => evidence && onShow(evidence)}
        title={evidence ? `근거: ${evidence}` : undefined}
        className="px-2.5 py-1.5 hover:bg-ink/5"
        style={color ? { backgroundColor: color } : undefined}
      >
        {label}
      </button>
      <button type="button" onClick={onConfirm} aria-label={`${label} 맞아요`} title="맞아요" className="border-l border-dashed border-ink-soft/50 px-1.5 py-1.5 text-olive hover:bg-olive/10">
        <Check size={14} aria-hidden />
      </button>
      <button type="button" onClick={onRemove} aria-label={`${label} 지우기`} title="지우기" className="border-l border-dashed border-ink-soft/50 px-1.5 py-1.5 text-ink-soft hover:bg-terracotta/10 hover:text-terracotta">
        <X size={14} aria-hidden />
      </button>
    </span>
  );
}

function quoted(list: string[]) {
  return list.map((s) => `'${s}'`).join(", ");
}

/** 자유 기록 제안 칩 (지시서 6.4). 원문은 그대로 두고 칩만 확인·지우기 */
export function FreeSuggestions({ record, working, failed, onRetry, onHighlight }: {
  record: RewindRecord; working: boolean; failed: boolean; onRetry: () => void; onHighlight: (excerpt: string) => void;
}) {
  const s = record.freeSuggestions;
  const [kind, setKind] = useState<"liked" | "disliked" | "emotion">("liked");
  const [custom, setCustom] = useState("");
  const liked = record.points.filter((p) => !p.confirmed && p.type === "liked");
  const disliked = record.points.filter((p) => !p.confirmed && p.type === "disliked");
  const emotions = s?.emotions ?? [];
  const quotes = s?.quotes ?? [];
  const hasAny = liked.length || disliked.length || emotions.length || quotes.length || s?.title;
  const update = (p: Partial<RewindRecord>) => saveRecord({ ...record, ...p });
  const setSug = (p: Partial<NonNullable<RewindRecord["freeSuggestions"]>>) => s && update({ freeSuggestions: { ...s, ...p } });

  const confirmPoint = async (point: string, type: "liked" | "disliked") => {
    const points = record.points.map((p) => (p.point === point && p.type === type ? { ...p, confirmed: true } : p));
    await update({ points });
    // 제안 포인트 칩을 모두 확인하면 이어지는 기록도 찾아요 (하루 횟수를 아끼려고 마지막 칩에서 한 번만)
    if (!points.some((p) => !p.confirmed)) void findLinks(record.id);
  };
  const removePoint = (point: string, type: "liked" | "disliked") =>
    update({ points: record.points.filter((p) => !(p.point === point && p.type === type && !p.confirmed)) });

  const addCustom = () => {
    const v = custom.trim();
    if (!v) return;
    if (kind === "emotion") {
      if (!record.emotions.includes(v)) update({ emotions: [...record.emotions, v], freeSuggestions: s && { ...s, emotions: emotions.filter((e) => e !== v) } });
    } else {
      const rest = record.points.filter((p) => !(p.point === v && p.type === kind));
      update({ points: [...rest, { point: v, type: kind, confirmed: true }] });
    }
    setCustom("");
  };

  if (working && !s) {
    return <p className="rounded-2xl border border-dashed border-line px-5 py-4 text-sm text-ink-soft">글을 읽고 포인트와 감정을 찾고 있어요…</p>;
  }
  if (failed && !s) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-terracotta/50 px-5 py-4 text-sm">
        <span className="mr-auto">제안을 만들지 못했어요.</span>
        <Button size="sm" variant="secondary" onClick={onRetry}>다시 시도</Button>
      </div>
    );
  }
  if (!s) return null;

  return (
    <section className="rounded-[28px] border border-dashed border-ink-soft/50 bg-note-yellow/25 px-6 py-5" aria-label="자유 기록 제안">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Sparkles size={15} aria-hidden /> {s.generatedBy === "ai" ? "AI 제안" : "글에서 찾은 단어로 만든 제안"}
        <span className="font-normal text-ink-soft">· 원문은 그대로예요. 맞으면 ✓, 아니면 ✕ 를 눌러 주세요.</span>
      </p>

      <div className="mt-4 flex flex-col gap-4 text-[15px]">
        {s.title && (
          <div className="flex flex-wrap items-center gap-2">
            <span>&lsquo;{s.title}&rsquo;에 대한 기록인가요?</span>
            <Button size="sm" variant="secondary" onClick={() => update({ title: s.title!, freeSuggestions: { ...s, title: undefined } })}>네, 맞아요</Button>
            <Button size="sm" variant="ghost" onClick={() => setSug({ title: undefined })}>아니에요</Button>
          </div>
        )}
        {liked.length > 0 && (
          <div>
            <p className="mb-2">이 글에서 {quoted(liked.map((p) => p.point))}{josa(liked[liked.length - 1].point, "이", "가").slice(liked[liked.length - 1].point.length)} 좋았던 것 같아요. 맞나요?</p>
            <div className="flex flex-wrap gap-2">
              {liked.map((p) => (
                <SuggestChip key={p.point} label={p.point} color={NOTE_COLORS[noteColorOfPoint(p.point)]} evidence={s.evidence[`liked:${p.point}`]}
                  onConfirm={() => confirmPoint(p.point, "liked")} onRemove={() => removePoint(p.point, "liked")} onShow={onHighlight} />
              ))}
            </div>
          </div>
        )}
        {disliked.length > 0 && (
          <div>
            <p className="mb-2">{quoted(disliked.map((p) => p.point))} 쪽은 아쉬웠던 것 같아요. 맞나요?</p>
            <div className="flex flex-wrap gap-2">
              {disliked.map((p) => (
                <SuggestChip key={p.point} label={p.reasons?.length ? `${p.point} · ${p.reasons.join(", ")}` : p.point} evidence={s.evidence[`disliked:${p.point}`]}
                  onConfirm={() => confirmPoint(p.point, "disliked")} onRemove={() => removePoint(p.point, "disliked")} onShow={onHighlight} />
              ))}
            </div>
          </div>
        )}
        {emotions.length > 0 && (
          <div>
            <p className="mb-2">이런 감정이 느껴져요.</p>
            <div className="flex flex-wrap gap-2">
              {emotions.map((e) => (
                <SuggestChip key={e} label={e} evidence={s.evidence[`emotion:${e}`]}
                  onConfirm={() => update({ emotions: [...record.emotions, e], freeSuggestions: { ...s, emotions: emotions.filter((x) => x !== e) } })}
                  onRemove={() => setSug({ emotions: emotions.filter((x) => x !== e) })} onShow={onHighlight} />
              ))}
            </div>
          </div>
        )}
        {quotes.length > 0 && (
          <div>
            <p className="mb-2">인용 메모로 남길까요?</p>
            <div className="flex flex-col gap-2">
              {quotes.map((q) => (
                <div key={q}>
                  <SuggestChip label={`“${q}”`} evidence={q}
                    onConfirm={() => update({ quotes: [...record.quotes, { id: newId(), text: q, kind: "문장" }], freeSuggestions: { ...s, quotes: quotes.filter((x) => x !== q) } })}
                    onRemove={() => setSug({ quotes: quotes.filter((x) => x !== q) })} onShow={onHighlight} />
                </div>
              ))}
            </div>
          </div>
        )}
        {!hasAny && <p className="text-sm text-ink-soft">지금은 남은 제안이 없어요. 필요한 건 아래에서 직접 더할 수 있어요.</p>}

        <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-4">
          <span className="text-sm text-ink-soft">직접 추가</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={`${inputClass} !h-9 !w-36 !py-0`} aria-label="추가할 종류">
            <option value="liked">좋았던 포인트</option>
            <option value="disliked">아쉬웠던 포인트</option>
            <option value="emotion">감정</option>
          </select>
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) addCustom(); }}
            placeholder="예: 가사, 여운"
            className={`${inputClass} !h-9 !w-52`}
            aria-label="직접 추가할 내용"
          />
          <Button size="sm" variant="secondary" onClick={addCustom} disabled={!custom.trim()} icon={<Plus size={14} aria-hidden />}>추가</Button>
        </div>
      </div>
    </section>
  );
}
