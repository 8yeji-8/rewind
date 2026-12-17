"use client";
// 3차 C·D: 화면에 그린 공유 카드·결산 카드를 PNG 이미지로 저장해요 (브라우저 안에서만, 서버로 보내지 않아요)
import { getFontEmbedCSS, toPng } from "html-to-image";

export type PosterSize = "4:5" | "9:16";
export const POSTER_W = 1080;
export const posterH = (size: PosterSize) => (size === "9:16" ? 1920 : 1350);
export const POSTER_SIZES: { value: PosterSize; label: string }[] = [
  { value: "4:5", label: "1080×1350 (피드)" },
  { value: "9:16", label: "1080×1920 (스토리)" },
];

/** 글꼴을 한 번만 받아 두고 다시 써요 (이미지를 여러 장 저장할 때 빨라져요) */
let fontCss: Promise<string | undefined> | null = null;

async function render(node: HTMLElement, size: PosterSize) {
  fontCss ??= getFontEmbedCSS(node).catch(() => undefined);
  return toPng(node, {
    width: POSTER_W,
    height: posterH(size),
    pixelRatio: 1,
    cacheBust: false,
    fontEmbedCSS: await fontCss,
    // 화면에서만 쓰는 버튼(스포일러 보기 등)은 이미지에서 빼요
    filter: (el) => !(el instanceof HTMLElement && el.dataset.noExport !== undefined),
  });
}

export async function savePoster(node: HTMLElement, size: PosterSize, fileName: string) {
  const url = await render(node, size);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName.replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || "rewind"}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
