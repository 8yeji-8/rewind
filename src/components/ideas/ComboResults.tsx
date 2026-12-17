"use client";

import { useState } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui";
import { addIdea } from "@/lib/ideas";
import { toast } from "@/lib/toast";
import type { Idea, RewindRecord } from "@/lib/types";
import { AiBadge } from "./IdeaCard";

export type Combo = { title: string; description: string; usedParts: { ideaId: string; excerpt: string }[] };

/** AI 조합 결과: "AI 제안" 라벨이 붙은 제안 카드. 저장하지 않은 제안은 닫으면 사라져요 */
export function ComboResults({
  state,
  combos,
  materials,
  recordsById,
  onRetry,
  onClose,
}: {
  state: "working" | "error" | "done";
  combos: Combo[];
  materials: Idea[];
  recordsById: Map<string, RewindRecord>;
  onRetry: () => void;
  onClose: () => void;
}) {
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const byId = new Map(materials.map((m) => [m.id, m]));
  const materialName = (m: Idea) => m.title || recordsById.get(m.sourceRecordIds[0])?.title || "직접 쓴 아이디어";

  const save = async (c: Combo, i: number) => {
    const recordIds = [...new Set(materials.flatMap((m) => m.sourceRecordIds))];
    const records = recordIds.map((id) => recordsById.get(id)).filter(Boolean) as RewindRecord[];
    await addIdea({
      title: c.title,
      content: c.description,
      origin: "ai_combo",
      isAiGenerated: true,
      records,
      sourceIdeaIds: materials.map((m) => m.id),
      points: [...new Set(materials.flatMap((m) => m.points))],
      contentTypes: [...new Set(materials.flatMap((m) => m.contentTypes))],
    });
    setSaved((s) => ({ ...s, [i]: true }));
    toast("제안을 서랍에 저장했어요.");
  };

  return (
    <section className="mb-10 rounded-[32px] bg-forest px-7 pb-7 pt-6 text-mint" aria-label="조합 제안">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-[-0.03em]">조합해 본 방향</h2>
          <p className="mt-1 text-sm font-medium opacity-85">{materials.map((m) => `'${materialName(m)}'`).join(" + ")} 카드의 내 말을 재료로 썼어요.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="조합 닫기" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mint/15 hover:bg-mint/25">
          <X size={18} />
        </button>
      </div>

      {state === "working" && <p className="mt-6 text-[15px] font-semibold">카드를 엮어 보는 중이에요…</p>}
      {state === "error" && (
        <div className="mt-6 flex items-center gap-3">
          <p className="text-[15px] font-semibold">조합을 만들지 못했어요.</p>
          <button type="button" onClick={onRetry} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-mint px-4 text-sm font-bold text-forest">
            <RefreshCw size={14} aria-hidden /> 다시 시도
          </button>
        </div>
      )}
      {state === "done" && (
        <div className="mt-6 grid grid-cols-3 gap-3">
          {combos.map((c, i) => (
            <article key={i} className="flex flex-col rounded-[24px] bg-sheet p-5 text-ink">
              <div>
                <AiBadge />
              </div>
              <h3 className="mt-3 text-[17px] font-extrabold leading-snug tracking-[-0.02em]">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed">{c.description}</p>
              <div className="mt-4 rounded-[16px] bg-paper px-3.5 py-3">
                <p className="text-[11px] font-bold text-ink-soft">가져온 부분</p>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {c.usedParts.map((u, k) => {
                    const m = byId.get(u.ideaId);
                    return (
                      <li key={k} className="text-xs leading-relaxed">
                        &ldquo;{u.excerpt}&rdquo; <span className="font-semibold text-ink-soft">{m ? `(${materialName(m)})` : ""}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="mt-auto pt-4">
                {saved[i] ? (
                  <span className="inline-flex h-9 items-center gap-1 text-sm font-bold text-ink-soft">
                    <Check size={15} aria-hidden /> 서랍에 저장했어요
                  </span>
                ) : (
                  <Button size="sm" onClick={() => save(c, i)}>
                    서랍에 저장
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
