import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";

type Body = {
  ideas: { id: string; title?: string; content: string; sourceTitles: string[]; points: string[]; contentTypes: string[] }[];
};

const Schema = z.object({
  combos: z
    .array(
      z.object({
        title: z.string().describe("조합 방향의 한 줄 제목 (30자 이내)"),
        description: z.string().describe("2~3문장 설명. 존댓말. 방향 제안으로 표현"),
        used_parts: z
          .array(
            z.object({
              idea_id: z.string().describe("재료로 쓴 아이디어 카드 id"),
              excerpt: z.string().describe("그 카드 내용에서 가져온 부분. 카드 원문 그대로 짧게 (40자 이내)"),
            }),
          )
          .describe("어떤 카드의 어떤 부분을 가져왔는지. 두 장 이상의 카드에서"),
      }),
    )
    .describe("조합 방향 2~3개"),
});

const MAX_LEN = 600;

/** 아이디어 조합 (2차 기능 A). 사용자가 버튼을 눌렀을 때만 호출됩니다 */
export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
    if (!Array.isArray(body?.ideas) || body.ideas.length < 2 || body.ideas.length > 3) throw new Error();
  } catch {
    return NextResponse.json({ error: "카드를 2~3개 골라 주세요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });

  // 필요한 만큼만 보냄: 긴 내용은 앞부분만
  const ideas = body.ideas.map((i) => ({
    id: String(i.id),
    title: i.title?.slice(0, 80),
    content: String(i.content ?? "").slice(0, MAX_LEN),
    source_titles: (i.sourceTitles ?? []).slice(0, 5),
    points: (i.points ?? []).slice(0, 8),
    content_types: (i.contentTypes ?? []).slice(0, 5),
  }));
  const byId = new Map(ideas.map((i) => [i.id, i]));
  const norm = (t: string) => t.replace(/\s+/g, "");

  try {
    const result = await askJson({
      system: `${COMMON_RULES}

지금 할 일: 사용자가 아이디어 서랍에서 고른 카드 2~3장을 엮어서 새 아이디어 방향을 2~3개 제안합니다.
- 재료는 카드에 적힌 사용자의 말뿐입니다. 작품의 줄거리·제작자·사실 정보를 지어내거나 덧붙이지 않습니다.
- 각 제안은 서로 다른 카드 두 장 이상에서 재료를 가져와 엮습니다. used_parts의 excerpt는 카드 원문에서 그대로 짧게 가져옵니다.
- 결과는 "~해 보면 어떨까요", "~하는 방향도 있어요"처럼 방향 제안으로 씁니다. 사용자나 아이디어를 평가하지 않습니다("좋은 아이디어예요" 금지).
- 제안끼리 방향이 겹치지 않게 합니다. 예: 체험형 전시, 콘텐츠 기획, 브랜드 캠페인처럼 서로 다른 쪽으로.
- 모든 문장은 존댓말입니다.`,
      user: asData("ideas", ideas),
      schema: Schema,
      validate: (v) => v.combos.length >= 1,
      maxTokens: 3000,
    });
    const combos = (result?.combos ?? [])
      .map((c) => ({
        title: c.title.trim(),
        description: c.description.trim(),
        // 실제 카드에 있는 부분만 근거로 남김
        usedParts: c.used_parts
          .filter((u) => byId.has(u.idea_id))
          .map((u) => ({ ideaId: u.idea_id, excerpt: u.excerpt.trim() }))
          .filter((u) => u.excerpt && norm(byId.get(u.ideaId)!.content + (byId.get(u.ideaId)!.title ?? "")).includes(norm(u.excerpt).slice(0, 12))),
      }))
      .filter((c) => c.title && c.description && new Set(c.usedParts.map((u) => u.ideaId)).size >= 2)
      .slice(0, 3);
    if (!combos.length) return NextResponse.json({ error: "조합을 만들지 못했어요." });
    return NextResponse.json({ combos });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요.", keyProblem: e.message === "bad-key" });
    console.error("[ideas/combine]", e);
    return NextResponse.json({ error: "조합을 만들지 못했어요." });
  }
}
