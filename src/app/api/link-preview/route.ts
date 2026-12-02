import { NextResponse } from "next/server";
import { FETCH_HEADERS, isFetchableUrl } from "@/lib/safeUrl";
import { parseOgMeta } from "@/lib/ogMeta";

/** 링크의 og:title, og:image, og:site_name을 읽어 옵니다. (AI 아님) */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  const url = isFetchableUrl(raw);
  if (!url) return NextResponse.json({ error: "올바른 링크가 아니에요" }, { status: 400 });

  try {
    const res = await fetch(url, { headers: FETCH_HEADERS, redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    // 너무 큰 페이지는 앞부분만 읽습니다
    const html = (await res.text()).slice(0, 500_000);

    const { title, image, siteName } = parseOgMeta(html, res.url);

    if (!title && !image) throw new Error("no meta");
    return NextResponse.json({ title, image: image || null, site_name: siteName || null });
  } catch {
    return NextResponse.json({ error: "미리보기를 가져오지 못했어요" }, { status: 502 });
  }
}
