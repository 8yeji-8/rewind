import { z } from "zod";
import type { InterviewContext, Slot } from "@/lib/interview";

export const AiQuestionSchema = z.object({
  question: z.string().describe("사용자에게 보여 줄 질문 한 문장 (존댓말)"),
  options: z.array(z.string()).describe("선택형·장면 고르기일 때 고를 수 있는 짧은 보기 4~6개. 다른 형식이면 빈 배열"),
  scale_labels: z.array(z.string()).describe("척도형일 때 [1점 쪽 라벨, 5점 쪽 라벨]. 다른 형식이면 빈 배열"),
  starters: z.array(z.string()).describe("열린 질문일 때 답을 시작하기 쉬운 문장 시작 도우미 2~3개. 빈칸은 ___ 로 표시. 다른 형식이면 빈 배열"),
});
export type AiQuestion = z.infer<typeof AiQuestionSchema>;

export type QuestionRequest = {
  context: InterviewContext;
  slot: Slot;
  exclude?: string[];
  rephraseOf?: string;
  index?: number;
  total?: number;
};

const FORMAT_GUIDE: Record<Slot["format"], string> = {
  choice: "선택형: 보기 중에서 고르는 질문. options에 짧은 보기 4~6개(각 15자 이내). 사용자가 여러 개를 고를 수 있고 직접 입력도 할 수 있습니다.",
  scale: "척도형: 1~5 사이로 답하는 질문. scale_labels에 [1점 쪽 라벨, 5점 쪽 라벨] (각 12자 이내).",
  element_pick: "장면·요소 고르기: 작품에서 떠오르는 장면이나 요소를 키워드로 고르는 질문. options에 짧은 키워드 4~6개. 작품의 실제 장면을 지어내지 말고, 사용자가 말한 내용이나 일반적인 요소(예: 오프닝, 결말, 색감)로만 만드세요.",
  open: "열린 질문: 자유롭게 글로 답하는 질문. starters에 답을 시작하기 쉬운 문장 2~3개(빈칸은 ___).",
};

const TYPE_GUIDE: Record<Slot["questionType"], string> = {
  main: "본 질문입니다.",
  follow_up: "꼬리 질문입니다. 바로 앞 답이 짧거나 이유가 빠졌으니, 그 답을 조금 더 구체적으로 꺼낼 수 있게 짧게 물어보세요.",
  counter: "반대 시선 질문입니다. 사용자와 다르게 느낄 사람의 입장을 떠올려 보게 하세요. (예: 이 작품을 아쉽게 느낄 분은 어떤 이유일까요?)",
  improvement: "개선 질문입니다. 아쉬웠던 포인트가 어떻게 달랐다면 더 좋았을지 묻습니다. (예: 그 부분이 어떻게 달랐다면 더 좋았을까요?)",
};

const DIRECTION_GUIDE = {
  liked: "사용자는 '좋았던 점'을 기록하고 있습니다. 좋았던 이유 위주로 물어보세요.",
  disliked: "사용자는 '아쉬웠던 점'을 기록하고 있습니다. 아쉬운 이유와 개선 아이디어 위주로 물어보세요.",
  both: "사용자는 좋았던 점과 아쉬웠던 점을 모두 기록하고 있습니다. 양쪽을 고르게 물어보세요.",
};

export function slotInstruction(req: QuestionRequest) {
  const { slot } = req;
  const lines = [
    DIRECTION_GUIDE[req.context.direction],
    TYPE_GUIDE[slot.questionType],
    slot.point
      ? `이번 질문은 '${slot.point}' 포인트(${slot.side === "disliked" ? "아쉬웠던 쪽" : "좋았던 쪽"}${slot.pointGroup ? `, '${slot.pointGroup}' 그룹` : ""})에 대해 묻습니다.`
      : "특정 포인트 없이 감상 전체에 대해 묻습니다.",
    `질문 형식: ${FORMAT_GUIDE[slot.format]}`,
  ];
  if (req.index !== undefined && req.total) lines.push(`전체 ${req.total}개 질문 중 ${req.index + 1}번째입니다. 앞쪽은 가볍게, 뒤쪽은 깊게 묻습니다.`);
  if (slot.easy) lines.push("사용자가 '잘 모르겠어요'를 여러 번 눌렀습니다. 보기 중에서 고르거나 점수만 매기면 되는, 부담 없는 쉬운 질문으로 만들어 주세요.");
  if (req.rephraseOf) lines.push(`사용자가 아래 질문 대신 '다른 질문'을 원했습니다. 같은 의도를 다른 각도로 물어보세요: ${req.rephraseOf}`);
  if (req.exclude?.length) lines.push(`이미 한 질문과 겹치지 않게 하세요:\n- ${req.exclude.slice(-10).join("\n- ")}`);
  return lines.join("\n");
}
