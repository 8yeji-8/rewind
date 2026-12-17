"use client";
// 인터뷰 화면에서 서버 라우트를 부르는 함수. 서버에 닿지 못해도 고정 질문으로 계속 진행합니다.
import { needsFollowUpHeuristic, type InterviewContext, type QuestionSpec, type Slot } from "./interview";
import { fallbackEasier, fallbackQuestion } from "./questionBank";

async function post<T>(url: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** 키가 잘못됐다고 서버가 알려 주면 화면에 안내를 띄우도록 알림 */
export const KEY_PROBLEM_EVENT = "rewind:ai-key-problem";
function noticeKeyProblem(res: { keyProblem?: boolean } | null) {
  if (res?.keyProblem && typeof window !== "undefined") window.dispatchEvent(new Event(KEY_PROBLEM_EVENT));
}

export async function fetchQuestion(args: {
  context: InterviewContext;
  slot: Slot;
  exclude: string[];
  rephraseOf?: string;
  index?: number;
  total?: number;
}): Promise<QuestionSpec> {
  const res = await post<{ question: QuestionSpec; keyProblem?: boolean }>("/api/interview/question", args);
  noticeKeyProblem(res);
  return res?.question ?? fallbackQuestion(args.slot, args.context, [...args.exclude, ...(args.rephraseOf ? [args.rephraseOf] : [])]);
}

export async function fetchEasier(args: { context: InterviewContext; slot: Slot; original: string; exclude: string[] }): Promise<QuestionSpec> {
  const res = await post<{ question: QuestionSpec; keyProblem?: boolean }>("/api/interview/easier", args);
  noticeKeyProblem(res);
  return res?.question ?? fallbackEasier(args.slot, args.context, [...args.exclude, args.original]);
}

export async function checkFollowUp(question: string, answer: string): Promise<boolean> {
  const res = await post<{ needs_follow_up: boolean }>("/api/interview/followup-check", { question, answer });
  return res ? Boolean(res.needs_follow_up) : needsFollowUpHeuristic(answer);
}

/** AI를 못 쓰는 이유: 키가 없음 / 배포 주소에서 비밀번호가 없거나 틀림 */
let aiBlock: "no_key" | "passcode" | null = null;

export async function fetchAiStatus(): Promise<boolean> {
  try {
    const res = await fetch("/api/ai/status", { cache: "no-store" });
    const json = (await res.json()) as { configured: boolean; keySet?: boolean; passcodeOk?: boolean };
    aiBlock = json.configured ? null : json.keySet && json.passcodeOk === false ? "passcode" : "no_key";
    return json.configured;
  } catch {
    return false;
  }
}

/** AI 버튼이 꺼져 있을 때 보여 줄 안내 문장 */
export function aiNeedText() {
  return aiBlock === "passcode" ? "AI 기능 비밀번호를 입력해 주세요. (마이페이지에서 입력)" : "AI 연결이 필요해요. 마이페이지에서 API 키를 확인해 주세요.";
}
