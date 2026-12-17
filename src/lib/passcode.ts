"use client";
// AI 기능 비밀번호 (배포용). 설정 화면이나 주소의 ?passcode= 로 받은 값을 이 브라우저에 저장하고,
// 우리 앱의 /api/ 요청에 자동으로 붙여 보냅니다. 비밀번호를 정하지 않은 로컬 개발 환경에서는 쓰이지 않아요.

export const PASSCODE_KEY = "rewind:passcode";
export const PASSCODE_HEADER = "x-rewind-passcode";

export function getPasscode() {
  try {
    return localStorage.getItem(PASSCODE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setPasscode(value: string) {
  try {
    if (value.trim()) localStorage.setItem(PASSCODE_KEY, value.trim());
    else localStorage.removeItem(PASSCODE_KEY);
  } catch {
    /* 저장할 수 없는 브라우저(사생활 보호 모드 등)는 넘어가요 */
  }
}

let installed = false;

/** 앱이 열릴 때 한 번: 주소의 passcode 를 저장하고 주소창에서 지운 뒤, /api/ 요청에 비밀번호를 붙여요 */
export function installPasscode() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("passcode");
  if (fromUrl !== null) {
    if (fromUrl.trim()) setPasscode(fromUrl);
    url.searchParams.delete("passcode");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }

  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const target = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const ours = target.startsWith("/api/") || target.startsWith(`${window.location.origin}/api/`);
    const code = ours ? getPasscode() : "";
    if (!code) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(PASSCODE_HEADER, encodeURIComponent(code));
    return original(input, { ...init, headers });
  };
}

installPasscode();
