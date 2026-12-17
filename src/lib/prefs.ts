"use client";
// 3차 마이페이지 설정 (M2·M4, S4 안내 숨김). 이 브라우저에만 저장해요.
import { useSyncExternalStore } from "react";
import type { PointDirection } from "./constants";

export interface UserSettings {
  /** 새 1분·심층 기록에서 처음 고를 포인트 기록 방향 */
  defaultPointDirection: PointDirection;
  /** 새 자유 기록의 "분석하지 않기" 기본값 */
  defaultNoAnalysisForFree: boolean;
  /** 홈의 "더 이야기해 볼까요?" (1분 기록 다시 묻기) */
  followUpPromptEnabled: boolean;
  /** 잠깐 숨긴 안내: key → 언제까지 (ISO) */
  hiddenNotices: { key: string; until: string }[];
  /** 공유 페이지에 보일 닉네임 */
  nickname?: string;
}

export const DEFAULT_SETTINGS: UserSettings = {
  defaultPointDirection: "liked",
  defaultNoAnalysisForFree: false,
  followUpPromptEnabled: true,
  hiddenNotices: [],
};

const KEY = "rewind:settings";
const listeners = new Set<() => void>();
let cache: UserSettings | null = null;

export function getSettings(): UserSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  if (cache) return cache;
  try {
    cache = { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<UserSettings>) };
  } catch {
    cache = DEFAULT_SETTINGS;
  }
  return cache;
}

export function updateSettings(patch: Partial<UserSettings>) {
  cache = { ...getSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export function resetSettings() {
  cache = null;
  localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSettings() {
  return useSyncExternalStore(subscribe, getSettings, () => DEFAULT_SETTINGS);
}

export function isNoticeHidden(s: UserSettings, key: string) {
  const n = s.hiddenNotices.find((h) => h.key === key);
  return !!n && new Date(n.until).getTime() > Date.now();
}

export function hideNotice(key: string, days: number) {
  const until = new Date(Date.now() + days * 86400000).toISOString();
  updateSettings({ hiddenNotices: [...getSettings().hiddenNotices.filter((h) => h.key !== key), { key, until }] });
}
