import { FETCH_HEADERS, isFetchableUrl } from "@/lib/safeUrl";

const MAX_BYTES = 10 * 1024 * 1024;

/** 링크 미리보기 썸네일을 대신 받아 옵니다. (브라우저에서 바로 받으면 막히는 경우가 많아서) */
export async function GET(req: Request) {
  const url = isFetchableUrl(new URL(req.url).searchParams.get("url") ?? "");
  if (!url) return new Response("bad url", { status: 400 });

  try {
    const res = await fetch(url, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(8000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return new Response("not image", { status: 502 });
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return new Response("too large", { status: 413 });
    return new Response(buf, { headers: { "content-type": type, "cache-control": "no-store" } });
  } catch {
    return new Response("failed", { status: 502 });
  }
}
