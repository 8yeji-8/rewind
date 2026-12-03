import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";

type Body = {
  liked: { point: string; score: number; recordIds: string[] }[];
  disliked: { point: string; score: number; reasons: string[]; recordIds: string[] }[];
  emotions: { emotion: string; score: number; recordIds: string[] }[];
  records: { id: string; title: string; contentType?: string; liked: string[]; disliked: string[]; emotions: string[]; oneLiner?: string }[];
};

const Schema = z.object({
  sentences: z
    .array(
      z.object({
        text: z.string().describe("경향형 문장 하나 (예: 지금까지의 기록에서는 ~에 자주 끌리셨어요)"),
        evidence_record_ids: z.array(z.string()).describe("이 문장의 근거가 된 기록 id 목록"),
      }),
    )
    .describe("취향 문장 1~3개"),
});

/** 취향 문장 만들기. 키가 없으면 unavailable → 브라우저가 집계로 문장을 만듦 */
export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
    if (!Array.isArray(body?.records)) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });
  const ids = new Set(body.records.map((r) => r.id));
  try {
    const result = await askJson({
      system: `${COMMON_RULES}

지금 할 일: 사용자의 기록 집계를 보고 '취향 문장'을 1~3개 만듭니다.
- 표현은 반드시 경향형입니다. "지금까지의 기록에서는 ~에 자주 끌리셨어요", "~할 때 아쉬움을 자주 느끼셨어요" 처럼 기록에서 보이는 경향만 말합니다.
- 사용자를 단정하거나 성격을 규정하지 않습니다. ("당신은 ~한 사람이에요" 금지)
- 집계와 기록에 드러난 것만 씁니다. 문장마다 근거가 된 기록 id 를 붙입니다(실제로 그 포인트·감정이 있는 기록만).
- 한 문장은 60자 안팎으로 짧게.`,
      user: `${asData("taste", body)}`,
      schema: Schema,
      maxTokens: 3000,
    });
    const sentences = (result?.sentences ?? [])
      .map((s) => ({ text: s.text.trim(), evidenceRecordIds: s.evidence_record_ids.filter((id) => ids.has(id)) }))
      .filter((s) => s.text && s.text.length <= 120 && s.evidenceRecordIds.length)
      .slice(0, 3);
    if (!sentences.length) return NextResponse.json({ error: "취향 문장을 만들지 못했어요." });
    return NextResponse.json({ sentences });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요.", keyProblem: e.message === "bad-key" });
    console.error("[taste/sentences]", e);
    return NextResponse.json({ error: "취향 문장을 만들지 못했어요." });
  }
}
