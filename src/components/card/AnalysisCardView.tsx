"use client";

import { useState } from "react";
import { Check, FileSearch, Pencil, Plus, RefreshCw, Share2, Sprout, X } from "lucide-react";
import { Button, Chip, MaskingTape } from "@/components/ui";
import { inputClass, textareaClass } from "@/components/record/Field";
import { CARD_KEYS, describeSource, type CardKey } from "@/lib/card";
import { noteColorOfPoint } from "@/lib/constants";
import { db } from "@/lib/db";
import { DrawerButton } from "@/components/ideas/DrawerButton";
import { ShareDialog } from "@/components/share/ShareDialog";
import type { AnalysisCard, CardField, InterviewTurn, RewindRecord } from "@/lib/types";

type Props = {
  record: RewindRecord;
  turns: InterviewTurn[];
  card: AnalysisCard;
  aiReady: boolean;
  working: boolean;
  onRegenerate: () => void;
  /** 자유 기록 원문에서 근거 구절을 하이라이트 */
  onHighlight: (excerpt: string) => void;
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="mb-2 text-sm text-ink-soft">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** 카드 문장 하나: 근거 아이콘, 추정 표시 */
function FieldLine({ field, record, turns, onHighlight, big }: { field: CardField; record: RewindRecord; turns: InterviewTurn[]; onHighlight: (s: string) => void; big?: boolean }) {
  const isImprovement = field.key === "improvement_idea";
  const [open, setOpen] = useState(false);
  const sources = field.source.map((s) => describeSource(s, record, turns)).filter((s): s is NonNullable<typeof s> => !!s);
  return (
    <div className={field.isInferred ? "rounded-2xl border border-dashed border-ink-soft/60 px-3 py-2" : ""}>
      <div className="flex items-start gap-2">
        <p className={`min-w-0 flex-1 whitespace-pre-wrap ${big ? "text-xl font-semibold leading-snug" : "leading-relaxed"}`}>
          {field.isInferred && (
            <span className="mr-2 inline-block rounded-full border border-dashed border-ink-soft/70 px-1 align-middle text-[11px] font-normal text-ink-soft">추정</span>
          )}
          {field.value}
          {field.userEdited && <span className="ml-2 align-middle text-[11px] font-normal text-ink-soft">직접 고침</span>}
        </p>
        {sources.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label="근거 보기"
            title="근거 보기"
            className={`mt-0.5 shrink-0 rounded-full p-1 hover:bg-ink/5 ${open ? "text-navy" : "text-ink-soft"}`}
          >
            <FileSearch size={15} aria-hidden />
          </button>
        )}
        <DrawerButton record={record} origin={isImprovement ? "improvement" : "card_field"} content={field.value} sourceField={field.key} className="mt-0.5" />
      </div>
      {open && (
        <ul className="mt-2 flex flex-col gap-2 rounded-2xl bg-paper px-3 py-2.5 text-sm">
          {sources.map((s, i) => (
            <li key={i}>
              <p className="text-xs text-ink-soft">{s.label}</p>
              {s.excerpt ? (
                <button type="button" onClick={() => onHighlight(s.excerpt!)} className="text-left underline decoration-note-yellow decoration-4 underline-offset-2 hover:decoration-olive">
                  &ldquo;{s.text}&rdquo; <span className="text-xs text-ink-soft no-underline">원문에서 보기</span>
                </button>
              ) : (
                <p className="whitespace-pre-wrap">{s.text}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 분석 카드 (지시서 6.7). 내용이 있는 항목만 보여 줌 */
export function AnalysisCardView({ record, turns, card, aiReady, working, onRegenerate, onHighlight }: Props) {
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const visible = card.fields.filter((f) => f.value.trim());
  const byKey = (k: CardKey) => visible.filter((f) => f.key === k);
  const liked = record.points.filter((p) => p.type === "liked" && p.confirmed);
  const disliked = record.points.filter((p) => p.type === "disliked" && p.confirmed);
  const quotes = record.quotes.filter((q) => q.text.trim());
  const oneLiner = byKey("one_liner")[0];

  if (editing) return <CardEditor card={card} onDone={() => setEditing(false)} />;

  const renderKey = (k: CardKey, label: string) => {
    const items = byKey(k);
    if (!items.length) return null;
    return (
      <Row key={k} label={label}>
        <div className="flex flex-col gap-2">
          {items.map((f, i) => (
            <FieldLine key={i} field={f} record={record} turns={turns} onHighlight={onHighlight} />
          ))}
        </div>
      </Row>
    );
  };

  return (
    <section className="relative rounded-[28px] bg-sheet px-8 py-8" aria-label="분석 카드">
      <MaskingTape color="yellow" rotate={-3} width={96} className="absolute -top-3 left-8" />
      <div className="mb-6 flex items-center gap-2">
        <h2 className="mr-auto text-lg font-bold">
          분석 카드
          <span className="ml-2 align-middle text-xs font-normal text-ink-soft">
            {card.generatedBy === "basic" ? "AI 없이 내 답을 그대로 모았어요" : "AI가 내 답을 바탕으로 정리했어요"}
          </span>
        </h2>
        <Button variant="ghost" size="sm" onClick={() => setSharing(true)} icon={<Share2 size={14} aria-hidden />}>
          공유
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)} icon={<Pencil size={14} aria-hidden />}>
          고치기
        </Button>
        <Button variant="ghost" size="sm" onClick={onRegenerate} disabled={working} title="직접 고친 항목은 그대로 남아요" icon={<RefreshCw size={14} aria-hidden className={working ? "animate-spin" : ""} />}>
          {card.generatedBy === "basic" && aiReady ? "AI로 다시 만들기" : "다시 만들기"}
        </Button>
      </div>

      <dl className="flex flex-col gap-7 text-[15px]">
        {oneLiner ? (
          <Row label="한 줄 평">
            <FieldLine field={oneLiner} record={record} turns={turns} onHighlight={onHighlight} big />
          </Row>
        ) : record.oneLiner ? (
          <Row label="한 줄 평">
            <p className="text-xl font-semibold leading-snug">{record.oneLiner}</p>
          </Row>
        ) : null}
        {liked.length > 0 && (
          <Row label="좋았던 포인트">
            <div className="flex flex-wrap gap-2">
              {liked.map((p) => (
                <Chip key={p.point} label={p.point} variant="liked" color={noteColorOfPoint(p.point)} selected />
              ))}
            </div>
          </Row>
        )}
        {disliked.length > 0 && (
          <Row label="아쉬웠던 포인트">
            <div className="flex flex-col gap-2">
              {disliked.map((p) => (
                <div key={p.point} className="flex flex-wrap items-center gap-2">
                  <Chip label={p.point} variant="disliked" selected />
                  {p.reasons?.length ? <span className="text-sm text-terracotta">{p.reasons.join(", ")}</span> : null}
                </div>
              ))}
            </div>
          </Row>
        )}
        {CARD_KEYS.filter((k) => k.key !== "one_liner" && k.key !== "my_interpretation" && k.key !== "improvement_idea").map((k) => renderKey(k.key, k.label))}
        {quotes.length > 0 && (
          <Row label="인용 메모">
            <div className="flex flex-col gap-4">
              {quotes.map((q) => (
                <blockquote key={q.id} className="border-l-2 border-note-pink pl-4">
                  <p className="whitespace-pre-wrap">{q.text}</p>
                  <p className="mt-1 text-xs text-ink-soft">{[q.kind, q.location, q.note].filter(Boolean).join(" · ")}</p>
                </blockquote>
              ))}
            </div>
          </Row>
        )}
        {renderKey("my_interpretation", "내 해석")}
        {renderKey("improvement_idea", "개선 아이디어")}
        {record.emotions.length > 0 && (
          <Row label="감정">
            <div className="flex flex-wrap gap-2">
              {record.emotions.map((e) => (
                <Chip key={e} label={e} selected />
              ))}
            </div>
          </Row>
        )}
      </dl>

      {card.thoughtSeed && <ThoughtSeed card={card} record={record} />}
      {sharing && <ShareDialog open onClose={() => setSharing(false)} target={{ kind: "card", record, card }} />}
    </section>
  );
}

/** 생각 씨앗: 카드에서 바로 답하면 "나중에 덧붙인 생각"으로 날짜와 함께 남음 */
function ThoughtSeed({ card, record }: { card: AnalysisCard; record: RewindRecord }) {
  const seed = card.thoughtSeed!;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const save = async () => {
    if (!text.trim()) return;
    await db.cards.put({ ...card, thoughtSeed: { ...seed, answer: text.trim(), answeredAt: new Date().toISOString() } });
    setText("");
    setOpen(false);
  };
  return (
    <div className="mt-8 rounded-2xl bg-note-sage/50 px-5 py-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Sprout size={16} aria-hidden /> 생각 씨앗
      </p>
      <p className="mt-1.5 leading-relaxed">{seed.question}</p>
      {seed.answer ? (
        <div className="mt-3 border-t border-ink/10 pt-3">
          <p className="text-xs text-ink-soft">
            나중에 덧붙인 생각 · {new Date(seed.answeredAt!).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{seed.answer}</p>
          <DrawerButton record={record} origin="thought_seed" content={seed.answer} className="mt-2" />
        </div>
      ) : open ? (
        <div className="mt-3">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={textareaClass} placeholder="떠오르는 대로 적어 주세요" aria-label="생각 씨앗 답" />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              나중에
            </Button>
            <Button size="sm" onClick={save} disabled={!text.trim()} icon={<Check size={14} aria-hidden />}>
              덧붙이기
            </Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-2 text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
          지금 답해 보기
        </button>
      )}
    </div>
  );
}

/** 카드 고치기: 모든 항목을 직접 수정. 고친 항목은 다시 만들어도 덮어쓰지 않음 */
function CardEditor({ card, onDone }: { card: AnalysisCard; onDone: () => void }) {
  type Draft = { key: CardKey; value: string; original?: CardField };
  const [drafts, setDrafts] = useState<Draft[]>(() => {
    const list: Draft[] = card.fields.filter((f) => f.value.trim()).map((f) => ({ key: f.key as CardKey, value: f.value, original: f }));
    for (const k of CARD_KEYS) if (!list.some((d) => d.key === k.key)) list.push({ key: k.key, value: "" });
    return list;
  });

  const save = async () => {
    const fields: CardField[] = [];
    for (const d of drafts) {
      const o = d.original;
      if (o && o.value === d.value.trim()) fields.push(o);
      else if (o) fields.push({ ...o, value: d.value.trim(), userEdited: true, isInferred: false });
      else if (d.value.trim()) fields.push({ key: d.key, value: d.value.trim(), source: [], isInferred: false, userEdited: true });
    }
    // 지운 항목은 빈 값으로 남겨서, 다시 만들어도 되살아나지 않게 함
    for (const f of card.fields) if (f.userEdited && !f.value.trim() && !fields.some((x) => x.key === f.key && x.value)) fields.push(f);
    await db.cards.put({ ...card, fields });
    onDone();
  };

  return (
    <section className="rounded-[28px] border border-navy/40 bg-sheet px-8 py-8" aria-label="분석 카드 고치기">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="mr-auto text-lg font-bold">분석 카드 고치기</h2>
        <Button variant="ghost" size="sm" onClick={onDone} icon={<X size={14} aria-hidden />}>
          취소
        </Button>
        <Button size="sm" onClick={save} icon={<Check size={14} aria-hidden />}>
          저장
        </Button>
      </div>
      <p className="mb-6 text-sm text-ink-soft">
        내 말로 고쳐 주세요. 고친 항목은 카드를 다시 만들어도 그대로 남아요. 비워 두면 그 항목은 보이지 않아요. (포인트·감정·인용은 위 &quot;수정&quot;에서 고칠 수 있어요)
      </p>
      <div className="flex flex-col gap-6">
        {CARD_KEYS.map((k) => (
          <div key={k.key}>
            <p className="mb-2 text-sm font-semibold">{k.label}</p>
            <div className="flex flex-col gap-2">
              {drafts.map((d, i) =>
                d.key === k.key ? (
                  k.multi ? (
                    <input
                      key={i}
                      value={d.value}
                      onChange={(e) => setDrafts((ds) => ds.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                      className={inputClass}
                      aria-label={k.label}
                    />
                  ) : (
                    <textarea
                      key={i}
                      value={d.value}
                      onChange={(e) => setDrafts((ds) => ds.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                      rows={2}
                      className={textareaClass}
                      aria-label={k.label}
                    />
                  )
                ) : null,
              )}
              {k.multi && (
                <button
                  type="button"
                  onClick={() => setDrafts((ds) => [...ds, { key: k.key, value: "" }])}
                  className="inline-flex w-fit items-center gap-1 text-sm text-ink-soft hover:text-ink"
                >
                  <Plus size={14} aria-hidden /> 하나 더
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
