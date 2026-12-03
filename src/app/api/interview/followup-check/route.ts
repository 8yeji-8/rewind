import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";
import { needsFollowUpHeuristic } from "@/lib/interview";

const Schema = z.object({
  needs_follow_up: z.boolean().describe("답이 너무 짧거나 이유가 빠져서 꼬리 질문이 필요하면 true"),
  reason: z.string().describe("판단 이유 한 줄"),
});

/** 열린 질문의 답에 꼬리 질문이 필요한지 확인 */
export async function POST(req: Request) {
  let body: { question: string; answer: string };
  try {
    body = await req.json();
    if (typeof body?.question !== "string" || typeof body?.answer !== "string") throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const heuristic = () =>
    NextResponse.json({
      needs_follow_up: needsFollowUpHeuristic(body.answer),
      reason: needsFollowUpHeuristic(body.answer) ? "답이 짧아요" : "충분해요",
      source: "fallback",
    });
  if (!aiConfigured()) return heuristic();
  try {
    const result = await askJson({
      system: `${COMMON_RULES}\n\n당신은 인터뷰 답변을 보고 꼬리 질문이 필요한지만 판단합니다. 답이 아주 짧거나(한두 단어), 무엇이 좋았/아쉬웠는지는 있지만 '왜'가 빠졌을 때만 true입니다. 이미 이유나 구체적인 장면이 있으면 false입니다.`,
      user: `${asData("question", body.question)}\n${asData("answer", body.answer)}`,
      schema: Schema,
      maxTokens: 1500,
    });
    if (!result) return heuristic();
    return NextResponse.json({ ...result, source: "ai" });
  } catch (e) {
    if (!(e instanceof AiUnavailable)) console.error("[interview/followup-check]", e);
    return heuristic();
  }
}
