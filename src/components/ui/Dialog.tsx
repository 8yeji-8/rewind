"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** 아래 버튼 영역 */
  footer?: ReactNode;
  /** wide: 미리보기가 있는 큰 창 (공유 등) */
  size?: "md" | "wide";
};

/** 화면 가운데 뜨는 작은 창 (확인 창, 폴더 이름 입력 등) */
export function Dialog({ open, onClose, title, children, footer, size = "md" }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  // body 바로 아래에 그려서, 고정 막대 같은 부모 안에 있어도 화면 가운데에 뜨게 함
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full rounded-[28px] bg-sheet p-7 ${size === "wide" ? "max-h-[92vh] max-w-[1080px] overflow-y-auto" : "max-w-md"} shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="text-ink-soft hover:text-ink">
            <X size={18} />
          </button>
        </div>
        <div className="text-[15px] text-ink">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
