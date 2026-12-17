import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { aiConfigured, modelName } from "@/lib/ai.server";
import { passcodeOk, passcodeRequired } from "@/lib/passcode.server";

export const dynamic = "force-dynamic";

/**
 * AI 사용 가능 여부 (키 값은 절대 돌려주지 않음)
 * ?check=1 이면 키로 실제 연결이 되는지 확인 (모델 정보만 읽어서 요금이 들지 않음)
 */
export async function GET(req: Request) {
  const keySet = aiConfigured();
  const needPasscode = passcodeRequired();
  const passOk = passcodeOk(req.headers);
  // configured: 이 브라우저에서 AI를 바로 쓸 수 있는지 (키가 있고, 비밀번호가 필요하면 맞게 들어 있음)
  const configured = keySet && passOk;
  const model = modelName();
  const base = { configured, keySet, passcodeRequired: needPasscode, passcodeOk: passOk, model };
  if (!configured || new URL(req.url).searchParams.get("check") !== "1") return NextResponse.json(base);
  try {
    await new Anthropic().models.retrieve(model);
    return NextResponse.json({ ...base, ok: true });
  } catch (e) {
    let problem = "AI 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.";
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) problem = "API 키가 올바르지 않아요. 키를 다시 확인해 주세요.";
    else if (e instanceof Anthropic.NotFoundError) problem = `모델 이름(${model})을 찾지 못했어요. .env.local 의 ANTHROPIC_MODEL 을 비우거나 고쳐 주세요.`;
    else if (e instanceof Anthropic.APIError) problem = `AI 서버가 오류를 알려 왔어요. (${e.status ?? "알 수 없음"})`;
    return NextResponse.json({ ...base, ok: false, problem });
  }
}
