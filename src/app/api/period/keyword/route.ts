import { keywordRoute } from "@/lib/keyword.server";

/** 기간 키워드 (3차 A). "키워드 뽑기"를 눌렀을 때만 불러요 */
export async function POST(req: Request) {
  return keywordRoute(req, "period");
}
