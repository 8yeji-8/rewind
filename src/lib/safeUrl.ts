/** 서버 라우트가 읽어도 되는 주소인지 확인 (http/https만, 내 컴퓨터·내부망 주소는 막음) */
export function isFetchableUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "[::1]"
  ) {
    return null;
  }
  return url;
}

export const FETCH_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; RewindLinkPreview/1.0)",
  "Accept-Language": "ko,en;q=0.8",
};
