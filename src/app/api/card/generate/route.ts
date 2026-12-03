import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";
import type { CardField } from "@/lib/types";

/** 클라이언트가 보내는 내용 */
type CardRequest = {
  record: {
    title: string;
    contentType?: string;
    creator?: string;
    direction?: string;
    firstImpression?: string;
    oneLiner?: string;
    freeText?: string;
    likedPoints: string[];
    dislikedPoints: { point: string; reasons: string[] }[];
    emotions: string[];
  };
  qa: { id: string; question: string; questionType: string; point?: string; answer: string }[];
};

const Field = z.object({
  value: z.string().describe("카드에 들어갈 한 문장. 사용자의 말에 기대어 짧게"),
  source: z.array(z.string()).describe("근거: 'Q1' 같은 질문 번호, '첫인상', '한줄평', 또는 자유 기록 원문에서 그대로 옮긴 짧은 구절"),
  is_inferred: z.boolean().describe("사용자가 직접 말하지 않은 해석이 들어가면 true"),
});
const CardSchema = z.object({
  one_liner: Field.nullable(),
  key_elements: z.array(Field),
  character: Field.nullable(),
  narrative: Field.nullable(),
  sensory: Field.nullable(),
  concept_marketing: Field.nullable(),
  my_interpretation: Field.nullable(),
  improvement_idea: Field.nullable(),
  thought_seed: z.string().nullable().describe("사용자가 더 생각해 볼 만한 새 열린 질문 하나 (존댓말)"),
});

const SYSTEM = `${COMMON_RULES}

지금 할 일: 사용자의 감상 기록(인터뷰 답, 첫인상, 자유 기록 원문)을 바탕으로 '분석 카드'를 JSON으로 만듭니다.
- 카드의 모든 문장에는 근거(source)를 붙입니다. 근거는 질문 번호('Q1'), '첫인상', '한줄평', 또는 자유 기록 원문에서 글자 그대로 옮긴 짧은 구절(10~60자)입니다.
- 사용자가 한 말에 기대어 짧게 정리합니다. 사용자의 표현을 최대한 살리고, 멋을 부려 다시 쓰지 않습니다.
- 근거가 없는 항목은 null 또는 빈 배열로 둡니다. 억지로 채우지 않습니다. 특히 my_interpretation 은 사용자가 직접 해석을 말했을 때만 씁니다.
- 사용자 말을 넘어서는 해석이 꼭 필요하면 is_inferred 를 true 로 합니다.
- improvement_idea 는 아쉬웠던 점에 대한 사용자의 개선 생각이 있을 때만 씁니다.
- 작품에 대한 사실(줄거리, 제작자 등)을 덧붙이지 않습니다. 가사·본문·대사를 새로 인용하지 않습니다.
- 항목 설명: one_liner(한 줄 평), key_elements(핵심 장면·요소, 0~3개), character(캐릭터의 욕망과 결핍), narrative(서사 포인트), sensory(감각 포인트: 비주얼·사운드·연출), concept_marketing(콘셉트·마케팅·밈·타이밍 포인트), my_interpretation(내 해석), improvement_idea(개선 아이디어).
- thought_seed: 사용자가 아직 다루지 않은 쪽으로 한 걸음 더 생각해 볼 열린 질문 하나.

예시 출력 형식:
{"one_liner":{"value":"말보다 행동이 먼저인 조연 수진에게 마음이 갔던 드라마","source":["Q1","Q3"],"is_inferred":false},"key_elements":[{"value":"수진이 말없이 주인공의 짐을 들어 주는 장면","source":["Q3"],"is_inferred":false}],"character":{"value":"말보다 행동으로 마음을 보여 주는 인물에게 공감함","source":["Q3"],"is_inferred":false},"narrative":null,"sensory":null,"concept_marketing":null,"my_interpretation":null,"improvement_idea":{"value":"중반 회사 에피소드를 두 화 정도로 줄였다면 좋았을 것","source":["Q4"],"is_inferred":false},"thought_seed":"수진 같은 인물에게 끌리는 이유가 다른 작품에서도 반복되나요?"}`;

/** 분석 카드 만들기. 키가 없으면 unavailable 을 돌려주고, 브라우저가 기본 카드를 만듦 */
export async function POST(req: Request) {
  let body: CardRequest;
  try {
    body = await req.json();
    if (!body?.record || !Array.isArray(body?.qa)) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });

  const labels = new Map(body.qa.map((q, i) => [`Q${i + 1}`, `turn:${q.id}`]));
  const freeText = body.record.freeText ?? "";
  const toSources = (src: string[]) =>
    Array.from(
      new Set(
        src
          .map((s) => s.trim().replace(/^['"‘“]|['"’”]$/g, ""))
          .map((s) => {
            const q = s.match(/^Q\s*(\d+)$/i);
            if (q) return labels.get(`Q${q[1]}`) ?? null;
            if (s === "첫인상" && body.record.firstImpression) return "first";
            if ((s === "한줄평" || s === "한 줄 평") && body.record.oneLiner) return "oneliner";
            if (s.length >= 2 && freeText.includes(s)) return `text:${s}`;
            return null;
          })
          .filter((s): s is string => !!s),
      ),
    );

  try {
    const result = await askJson({
      system: SYSTEM,
      user: `${asData("record", body.record)}\n\n${asData(
        "interview",
        body.qa.map((q, i) => ({ no: `Q${i + 1}`, question: q.question, type: q.questionType, point: q.point, answer: q.answer })),
      )}\n\n위 기록으로 분석 카드를 만들어 주세요.`,
      schema: CardSchema,
      maxTokens: 6000,
    });
    if (!result) return NextResponse.json({ error: "카드를 만들지 못했어요." });

    const fields: CardField[] = [];
    const push = (key: string, f: z.infer<typeof Field> | null) => {
      if (!f || !f.value?.trim() || f.value.length > 300) return;
      const source = toSources(f.source ?? []);
      if (!source.length) return; // 근거 없는 문장은 넣지 않음
      fields.push({ key, value: f.value.trim(), source, isInferred: Boolean(f.is_inferred), userEdited: false });
    };
    push("one_liner", result.one_liner);
    result.key_elements.slice(0, 3).forEach((f) => push("key_elements", f));
    (["character", "narrative", "sensory", "concept_marketing", "my_interpretation", "improvement_idea"] as const).forEach((k) => push(k, result[k]));
    const seed = result.thought_seed?.trim();
    return NextResponse.json({ fields, thoughtSeed: seed && seed.length <= 160 ? seed : null });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요.", keyProblem: e.message === "bad-key" });
    console.error("[card/generate]", e);
    return NextResponse.json({ error: "카드를 만들지 못했어요." });
  }
}
