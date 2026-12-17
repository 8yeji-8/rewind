"use client";

import { useChips } from "@/lib/chips";

/** 앱을 열면 칩 목록(기본 칩·직접 만든 칩)을 준비해요. 화면에는 아무것도 그리지 않아요 (3차 M1) */
export function ChipsBoot() {
  useChips();
  return null;
}
