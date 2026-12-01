import type { ReactNode } from "react";

type CardProps = {
  title?: ReactNode;
  /** 제목 오른쪽에 놓을 버튼 등 */
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
};

/** 종이 카드: 얇은 테두리, 작은 둥글기, 아주 약한 그림자 */
export function Card({ title, action, className = "", children }: CardProps) {
  return (
    <section className={`rounded-[5px] border border-line bg-sheet p-6 shadow-paper ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-4">
          {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
