// 심층 기록 인터뷰의 공통 규칙 (브라우저와 서버 라우트가 함께 씁니다)
import { baseLabel, groupOfPoint, type PointDirection } from "./constants";
import type { InterviewTurn, RewindRecord } from "./types";

export type QuestionType = InterviewTurn["questionType"];
export type QuestionFormat = InterviewTurn["format"];

/** 질문 하나의 내용 (AI가 만들거나 고정 질문 목록에서 가져옴) */
export type QuestionSpec = {
  question: string;
  format: QuestionFormat;
  questionType: QuestionType;
  point?: string;
  options?: string[];
  scaleLabels?: string[];
  starters?: string[];
};

/** 질문 자리: 어떤 종류의 질문을, 어떤 포인트로, 어떤 형식으로 물을지 */
export type Slot = {
  questionType: QuestionType;
  point?: string;
  /** 이 포인트가 좋았던 쪽인지 아쉬웠던 쪽인지 */
  side?: "liked" | "disliked";
  format: QuestionFormat;
  /** "잘 모르겠어요"가 반복돼서 쉬운 형식 위주로 묻는 중 (3차 S3) */
  easy?: boolean;
  /** 이름을 바꾼 기본 포인트의 원래 이름 (고정 질문 찾기용, 3차 M1) */
  pointBase?: string;
  /** 포인트 그룹. 직접 만든 포인트는 이름과 그룹만 AI에게 보내요 (3차 M1) */
  pointGroup?: string;
};

/** 포인트의 원래 이름·그룹 (마이페이지 칩 목록 기준) */
function pointMeta(point?: string) {
  if (!point) return {};
  const base = baseLabel("point", point);
  return { ...(base !== point ? { pointBase: base } : {}), pointGroup: groupOfPoint(point) };
}

/** 서버에 보내는 기록 요약 (AI가 참고할 내용) */
export type InterviewContext = {
  title: string;
  contentType?: string;
  creator?: string;
  direction: PointDirection;
  firstImpression?: string;
  freeText?: string;
  likedPoints: string[];
  dislikedPoints: { point: string; reasons: string[] }[];
  history: { question: string; questionType: QuestionType; point?: string; answer: string }[];
};

export const FORMAT_LABELS: Record<QuestionFormat, string> = {
  choice: "선택형",
  scale: "척도형",
  element_pick: "장면·요소 고르기",
  open: "열린 질문",
};

/** 답을 한 줄 글로 */
export function answerToText(t: InterviewTurn): string {
  if (t.status === "skipped") return "(건너뛰었어요)";
  if (t.status === "unsure") return "(잘 모르겠어요)";
  if (t.format === "scale" && t.answerScale) {
    const [lo, hi] = t.scaleLabels ?? [];
    return lo && hi ? `5점 중 ${t.answerScale}점 (1점: ${lo} / 5점: ${hi})` : `5점 중 ${t.answerScale}점`;
  }
  const parts = [...(t.answerChoices ?? [])];
  if (t.answerText?.trim()) parts.push(t.answerText.trim());
  return parts.join(", ");
}

/**
 * 질문 자리 계획 (지시서 6.3)
 * - 본 질문 3~5개, 선택한 포인트를 고르게. 앞은 쉬운 형식, 뒤로 갈수록 열린 질문
 * - 아쉬웠던 포인트가 있으면 개선 질문 1개
 * - 반대 시선 질문 1개
 */
export function planSlots(record: RewindRecord): Slot[] {
  const direction = record.pointDirection ?? "both";
  const liked = record.points.filter((p) => p.type === "liked").map((p) => p.point);
  const disliked = record.points.filter((p) => p.type === "disliked").map((p) => p.point);

  // 방향에 맞게 질문할 포인트 순서를 정함
  let pool: { point: string; side: "liked" | "disliked" }[];
  const L = liked.map((point) => ({ point, side: "liked" as const }));
  const D = disliked.map((point) => ({ point, side: "disliked" as const }));
  if (direction === "liked") pool = L.length ? L : D;
  else if (direction === "disliked") pool = D.length ? D : L;
  else {
    pool = [];
    for (let i = 0; i < Math.max(L.length, D.length); i++) {
      if (L[i]) pool.push(L[i]);
      if (D[i]) pool.push(D[i]);
    }
  }

  const mainCount = Math.min(5, Math.max(3, pool.length + 1));
  const formats: QuestionFormat[] = ["choice", "scale", "open", "open", "open"];
  if (mainCount >= 4) formats[1] = "element_pick";
  if (mainCount >= 5) formats[2] = "scale";

  const slots: Slot[] = [];
  for (let i = 0; i < mainCount; i++) {
    const target = pool.length ? pool[i % pool.length] : undefined;
    slots.push({ questionType: "main", point: target?.point, side: target?.side, format: formats[i], ...pointMeta(target?.point) });
  }
  if (disliked.length && direction !== "liked") {
    slots.push({ questionType: "improvement", point: disliked[0], side: "disliked", format: "open", ...pointMeta(disliked[0]) });
  }
  slots.push({ questionType: "counter", format: "open" });
  return slots;
}

// ---------- 3차 S3: "잘 모르겠어요"가 반복되면 쉬운 형식 위주로 ----------

export const EASY_AFTER_UNSURE = 2;

/** 이 인터뷰에서 "잘 모르겠어요"를 2번 이상 눌렀는지 */
export function isEasyMode(turns: InterviewTurn[]) {
  return turns.filter((t) => t.status === "unsure").length >= EASY_AFTER_UNSURE;
}

/**
 * 쉬운 형식 모드라면 남은 질문 자리의 형식을 바꿈.
 * 열린 질문은 남은 것 중 마지막 하나만 두고, 나머지는 선택형·척도형·장면 고르기로 바꿔요.
 */
export function easySlot(plan: Slot[], index: number, turns: InterviewTurn[]): Slot {
  const slot = plan[index];
  if (!slot || !isEasyMode(turns)) return slot;
  const unsure = turns.filter((t) => t.status === "unsure").sort((a, b) => a.order - b.order);
  const since = unsure[EASY_AFTER_UNSURE - 1].order;
  const openAsked = turns.filter((t) => t.order > since && t.format === "open").length;
  const openLater = plan.slice(index + 1).some((s) => s.format === "open");
  if (slot.format !== "open" || (openAsked === 0 && !openLater)) return { ...slot, easy: true };
  const easy: QuestionFormat[] = slot.point ? ["choice", "element_pick", "scale"] : ["choice", "scale"];
  return { ...slot, format: easy[index % easy.length], easy: true };
}

/** 기록에서 AI에게 보낼 요약을 만듦 */
export function buildContext(record: RewindRecord, turns: InterviewTurn[]): InterviewContext {
  return {
    title: record.title,
    contentType: record.contentType,
    creator: record.creator,
    direction: record.pointDirection ?? "both",
    firstImpression: record.firstImpression?.slice(0, 1500),
    freeText: record.freeText?.slice(0, 4000),
    likedPoints: record.points.filter((p) => p.type === "liked").map((p) => p.point),
    dislikedPoints: record.points.filter((p) => p.type === "disliked").map((p) => ({ point: p.point, reasons: p.reasons ?? [] })),
    history: turns
      .filter((t) => t.status !== "pending")
      .sort((a, b) => a.order - b.order)
      .map((t) => ({ question: t.question, questionType: t.questionType, point: t.point, answer: answerToText(t) })),
  };
}

/** 꼬리 질문이 필요한지 간단히 판단 (AI가 없을 때) */
export function needsFollowUpHeuristic(answer: string) {
  const compact = answer.replace(/\s/g, "");
  if (compact.length < 15) return true;
  return false;
}

/** AI 응답이 질문 형식 규칙에 맞는지 확인하고 다듬음. 맞지 않으면 null */
export function sanitizeQuestion(raw: Partial<QuestionSpec> | null | undefined, slot: Slot): QuestionSpec | null {
  if (!raw || typeof raw.question !== "string") return null;
  const question = raw.question.trim();
  if (question.length < 5 || question.length > 160) return null;
  const clean = (list?: string[], max = 8) =>
    Array.from(new Set((list ?? []).map((s) => String(s).trim()).filter((s) => s && s.length <= 40))).slice(0, max);
  const format = slot.format;
  const spec: QuestionSpec = { question, format, questionType: slot.questionType, point: slot.point };
  if (format === "choice" || format === "element_pick") {
    spec.options = clean(raw.options);
    if (spec.options.length < 2) return null;
  }
  if (format === "scale") {
    spec.scaleLabels = clean(raw.scaleLabels, 2);
    if (spec.scaleLabels.length !== 2) return null;
  }
  if (format === "open") spec.starters = clean(raw.starters, 3);
  return spec;
}
