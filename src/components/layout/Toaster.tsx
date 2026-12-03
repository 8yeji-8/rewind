"use client";

import { useEffect, useState } from "react";
import { PartyPopper, X } from "lucide-react";
import { TOAST_EVENT } from "@/lib/toast";

/** 화면 오른쪽 아래 작은 알림 */
export function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const id = Date.now() + Math.random();
      setItems((list) => [...list, { id, text: (e as CustomEvent<string>).detail }]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== id)), 5000);
    };
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-24 right-8 z-[60] flex flex-col items-end gap-2" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="pointer-events-auto flex items-center gap-3 rounded-[4px] border border-ink/15 bg-note-yellow px-4 py-3 text-[15px] shadow-note" style={{ rotate: "-1deg" }}>
          <PartyPopper size={17} className="text-navy" aria-hidden />
          {t.text}
          <button type="button" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))} aria-label="닫기" className="text-ink-soft hover:text-ink">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
