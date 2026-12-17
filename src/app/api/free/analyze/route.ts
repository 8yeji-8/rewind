import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";
import { ALL_POINTS, EMOTIONS } from "@/lib/constants";

const Evidence = z.string().describe("원문에서 글자 그대로 옮긴 근거 구절 (10~60자)");
const Schema = z.object({
  suggested_title: z.object({ value: z.string(), evidence: Evidence }).nullable().describe("제목이 비었을 때 원문에 나온 작품명. 원문에 없으면 null"),
  liked_points: z.array(z.object({ point: z.string(), evidence: Evidence })),
  disliked_points: z.array(z.object({ point: z.string(), reasons: z.array(z.string()), evidence: Evidence })),
  emotions: z.array(z.object({ emotion: z.string(), evidence: Evidence })),
  quote_candidates: z.array(z.string()).describe("원문 안에서 사용자가 인용한 것으로 보이는 문장(가사, 책 문장, 대사 등). 원문 그대로. 없으면 빈 배열"),
});

/** 자유 기록 제안 (원문은 절대 고치지 않음). 키가 없으면 unavailable → 브라우저가 간단 제안 */
export async function POST(req: Request) {
  let body: { title: string; contentType?: string; freeText: string; points?: unknown; emotions?: unknown };
  try {
    body = await req.json();
    if (typeof body?.freeText !== "string") throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });
  // 마이페이지에서 바꾼 칩 목록 (없거나 이상하면 기본 목록)
  const labels = (v: unknown, fallback: string[]) =>
    Array.isArray(v) && v.length && v.length <= 80 && v.every((x) => typeof x === "string" && x.trim() && x.length <= 30) ? (v as string[]) : fallback;
  const POINTS = labels(body.points, ALL_POINTS);
  const EMOS = labels(body.emotions, EMOTIONS);
  const text = body.freeText;
  const inText = (s?: string) => !!s && s.trim().length >= 2 && text.includes(s.trim());

  try {
    const result = await askJson({
      system: `${COMMON_RULES}

지금 할 일: 사용자가 쓴 자유 기록 원문을 읽고, 원문에 드러난 것만 '제안'합니다. 사용자가 확인하기 전까지는 제안일 뿐입니다.
- 포인트는 다음 목록에서만 고릅니다: ${POINTS.join(", ")}
- 감정은 다음 목록에서만 고릅니다: ${EMOS.join(", ")}
- 모든 제안에는 원문에서 글자 그대로 옮긴 근거 구절을 붙입니다. 원문에 근거가 없으면 제안하지 않습니다.
- 각 목록은 최대 3개까지. 확실한 것만.
- 제목이 이미 있으면 suggested_title 은 null 입니다.`,
      user: `${asData("record", { title: body.title, contentType: body.contentType })}\n\n${asData("free_text", text)}`,
      schema: Schema,
      maxTokens: 4000,
    });
    if (!result) return NextResponse.json({ error: "제안을 만들지 못했어요." });

    const evidence: Record<string, string> = {};
    const points: { point: string; type: "liked" | "disliked"; reasons?: string[]; confirmed: false }[] = [];
    for (const p of result.liked_points.slice(0, 3)) {
      if (!POINTS.includes(p.point) || !inText(p.evidence)) continue;
      points.push({ point: p.point, type: "liked", confirmed: false });
      evidence[`liked:${p.point}`] = p.evidence.trim();
    }
    for (const p of result.disliked_points.slice(0, 3)) {
      if (!POINTS.includes(p.point) || !inText(p.evidence)) continue;
      points.push({ point: p.point, type: "disliked", reasons: p.reasons.slice(0, 3), confirmed: false });
      evidence[`disliked:${p.point}`] = p.evidence.trim();
    }
    const emotions: string[] = [];
    for (const e of result.emotions.slice(0, 3)) {
      if (!EMOS.includes(e.emotion) || !inText(e.evidence)) continue;
      emotions.push(e.emotion);
      evidence[`emotion:${e.emotion}`] = e.evidence.trim();
    }
    let title: string | undefined;
    if (!body.title.trim() && result.suggested_title && inText(result.suggested_title.value)) {
      title = result.suggested_title.value.trim();
      if (inText(result.suggested_title.evidence)) evidence.title = result.suggested_title.evidence.trim();
    }
    const quotes = result.quote_candidates.map((q) => q.trim()).filter((q) => q.length >= 3 && inText(q)).slice(0, 5);
    return NextResponse.json({ points, suggestions: { title, emotions, quotes, evidence } });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요.", keyProblem: e.message === "bad-key" });
    console.error("[free/analyze]", e);
    return NextResponse.json({ error: "제안을 만들지 못했어요." });
  }
}
