import { NextResponse } from "next/server";
import { AiUnavailable, COMMON_RULES, QUESTION_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";
import { sanitizeQuestion } from "@/lib/interview";
import { fallbackQuestion } from "@/lib/questionBank";
import { AiQuestionSchema, slotInstruction, type QuestionRequest } from "../schema";

/** 다음 질문 만들기. AI를 쓸 수 없으면 고정 질문 목록에서 골라 줌 */
export async function POST(req: Request) {
  let body: QuestionRequest;
  try {
    body = await req.json();
    if (!body?.context || !body?.slot) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const exclude = [...(body.exclude ?? []), ...(body.rephraseOf ? [body.rephraseOf] : [])];
  const fallback = (keyProblem = false) => NextResponse.json({ keyProblem, question: fallbackQuestion(body.slot, body.context, exclude), source: "fallback" });

  if (!aiConfigured()) return fallback();
  try {
    const result = await askJson({
      system: `${COMMON_RULES}\n\n${QUESTION_RULES}`,
      user: `${asData("record", body.context)}\n\n위 감상 기록을 바탕으로 다음 질문 하나를 만들어 주세요.\n${slotInstruction(body)}`,
      schema: AiQuestionSchema,
      validate: (q) => sanitizeQuestion({ ...q, scaleLabels: q.scale_labels }, body.slot) !== null,
    });
    const spec = result && sanitizeQuestion({ ...result, scaleLabels: result.scale_labels }, body.slot);
    if (!spec) return fallback();
    return NextResponse.json({ question: spec, source: "ai" });
  } catch (e) {
    if (e instanceof AiUnavailable) return fallback(e.message === "bad-key");
    console.error("[interview/question]", e);
    return fallback();
  }
}
