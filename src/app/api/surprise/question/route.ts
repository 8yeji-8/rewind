import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";

type Body = {
  criterion: "low_overlap_high_rating" | "disliked_became_liked" | "rare_type_high_rating";
  title: string;
  contentType?: string;
  rating?: number;
  usualTendency: string[];
  focus: string[];
  oneLiner?: string;
};

const Schema = z.object({ question: z.string().describe("질문 한 문장 (100자 이내, 존댓말, 물음표로 끝남)") });

const CRITERIA: Record<Body["criterion"], string> = {
  low_overlap_high_rating: "별점이 높은데, 좋았던 포인트·감정이 평소 경향과 거의 겹치지 않아요.",
  disliked_became_liked: "평소 아쉬웠던 포인트로 자주 고른 것이 이 기록에서는 좋았던 포인트예요.",
  rare_type_high_rating: "거의 기록하지 않는 콘텐츠 종류인데 별점이 높아요.",
};

/** 의외의 취향 질문 문장 (2차 기능 C) */
export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
    if (!body?.title || !CRITERIA[body.criterion] || JSON.stringify(body).length > 4000) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });
  try {
    const result = await askJson({
      system: `${COMMON_RULES}

지금 할 일: 사용자의 평소 기록 경향과 다르게 좋게 기록한 작품에 대해, 스스로 생각해 보게 하는 질문을 한 문장 만듭니다.
- 앞부분에서 평소 경향과 이 기록의 다른 점을 근거로 짚고, 뒷부분은 열린 질문으로 끝냅니다.
  예: "평소에는 '늘어지는 전개'를 아쉬워하셨는데, ○○에서는 느린 서사가 좋았다고 하셨어요. 이 작품은 무엇이 달랐을까요?"
- 근거는 아래 데이터에 있는 것만 씁니다. 작품 내용을 지어내지 않습니다.
- 경향형으로 말하고 사용자를 단정하지 않습니다("당신은 원래 ~" 금지). 예/아니오 질문 금지.
- 작품 제목은 그대로 씁니다. 100자 이내.`,
      user: `${asData("기준", CRITERIA[body.criterion])}\n\n${asData("기록", {
        title: body.title,
        contentType: body.contentType,
        rating: body.rating,
        평소_경향: (body.usualTendency ?? []).slice(0, 4),
        이_기록의_해당_부분: (body.focus ?? []).slice(0, 4),
        한_줄_평: body.oneLiner?.slice(0, 120),
      })}`,
      schema: Schema,
      validate: (v) => v.question.trim().length > 10 && v.question.trim().length <= 140,
      maxTokens: 800,
    });
    if (!result) return NextResponse.json({ error: "질문을 만들지 못했어요." });
    return NextResponse.json({ question: result.question.trim() });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요." });
    console.error("[surprise/question]", e);
    return NextResponse.json({ error: "질문을 만들지 못했어요." });
  }
}
