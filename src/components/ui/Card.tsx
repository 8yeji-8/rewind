import type { ReactNode } from "react";

type CardProps = {
  title?: ReactNode;
  /** 제목 오른쪽에 놓을 버튼 등 */
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
};

/** 흰 면 카드: 테두리 없이 큰 둥글기 */
export function Card({ title, action, className = "", children }: CardProps) {
  return (
    <section className={`rounded-[28px] bg-sheet p-7 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-4">
          {title && <h2 className="text-lg font-extrabold tracking-tight text-ink">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
