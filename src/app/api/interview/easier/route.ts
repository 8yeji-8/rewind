import { NextResponse } from "next/server";
import { AiUnavailable, COMMON_RULES, QUESTION_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";
import { sanitizeQuestion, type Slot } from "@/lib/interview";
import { fallbackEasier } from "@/lib/questionBank";
import { AiQuestionSchema, type QuestionRequest } from "../schema";

/** "잘 모르겠어요": 같은 의도의 쉬운 질문(선택형 또는 장면 고르기)으로 바꿔 줌 */
export async function POST(req: Request) {
  let body: QuestionRequest & { original: string };
  try {
    body = await req.json();
    if (!body?.context || !body?.slot || !body?.original) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const exclude = [...(body.exclude ?? []), body.original];
  const fallback = (keyProblem = false) => NextResponse.json({ keyProblem, question: fallbackEasier(body.slot, body.context, exclude), source: "fallback" });
  if (!aiConfigured()) return fallback();

  // 보기 중에서 고르는 형식으로 바꿈 (장면·요소에 대한 질문이면 장면 고르기)
  const format: Slot["format"] = /장면|순간|부분|요소|소리|문장|대사|가사/.test(body.original) ? "element_pick" : "choice";
  const slot: Slot = { ...body.slot, format };
  try {
    const result = await askJson({
      system: `${COMMON_RULES}\n\n${QUESTION_RULES}`,
      user: `${asData("record", body.context)}\n\n사용자가 아래 질문에 "잘 모르겠어요"를 눌렀습니다.\n원래 질문: ${body.original}\n\n같은 의도를 유지하면서, 보기 중에서 고르기만 하면 되는 쉬운 질문으로 바꿔 주세요. 보기는 짧고 구체적으로, 4~6개.\n질문 형식: ${format === "choice" ? "선택형" : "장면·요소 고르기"} (options를 채우고, scale_labels와 starters는 빈 배열)`,
      schema: AiQuestionSchema,
      validate: (q) => sanitizeQuestion({ ...q, scaleLabels: q.scale_labels }, slot) !== null,
    });
    const spec = result && sanitizeQuestion({ ...result, scaleLabels: result.scale_labels }, slot);
    if (!spec) return fallback();
    return NextResponse.json({ question: spec, source: "ai" });
  } catch (e) {
    if (e instanceof AiUnavailable) return fallback(e.message === "bad-key");
    console.error("[interview/easier]", e);
    return fallback();
  }
}
