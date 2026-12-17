import { NextResponse, type NextRequest } from "next/server";
import { passcodeOk } from "@/lib/passcode.server";

// AI를 부르는 서버 라우트 (Claude API 비용이 드는 곳)
const AI_ROUTES = /^\/api\/(interview|card|free|taste|ideas|links|surprise|worldview|period|recommend|wrapped)(\/|$)/;
const MAX_BODY = 200_000; // 요청 크기 제한 (글자 수 기준, 이미지는 보내지 않아요)
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = { ai: 60, other: 120 }; // 같은 주소(IP)에서 10분에 이만큼까지

// 서버 메모리 기준의 간단한 제한 (서버가 다시 켜지면 초기화돼요)
const hits = new Map<string, { n: number; start: number }>();
function tooMany(key: string, limit: number) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.start > WINDOW_MS) {
    if (hits.size > 10_000) hits.clear();
    hits.set(key, { n: 1, start: now });
    return false;
  }
  h.n++;
  return h.n > limit;
}

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isAi = AI_ROUTES.test(path);

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) {
    return NextResponse.json({ error: "요청이 너무 커요." }, { status: 413 });
  }
  if (isAi && !passcodeOk(req.headers)) {
    return NextResponse.json({ unavailable: true, passcodeRequired: true, error: "AI 기능 비밀번호를 입력해 주세요." }, { status: 401 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  if (tooMany(`${isAi ? "ai" : "other"}|${ip}`, isAi ? LIMIT.ai : LIMIT.other)) {
    return NextResponse.json({ error: "요청이 너무 잦아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
