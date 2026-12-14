"use client";

import { useEffect, useState } from "react";
import { contentTheme, type CardTheme } from "./constants";
import { useImageUrl } from "./useImageUrl";

/*
 * 표지 사진의 메인 컬러 뽑기.
 * 사진을 아주 작게(32x32) 줄여 픽셀 색을 세고, 너무 어둡거나 밝거나 회색인 픽셀은 빼고
 * 선명한 색 중 가장 많이 나온 색을 고릅니다. 서버나 AI 없이 브라우저 안에서만 계산해요.
 * 흑백·회색 사진처럼 뽑을 색이 없으면 null → 콘텐츠 종류 색을 씁니다.
 */

const cache = new Map<string, CardTheme | null>();

function toHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

function rgbToHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

/** 밝기 (WCAG 상대 휘도) */
function luminance(r: number, g: number, b: number) {
  const c = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** 바탕색에 맞는 글자색: 검정과 흰색 중 대비가 큰 쪽 */
export function inkFor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const L = luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? "#000000" : "#FFFFFF";
}

export async function extractCoverColor(url: string): Promise<CardTheme | null> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  // 색상(hue)을 24칸으로 나눠, 선명할수록 무게를 더 줘서 셉니다
  const bins = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a < 200) continue;
    const [h, s, l] = rgbToHsl(r, g, b);
    if (s < 0.22 || l < 0.12 || l > 0.92) continue;
    const w = s * (1 - Math.abs(l - 0.55));
    const bin = bins[Math.floor(h * 24) % 24];
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  // 선명한 픽셀이 전체의 6%도 안 되면 색이 없는 사진으로 봅니다
  if (best.w < size * size * 0.06 * 0.4) return null;

  // 평균색을 조금 더 또렷하게: 채도는 올리고 밝기는 카드에 맞게 다듬기
  const [h, s, l] = rgbToHsl(best.r / best.w, best.g / best.w, best.b / best.w);
  const [r, g, b] = hslToRgb(h, Math.min(1, s * 1.15 + 0.05), Math.min(0.78, Math.max(0.3, l)));
  const bg = toHex(r, g, b);
  return { bg, ink: inkFor(bg) };
}

/** 기록 표지 사진의 카드 색. 사진이 없거나 색을 못 뽑으면 콘텐츠 종류 색 */
export function useCoverTheme(coverImageId?: string, contentType?: string): { theme: CardTheme; url?: string } {
  const url = useImageUrl(coverImageId);
  const fallback = contentTheme(contentType);
  const [theme, setTheme] = useState<CardTheme | null | undefined>(coverImageId ? cache.get(coverImageId) : null);

  useEffect(() => {
    if (!coverImageId || !url) {
      setTheme(null);
      return;
    }
    if (cache.has(coverImageId)) {
      setTheme(cache.get(coverImageId));
      return;
    }
    let alive = true;
    extractCoverColor(url)
      .catch(() => null)
      .then((t) => {
        cache.set(coverImageId, t);
        if (alive) setTheme(t);
      });
    return () => {
      alive = false;
    };
  }, [coverImageId, url]);

  return { theme: theme ?? fallback, url };
}
