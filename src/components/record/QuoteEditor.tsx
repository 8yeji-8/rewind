"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { QUOTE_KINDS } from "@/lib/constants";
import { newId } from "@/lib/db";
import type { Quote } from "@/lib/types";
import { AutoTextarea } from "./AutoTextarea";
import { inputClass, textareaClass } from "./Field";

/** 인용 메모 여러 개: 인용 내용, 종류, 위치, 왜 남았는지 */
export function QuoteEditor({ quotes, onChange }: { quotes: Quote[]; onChange: (q: Quote[]) => void }) {
  const update = (id: string, p: Partial<Quote>) => onChange(quotes.map((q) => (q.id === id ? { ...q, ...p } : q)));

  return (
    <div className="flex flex-col gap-4">
      {quotes.map((q, i) => (
        <div key={q.id} className="relative rounded-2xl border border-line bg-paper/60 p-4 pl-5">
          <span aria-hidden className="absolute bottom-3 left-0 top-3 w-1 rounded-r bg-note-pink" />
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-soft">인용 메모 {i + 1}</span>
            <button type="button" onClick={() => onChange(quotes.filter((x) => x.id !== q.id))} className="inline-flex items-center gap-1 text-xs text-ink-soft hover:text-terracotta">
              <Trash2 size={13} aria-hidden /> 지우기
            </button>
          </div>
          <textarea
            value={q.text}
            onChange={(e) => update(q.id, { text: e.target.value })}
            rows={2}
            placeholder="마음에 남은 문장, 가사, 대사를 그대로 적어 주세요"
            className={textareaClass}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-line bg-sheet p-0.5">
              {QUOTE_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => update(q.id, { kind: k })}
                  className={`h-8 rounded-full px-3 text-sm ${q.kind === k ? "bg-navy text-sheet" : "text-ink-soft hover:text-ink"}`}
                >
                  {k}
                </button>
              ))}
            </div>
            <input
              value={q.location ?? ""}
              onChange={(e) => update(q.id, { location: e.target.value || undefined })}
              placeholder="위치 (페이지, 회차, 트랙, 시간 등)"
              className={`${inputClass} h-9 w-60`}
            />
          </div>
          <AutoTextarea
            singleLine
            value={q.note ?? ""}
            onChange={(v) => update(q.id, { note: v || undefined })}
            placeholder="왜 남았는지 한 줄 (선택)"
            aria-label="왜 남았는지"
            className="mt-2 !py-2"
          />
        </div>
      ))}
      <div>
        <Button variant="secondary" size="sm" icon={<Plus size={15} aria-hidden />} onClick={() => onChange([...quotes, { id: newId(), text: "", kind: "문장" }])}>
          인용 메모 추가
        </Button>
      </div>
    </div>
  );
}
