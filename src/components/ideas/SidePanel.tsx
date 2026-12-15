"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** 오른쪽에서 열리는 패널 (아이디어 상세, 새 아이디어) */
export function SidePanel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/25" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-[460px] max-w-full flex-col overflow-y-auto rounded-l-[32px] bg-paper px-7 pb-8 pt-7 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="flex size-9 items-center justify-center rounded-full bg-sheet text-ink-soft hover:text-ink">
            <X size={18} />
          </button>
        </div>
        {children}
      </aside>
    </div>,
    document.body,
  );
}
