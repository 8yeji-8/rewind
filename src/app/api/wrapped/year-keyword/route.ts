import { keywordRoute } from "@/lib/keyword.server";

/** 올해의 Re:wind 키워드 (3차 D). 결산을 처음 열 때 1회, "다시 만들기" 때만 불러요 */
export async function POST(req: Request) {
  return keywordRoute(req, "year");
}
