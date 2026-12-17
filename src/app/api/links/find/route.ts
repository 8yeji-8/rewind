import { NextResponse } from "next/server";
import { z } from "zod";
import { AiUnavailable, COMMON_RULES, aiConfigured, asData, askJson } from "@/lib/ai.server";
import type { RecordSummary } from "@/lib/links";

const LINK_TYPES = ["same_point", "character", "narrative", "emotion", "mood", "same_dislike", "idea"] as const;

const Schema = z.object({
  links: z
    .array(
      z.object({
        record_id: z.string().describe("연결할 후보 기록 id"),
        link_type: z.enum(LINK_TYPES).describe("연결 유형"),
        reason: z.string().describe("두 기록 모두에 해당하는 이유 한 문장. 존댓말. 예: 두 기록 모두 '말보다 행동으로 보여 주는 인물'이 좋았다고 하셨어요."),
        evidence: z
          .array(
            z.object({
              record_id: z.string().describe("근거가 나온 기록 id (현재 기록 또는 이 후보)"),
              source: z.string().describe("근거 종류: texts 의 source 값 또는 '좋았던 포인트', '아쉬웠던 포인트', '감정'"),
              excerpt: z.string().describe("그 기록에 사용자가 실제로 쓴 말 그대로 (60자 이내). 포인트·감정이면 그 이름"),
            }),
          )
          .describe("두 기록 각각에서 하나 이상"),
      }),
    )
    .describe("연결 0~3개. 근거가 약하면 빈 배열"),
});

// 같은 기록은 하루 3회까지 (서버 메모리 기준의 간단한 제한. 브라우저에서도 따로 세요)
const runs = new Map<string, number>();
function overLimit(recordId: string) {
  const key = `${new Date().toISOString().slice(0, 10)}|${recordId}`;
  const n = (runs.get(key) ?? 0) + 1;
  runs.set(key, n);
  if (runs.size > 5000) runs.clear();
  return n > 3;
}

/** 작품 연결 판정 (2차 기능 B). 사용자가 한 말에 근거한 연결만 돌려줍니다 */
export async function POST(req: Request) {
  let current: RecordSummary;
  let candidates: RecordSummary[];
  try {
    const body = await req.json();
    current = body.current;
    candidates = body.candidates;
    if (!current?.id || !Array.isArray(candidates) || candidates.length > 15 || JSON.stringify(body).length > 60000) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  if (!aiConfigured()) return NextResponse.json({ unavailable: true });
  if (!candidates.length) return NextResponse.json({ links: [] });
  if (overLimit(current.id)) return NextResponse.json({ error: "오늘은 이 기록의 연결을 충분히 찾았어요. 내일 다시 시도해 주세요.", limit: true });

  const byId = new Map([current, ...candidates].map((s) => [s.id, s]));
  const norm = (t: string) => t.replace(/[\s'"‘’“”.,!?…]/g, "");
  /** 근거가 그 기록에 실제로 있는 말인지 확인 */
  const grounded = (recordId: string, excerpt: string) => {
    const s = byId.get(recordId);
    if (!s || !excerpt.trim()) return false;
    const hay = norm([...s.texts.map((t) => t.text), ...s.liked, ...s.disliked.flatMap((d) => [d.point, ...d.reasons]), ...s.emotions].join("|"));
    return hay.includes(norm(excerpt).slice(0, 20));
  };

  try {
    const result = await askJson({
      system: `${COMMON_RULES}

지금 할 일: 사용자의 현재 기록(current)과 과거 기록 후보(candidates)를 보고, 사용자가 한 말을 기준으로 이어지는 기록을 찾습니다.
- 작품 정보(줄거리, 장르, 제작자)가 아니라 사용자가 쓴 포인트·이유·감정·답변·자유 기록이 닮았을 때만 연결합니다. 콘텐츠 종류가 달라도 됩니다.
- 연결 유형: same_point(같은 포인트가 좋았음), character(비슷한 캐릭터 유형), narrative(비슷한 서사 패턴), emotion(비슷한 감정), mood(비슷한 분위기), same_dislike(같은 아쉬움), idea(한 기록의 생각이 다른 기록으로 이어짐).
- 근거가 약하면 연결하지 않습니다. 억지로 만들지 말고, 없으면 빈 배열을 돌려줍니다. 최대 3개, 가장 뚜렷한 것부터.
- reason은 어느 쪽 기록에서 봐도 맞는 한 문장으로, "두 기록 모두 ~", "두 기록에서 모두 ~" 처럼 씁니다. 사용자가 한 말을 짧게 짚되 고쳐 쓰지 않습니다. 작품 제목을 reason에 넣지 않습니다.
- evidence의 excerpt는 그 기록에 사용자가 실제로 쓴 말을 그대로 옮깁니다(포인트·감정이면 그 이름). 현재 기록과 후보 기록 양쪽에서 하나 이상씩 넣습니다.
- 사용자를 단정하지 않습니다.`,
      user: `${asData("current", current)}\n\n${asData("candidates", candidates)}`,
      schema: Schema,
      maxTokens: 3000,
    });
    if (!result) return NextResponse.json({ error: "연결을 찾지 못했어요." });
    const seen = new Set<string>();
    const links = result.links
      .filter((l) => l.record_id !== current.id && byId.has(l.record_id) && !seen.has(l.record_id) && seen.add(l.record_id))
      .map((l) => ({
        recordId: l.record_id,
        linkType: l.link_type,
        reason: l.reason.trim(),
        evidence: l.evidence
          .filter((e) => (e.record_id === current.id || e.record_id === l.record_id) && grounded(e.record_id, e.excerpt))
          .map((e) => ({ recordId: e.record_id, source: e.source.trim(), excerpt: e.excerpt.trim() })),
      }))
      // 두 기록 양쪽에 근거가 있어야 연결
      .filter((l) => l.reason && l.evidence.some((e) => e.recordId === current.id) && l.evidence.some((e) => e.recordId === l.recordId))
      .slice(0, 3);
    return NextResponse.json({ links });
  } catch (e) {
    if (e instanceof AiUnavailable) return NextResponse.json({ error: "AI에 연결하지 못했어요.", keyProblem: e.message === "bad-key" });
    console.error("[links/find]", e);
    return NextResponse.json({ error: "연결을 찾지 못했어요." });
  }
}
