"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, Check, HelpCircle, KeyRound, Plus, RefreshCw, Send, SkipForward, Square } from "lucide-react";
import { AutoCover, Button, Card, Chip, MaskingTape } from "@/components/ui";
import { inputClass, textareaClass } from "@/components/record/Field";
import { DeleteRecordButton } from "@/components/record/DeleteRecordButton";
import { editHref } from "@/lib/archive";
import { noteColorOfPoint } from "@/lib/constants";
import { db, newId, saveRecord } from "@/lib/db";
import { firstBlank } from "@/lib/helpers";
import { josa } from "@/lib/josa";
import { answerToText, buildContext, planSlots, type QuestionSpec, type Slot } from "@/lib/interview";
import { KEY_PROBLEM_EVENT, checkFollowUp, fetchAiStatus, fetchEasier, fetchQuestion } from "@/lib/interviewClient";
import { useImageUrl } from "@/lib/useImageUrl";
import { celebrate } from "@/lib/toast";
import type { InterviewTurn, RewindRecord } from "@/lib/types";

const TYPE_LABELS: Record<InterviewTurn["questionType"], string> = {
  main: "",
  follow_up: "조금 더",
  counter: "반대 시선",
  improvement: "개선 아이디어",
};

function InterviewScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id");
  const starting = params.get("start") === "1";

  const record = useLiveQuery(async () => (id ? ((await db.records.get(id)) ?? null) : null), [id]);
  const turnsRaw = useLiveQuery(async () => (id ? db.interviewTurns.where("recordId").equals(id).sortBy("order") : []), [id]);
  const turns = useMemo(() => turnsRaw ?? [], [turnsRaw]);

  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [keyProblem, setKeyProblem] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [resumeNote, setResumeNote] = useState<string | null>(null);
  const working = useRef(false);
  const initialized = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAiStatus().then(setAiReady);
    const onProblem = () => setKeyProblem(true);
    window.addEventListener(KEY_PROBLEM_EVENT, onProblem);
    return () => window.removeEventListener(KEY_PROBLEM_EVENT, onProblem);
  }, []);

  const slots = useMemo(() => (record ? planSlots(record) : []), [record]);
  const pending = turns.find((t) => t.status === "pending");
  const lastSlot = turns.reduce((m, t) => Math.max(m, t.slot ?? -1), -1);
  const answeredCount = turns.filter((t) => t.status === "answered").length;

  /** 질문 자리의 다음 질문을 만들어 저장 */
  const addTurn = useCallback(
    async (rec: RewindRecord, all: InterviewTurn[], spec: QuestionSpec, slot: number, extra: Partial<InterviewTurn> = {}) => {
      const order = all.reduce((m, t) => Math.max(m, t.order), -1) + 1;
      const turn: InterviewTurn = {
        id: newId(),
        recordId: rec.id,
        order,
        slot,
        point: spec.point,
        questionType: spec.questionType,
        format: spec.format,
        question: spec.question,
        options: spec.options,
        scaleLabels: spec.scaleLabels,
        starters: spec.starters,
        status: "pending",
        ...extra,
      };
      await db.interviewTurns.put(turn);
    },
    [],
  );

  /** 다음 질문 자리로 넘어감. 자리가 다 찼으면 인터뷰 끝 */
  const advance = useCallback(
    async (rec: RewindRecord, all: InterviewTurn[]) => {
      const plan = planSlots(rec);
      const next = all.reduce((m, t) => Math.max(m, t.slot ?? -1), -1) + 1;
      if (next >= plan.length) {
        setFinished(true);
        return;
      }
      setBusy("다음 질문을 고르고 있어요");
      const spec = await fetchQuestion({
        context: buildContext(rec, all),
        slot: plan[next],
        exclude: all.map((t) => t.question),
        index: next,
        total: plan.length,
      });
      await addTurn(rec, all, spec, next);
    },
    [addTurn],
  );

  const run = useCallback(async (label: string, fn: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(label);
    try {
      await fn();
    } finally {
      working.current = false;
      setBusy(null);
    }
  }, []);

  // 처음 열었을 때: 이어 쓰기 안내 또는 첫 질문
  useEffect(() => {
    if (initialized.current || !record || turnsRaw === undefined) return;
    initialized.current = true;
    if (turns.length === 0 && !starting) {
      router.replace(record.mode === "deep" ? editHref(record) : `/record/${record.id}`);
      return;
    }
    const answered = turns.filter((t) => t.status === "answered");
    if (answered.length && !starting) {
      const last = answerToText(answered[answered.length - 1]);
      setResumeNote(last.length > 40 ? `${last.slice(0, 40)}…` : last);
    }
    if (!turns.some((t) => t.status === "pending")) {
      run("첫 질문을 고르고 있어요", () => advance(record, turns));
    }
    // 새로 고침하면 "이어 쓰기"로 열리도록 주소에서 시작 표시를 지움
    if (starting) router.replace(`/record/deep/interview?id=${record.id}`, { scroll: false });
  }, [record, turnsRaw, turns, starting, router, run, advance]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, pending?.id, busy, finished]);

  if (record === null || !id) return <Card>기록을 찾지 못했어요. 이미 지워졌을 수 있어요.</Card>;
  if (!record || turnsRaw === undefined) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const slotOf = (t: InterviewTurn): Slot => {
    const s = slots[t.slot ?? 0];
    return { questionType: t.questionType, point: t.point, side: s?.side, format: t.format };
  };

  /** 답을 저장하고, 필요하면 꼬리 질문, 아니면 다음 질문 */
  const submit = (turn: InterviewTurn, answer: Pick<InterviewTurn, "answerText" | "answerChoices" | "answerScale">) =>
    run("답을 저장하고 있어요", async () => {
      const answered: InterviewTurn = { ...turn, ...answer, status: "answered" };
      await db.interviewTurns.put(answered);
      // 답할 때마다 기록도 저장 (작성 중 상태 유지, 수정 시각 갱신)
      const rec = (await db.records.get(record.id))!;
      await saveRecord(rec);
      const all = turns.map((t) => (t.id === turn.id ? answered : t));

      const canFollowUp =
        turn.format === "open" &&
        turn.questionType !== "follow_up" &&
        turn.questionType !== "counter" &&
        !all.some((t) => t.slot === turn.slot && t.questionType === "follow_up");
      if (canFollowUp) {
        setBusy("답을 읽고 있어요");
        if (await checkFollowUp(turn.question, answer.answerText ?? "")) {
          setBusy("조금 더 여쭤볼게요");
          const spec = await fetchQuestion({
            context: buildContext(rec, all),
            slot: { ...slotOf(turn), questionType: "follow_up", format: "open" },
            exclude: all.map((t) => t.question),
          });
          await addTurn(rec, all, { ...spec, questionType: "follow_up", point: turn.point }, turn.slot ?? 0);
          return;
        }
      }
      await advance(rec, all);
    });

  /** 건너뛰기: 생각 씨앗 후보로 남기고 다음으로 */
  const skip = (turn: InterviewTurn) =>
    run("다음 질문으로 넘어가요", async () => {
      const updated: InterviewTurn = { ...turn, status: "skipped" };
      await db.interviewTurns.put(updated);
      await advance(record, turns.map((t) => (t.id === turn.id ? updated : t)));
    });

  /** 잘 모르겠어요: 열린 질문이면 한 번 쉬운 질문으로, 아니면 다음으로 */
  const unsure = (turn: InterviewTurn) =>
    run("조금 더 쉬운 질문을 찾고 있어요", async () => {
      const updated: InterviewTurn = { ...turn, status: "unsure" };
      await db.interviewTurns.put(updated);
      const all = turns.map((t) => (t.id === turn.id ? updated : t));
      if (turn.format === "open" && !turn.replacedFromTurnId) {
        const spec = await fetchEasier({
          context: buildContext(record, all),
          slot: slotOf(turn),
          original: turn.question,
          exclude: all.map((t) => t.question),
        });
        await addTurn(record, all, { ...spec, questionType: turn.questionType, point: turn.point }, turn.slot ?? 0, {
          replacedFromTurnId: turn.id,
        });
        return;
      }
      await advance(record, all);
    });

  /** 다른 질문: 같은 의도의 다른 질문으로 한 번 바꿈 */
  const rephrase = (turn: InterviewTurn) =>
    run("다른 질문을 찾고 있어요", async () => {
      const spec = await fetchQuestion({
        context: buildContext(record, turns),
        slot: slotOf(turn),
        exclude: turns.map((t) => t.question),
        rephraseOf: turn.question,
      });
      await db.interviewTurns.put({
        ...turn,
        question: spec.question,
        format: spec.format,
        options: spec.options,
        scaleLabels: spec.scaleLabels,
        starters: spec.starters,
        rephrased: true,
      });
    });

  /** 여기까지만: 남은 질문은 건너뛴 것으로 두고 기록 저장 */
  const stopHere = () =>
    run("기록을 저장하고 있어요", async () => {
      if (pending) await db.interviewTurns.put({ ...pending, status: "skipped" });
      const rec = (await db.records.get(record.id))!;
      const saved = await saveRecord({
        ...rec,
        status: "done",
        contentType: rec.contentType || "기타",
      });
      if (rec.status === "draft") await celebrate(saved);
      router.push(`/record/${record.id}`);
    });

  const progressSlot = finished ? slots.length : pending ? (pending.slot ?? 0) : Math.max(0, lastSlot + 1);

  return (
    <div className="flex gap-8">
      <div className="min-w-0 flex-1 pb-16">
        <div className="mb-6 flex items-center gap-3">
          <Link href={editHref(record)} className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
            <ArrowLeft size={15} aria-hidden /> 기록 정보
          </Link>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">AI 인터뷰</h1>
        <p className="mt-2 text-ink-soft">
          질문에 답하다 보면 감상이 조금씩 또렷해져요. 언제든 오른쪽의 &quot;여기까지만&quot;을 눌러 끝낼 수 있어요.
        </p>

        {(aiReady === false || keyProblem) && (
          <div className="mt-5 flex items-start gap-3 rounded-[4px] border border-line bg-note-yellow/50 px-4 py-3 text-sm">
            <KeyRound size={17} className="mt-0.5 shrink-0" aria-hidden />
            <p>
              <b>{keyProblem ? "API 키가 올바르지 않아요. 키를 다시 확인해 주세요." : "AI 기능을 쓰려면 API 키를 설정해 주세요."}</b> 지금은 미리 준비된 질문으로 인터뷰를 진행해요. (설정 방법은 README의 &quot;API 키
              설정&quot;을 봐 주세요)
            </p>
          </div>
        )}

        {resumeNote && (
          <div className="mt-5 rounded-[4px] border border-dashed border-ink-soft/50 bg-sheet px-4 py-3 text-sm">
            지난번에는 &lsquo;{resumeNote}&rsquo;{josa(resumeNote, "이라고", "라고").slice(resumeNote.length)} 하셨어요. 이어서 이야기해 볼까요?
          </div>
        )}

        <ol className="mt-8 flex flex-col gap-6" aria-label="인터뷰 대화">
          {turns.map((t) => (
            <TurnView key={t.id} turn={t} active={t.id === pending?.id && !busy}
              onSubmit={(a) => submit(t, a)} onSkip={() => skip(t)} onUnsure={() => unsure(t)} onRephrase={() => rephrase(t)} />
          ))}
        </ol>

        {busy && (
          <p className="mt-6 flex items-center gap-2 text-sm text-ink-soft" role="status">
            <span className="inline-flex gap-1">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft" />
            </span>
            {busy}…
          </p>
        )}

        {finished && !pending && !busy && (
          <Card className="mt-8">
            <p className="font-semibold">준비한 질문이 모두 끝났어요. 이야기해 주셔서 고마워요.</p>
            <p className="mt-1 text-sm text-ink-soft">
              {answeredCount ? "답해 주신 내용으로 분석 카드를 만들어 드릴게요." : "답이 없어서 카드 없이 기록만 저장돼요."}
            </p>
            <Button className="mt-4" onClick={stopHere} icon={<Check size={16} aria-hidden />}>
              기록 저장하고 보기
            </Button>
          </Card>
        )}
        <div ref={bottomRef} />
      </div>

      <aside className="sticky top-10 h-fit w-64 shrink-0">
        <SidePanel record={record} slots={slots} current={progressSlot} turns={turns} finished={finished} />
        <Button variant="secondary" size="lg" className="mt-4 w-full" onClick={stopHere} disabled={!!busy} icon={<Square size={15} aria-hidden />}>
          여기까지만
        </Button>
        <p className="mt-2 text-center text-xs text-ink-soft">지금까지의 답으로 기록을 저장해요</p>
        <div className="mt-6 flex justify-center">
          <DeleteRecordButton recordId={record.id} title={record.title} />
        </div>
      </aside>
    </div>
  );
}

function SidePanel({ record, slots, current, turns, finished }: { record: RewindRecord; slots: Slot[]; current: number; turns: InterviewTurn[]; finished: boolean }) {
  const cover = useImageUrl(record.coverImageId);
  const stateOf = (i: number) => {
    const mine = turns.filter((t) => t.slot === i);
    if (mine.some((t) => t.status === "answered")) return "answered";
    if (mine.length && mine.every((t) => t.status === "skipped" || t.status === "unsure")) return "skipped";
    return i === current && !finished ? "current" : "todo";
  };
  return (
    <div className="relative rounded-[5px] border border-line bg-sheet p-5 shadow-paper">
      <MaskingTape className="absolute -top-2 left-1/2 -translate-x-1/2" width={72} rotate={-2} />
      <div className="flex items-center gap-3">
        <div className="w-12 shrink-0 overflow-hidden rounded-[3px]">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="aspect-[3/4] w-full object-cover" />
          ) : (
            <AutoCover title={record.title || "제목 없음"} contentType={record.contentType} />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold">{record.title || "제목 없음"}</p>
          <p className="text-xs text-ink-soft">{record.contentType ?? "콘텐츠"}</p>
        </div>
      </div>

      <p className="mt-5 text-sm font-semibold">
        진행 <span className="font-normal text-ink-soft">{finished ? "끝" : `${Math.min(current + 1, slots.length)} / ${slots.length}`}</span>
      </p>
      <ol className="mt-3 flex flex-col gap-2" aria-label="질문 진행">
        {slots.map((s, i) => {
          const st = stateOf(i);
          return (
            <li key={i} className={`flex items-center gap-2 text-sm ${st === "current" ? "font-semibold text-ink" : "text-ink-soft"}`}>
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${
                  st === "answered" ? "border-navy bg-navy text-white" : st === "current" ? "border-navy text-navy" : "border-line"
                }`}
                aria-hidden
              >
                {st === "answered" ? <Check size={12} /> : i + 1}
              </span>
              <span className={st === "skipped" ? "line-through" : ""}>
                {s.questionType === "counter" ? "반대 시선" : s.questionType === "improvement" ? `개선 아이디어 · ${s.point}` : (s.point ?? "감상 전체")}
              </span>
              <span className="sr-only">{st === "answered" ? "답함" : st === "skipped" ? "넘어감" : st === "current" ? "지금 질문" : "남음"}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type Answer = Pick<InterviewTurn, "answerText" | "answerChoices" | "answerScale">;

function TurnView({ turn, active, onSubmit, onSkip, onUnsure, onRephrase }: {
  turn: InterviewTurn; active: boolean;
  onSubmit: (a: Answer) => void; onSkip: () => void; onUnsure: () => void; onRephrase: () => void;
}) {
  const label = TYPE_LABELS[turn.questionType];
  const isPending = turn.status === "pending";
  return (
    <li className="flex flex-col gap-3">
      {/* AI 질문 */}
      <div className="max-w-[85%] self-start rounded-[5px] rounded-tl-none border border-line bg-sheet px-5 py-4 shadow-paper">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
          {turn.point && (
            <span className="rounded-[3px] px-1.5 py-0.5 text-ink" style={{ backgroundColor: `var(--color-note-${noteColorOfPoint(turn.point)})` }}>
              {turn.point}
            </span>
          )}
          {label && <span className="rounded-[3px] border border-line px-1.5 py-0.5">{label}</span>}
          {turn.replacedFromTurnId && <span>쉬운 질문으로 바꿨어요</span>}
        </div>
        <p className="text-[17px] leading-relaxed">{turn.question}</p>
      </div>

      {isPending ? (
        <div className={active ? "" : "pointer-events-none opacity-60"}>
          <AnswerInput key={`${turn.id}-${turn.question}`} turn={turn} onSubmit={onSubmit} />
          <div className="mt-3 flex flex-wrap gap-1">
            <Button variant="ghost" size="sm" onClick={onUnsure} icon={<HelpCircle size={15} aria-hidden />}>
              잘 모르겠어요
            </Button>
            <Button variant="ghost" size="sm" onClick={onSkip} icon={<SkipForward size={15} aria-hidden />}>
              건너뛰기
            </Button>
            <Button variant="ghost" size="sm" onClick={onRephrase} disabled={turn.rephrased} title={turn.rephrased ? "다른 질문은 한 번만 바꿀 수 있어요" : undefined} icon={<RefreshCw size={15} aria-hidden />}>
              다른 질문
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={`max-w-[85%] self-end whitespace-pre-wrap rounded-[5px] rounded-tr-none px-5 py-3 ${
            turn.status === "answered" ? "bg-note-yellow/70 shadow-note" : "border border-dashed border-line text-sm text-ink-soft"
          }`}
        >
          {turn.status === "answered" ? answerToText(turn) : turn.status === "skipped" ? "건너뛰었어요" : "잘 모르겠어요"}
        </div>
      )}
    </li>
  );
}

/** 질문 형식에 따라 바뀌는 입력 UI */
function AnswerInput({ turn, onSubmit }: { turn: InterviewTurn; onSubmit: (a: Answer) => void }) {
  const [choices, setChoices] = useState<string[]>([]);
  const [extra, setExtra] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [scale, setScale] = useState(3);
  const [text, setText] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);

  const toggle = (o: string) => setChoices((c) => (c.includes(o) ? c.filter((x) => x !== o) : [...c, o]));
  const box = "rounded-[5px] border border-line bg-sheet/80 p-5";

  if (turn.format === "scale") {
    const [lo, hi] = turn.scaleLabels ?? ["낮음", "높음"];
    return (
      <div className={box}>
        <input
          type="range" min={1} max={5} step={1} value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          aria-label={`1점(${lo})부터 5점(${hi})까지`}
          className="w-full accent-[var(--color-navy)]"
        />
        <div className="mt-1 flex justify-between text-xs text-ink-soft">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={n === scale ? "font-semibold text-ink" : ""}>{n}</span>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-sm text-ink-soft">
          <span>{lo}</span>
          <span>{hi}</span>
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={() => onSubmit({ answerScale: scale })} icon={<Check size={16} aria-hidden />}>확인</Button>
        </div>
      </div>
    );
  }

  if (turn.format === "choice" || turn.format === "element_pick") {
    const pick = turn.format === "element_pick";
    const options = [...(turn.options ?? []), ...extra];
    const addCustom = () => {
      const v = custom.trim();
      if (!v) return;
      if (!options.includes(v)) setExtra((e) => [...e, v]);
      setChoices((c) => (c.includes(v) ? c : [...c, v]));
      setCustom("");
    };
    const ready = choices.length > 0 || (!pick && custom.trim());
    return (
      <div className={box}>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <Chip key={o} label={o} selected={choices.includes(o)} onToggle={() => toggle(o)} />
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); addCustom(); } }}
            placeholder={pick ? "직접 추가할 장면이나 요소" : "기타 (직접 입력)"}
            className={`${inputClass} flex-1`}
          />
          <Button variant="secondary" onClick={addCustom} disabled={!custom.trim()} icon={<Plus size={15} aria-hidden />}>
            {pick ? "직접 추가" : "추가"}
          </Button>
        </div>
        <div className="mt-4 flex items-center justify-end gap-3">
          <span className="text-xs text-ink-soft">여러 개 골라도 돼요</span>
          <Button
            disabled={!ready}
            onClick={() => {
              const v = custom.trim();
              onSubmit({ answerChoices: v && !choices.includes(v) ? [...choices, v] : choices });
            }}
            icon={<Check size={16} aria-hidden />}
          >
            확인
          </Button>
        </div>
      </div>
    );
  }

  // 열린 질문
  const pickStarter = (s: string) => {
    const next = text.trim() ? `${text.trimEnd()} ${s}` : s;
    setText(next);
    setTimeout(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      const start = next.length - s.length;
      const blank = firstBlank(s);
      if (blank) el.setSelectionRange(start + blank[0], start + blank[1]);
    }, 0);
  };
  return (
    <div className={box}>
      <textarea
        ref={textRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder="떠오르는 대로 편하게 적어 주세요"
        className={textareaClass}
        aria-label="답변"
      />
      {!!turn.starters?.length && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {turn.starters.map((s) => (
            <button key={s} type="button" onClick={() => pickStarter(s)} className="text-left text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4 flex justify-end">
        <Button disabled={!text.trim()} onClick={() => onSubmit({ answerText: text.trim() })} icon={<Send size={15} aria-hidden />}>
          보내기
        </Button>
      </div>
    </div>
  );
}

export default function InterviewPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">불러오는 중이에요…</p>}>
      <InterviewScreen />
    </Suspense>
  );
}
