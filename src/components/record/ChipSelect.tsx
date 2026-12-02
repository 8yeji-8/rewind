"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus } from "lucide-react";
import { Chip } from "@/components/ui";
import { addCustomChip, db } from "@/lib/db";
import type { NoteColor } from "@/lib/constants";
import type { CustomChipKind } from "@/lib/types";

type Props = {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  variant?: "liked" | "disliked" | "neutral";
  colorOf?: (label: string) => NoteColor;
  /** 하나만 고르는 칩 (콘텐츠 종류) */
  single?: boolean;
  /** "기타(직접 입력)"으로 만든 칩을 저장·표시할 종류. 없으면 직접 입력 칸을 숨깁니다 */
  customKind?: CustomChipKind;
};

/** 칩 여러 개. 한 번 누르면 선택, 다시 누르면 해제. 끝에 "기타(직접 입력)" */
export function ChipSelect({ options, selected, onChange, variant = "neutral", colorOf, single, customKind }: Props) {
  const custom = useLiveQuery(
    () => (customKind ? db.customChips.where("kind").equals(customKind).sortBy("createdAt") : []),
    [customKind],
  );
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  // 기본 목록 + 직접 추가한 칩 + (예전에 고른 값 중 목록에 없는 것)
  const all = [...options];
  for (const c of custom ?? []) if (!all.includes(c.label)) all.push(c.label);
  for (const s of selected) if (!all.includes(s)) all.push(s);

  const toggle = (label: string) => {
    if (single) onChange(selected[0] === label ? [] : [label]);
    else onChange(selected.includes(label) ? selected.filter((x) => x !== label) : [...selected, label]);
  };

  const commit = async () => {
    const label = draft.trim();
    if (label && customKind) {
      await addCustomChip(customKind, label);
      if (!selected.includes(label)) onChange(single ? [label] : [...selected, label]);
    }
    setDraft("");
    setAdding(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {all.map((label) => (
        <Chip
          key={label}
          label={label}
          variant={variant}
          color={colorOf?.(label)}
          selected={selected.includes(label)}
          onToggle={() => toggle(label)}
        />
      ))}
      {customKind &&
        (adding ? (
          <span className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-navy bg-sheet pl-2 pr-1">
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  commit();
                }
                if (e.key === "Escape") setAdding(false);
              }}
              onBlur={commit}
              placeholder="직접 입력"
              className="w-24 bg-transparent text-sm focus:outline-none"
            />
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-dashed border-line px-3 text-sm text-ink-soft hover:border-ink-soft hover:text-ink"
          >
            <Plus size={14} aria-hidden />
            기타(직접 입력)
          </button>
        ))}
    </div>
  );
}
