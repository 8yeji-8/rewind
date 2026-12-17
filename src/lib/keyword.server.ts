import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";

type Rec = {
  id: string;
  title: string;
  contentType?: string;
  experiencedAt: string;
  liked: string[];
  disliked: { point: string; reasons: string[] }[];
  emotions: string[];
  texts: { source: string; text: string }[];
};

const Schema = z.object({
  word: z.string().describe("이 기간을 대표하는 키워드 하나. 2~10자의 짧은 말 (예: 조용한 위로)"),
  sentence: z
    .string()
    .describe("왜 이 키워드인지 한 문장, 존댓말. 기록 수와 사용자가 남긴 말을 짚어서. 예: 세 개의 기록에서 말없이 곁에 있어 주는 장면이 좋았다고 하셨어요."),
  sub_words: z.array(z.string()).describe("보조 키워드 0~2개, 각 10자 이내"),
  evidence_record_ids: z.array(z.string()).describe("키워드의 근거가 된 기록 id (실제로 그 내용이 있는 기록만)"),
});

/**
 * 기간 키워드 (3차 A)와 올해의 키워드 (3차 D)가 함께 쓰는 처리.
 * 버튼을 눌렀을 때(결산은 처음 열 때 1회)만 불러요.
 */
export async function keywordRoute(req: Request, kind: "period" | "year") {
  const tag = kind === "year" ? "wrapped/year-keyword" : "period/keyword";
  const scope = kind === "year" ? "한 해" : "기간";
  let records: Rec[];
  let label: string;
  try {
    const body = await req.json();
    records = body.records;
    label = String(body.label ?? "").slice(0, 40);
    if (!Array.isArray(records) || records.length < 3 || records.length > (kind === "year" ? 120 : 80)) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });
  const ids = new Set(records.map((r) => r.id));
  try {
    const result = await askJson({
      system: `${COMMON_RULES}

지금 할 일: 사용자가 고른 ${scope}(${label || "선택한 기간"})의 감상 기록을 보고, 그 ${scope}${kind === "year" ? "를" : "을"} 대표하는 '키워드' 하나를 뽑습니다.
- 키워드는 여러 기록에 공통으로 드러난 것이어야 합니다. 한 기록에만 있는 것은 고르지 않습니다.
- 작품 정보가 아니라 사용자가 고른 포인트·감정·남긴 말에서 뽑습니다. 사용자가 쓴 말을 고쳐 쓰지 않습니다.
- 설명 문장은 경향형으로, 단정하지 않습니다. "${kind === "year" ? "올해는" : "이 기간에는"} ~", "~라고 하셨어요" 처럼.
- 근거 기록 id 는 실제로 그 내용이 들어 있는 기록만 2개 이상 붙입니다.`,
      user: asData("records", records),
      schema: Schema,
      validate: (v) => v.word.trim().length > 0 && v.evidence_record_ids.some((id) => ids.has(id)),
      maxTokens: 2000,
    });
    if (!result) return NextResponse.json({ error: "키워드를 뽑지 못했어요." });
    const evidence = [...new Set(result.evidence_record_ids.filter((id) => ids.has(id)))];
    return NextResponse.json({
      word: result.word.trim().replace(/^['"‘“]|['"’”]$/g, "").slice(0, 20),
      sentence: result.sentence.trim().slice(0, 200),
      subWords: [...new Set(result.sub_words.map((w) => w.trim()).filter(Boolean))].slice(0, 2).map((w) => w.slice(0, 16)),
      evidenceRecordIds: evidence,
    });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요.", keyProblem: e.message === "bad-key" });
    console.error(`[${tag}]`, e);
    return NextResponse.json({ error: "키워드를 뽑지 못했어요." });
  }
}
