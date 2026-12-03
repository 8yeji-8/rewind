import { NextResponse } from "next/server";
import { aiConfigured } from "@/lib/ai.server";

export const dynamic = "force-dynamic";

/** AI 사용 가능 여부만 알려 줌 (키 값은 절대 돌려주지 않음) */
export async function GET() {
  return NextResponse.json({ configured: aiConfigured() });
}
