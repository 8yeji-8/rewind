import type { ReactNode } from "react";

/** 각 화면 맨 위 제목 영역 */
export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="mb-8 flex items-end justify-between gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-2 text-[15px] text-ink-soft">{description}</p>}
      </div>
      {action}
    </header>
  );
}

/** 아직 만들지 않은 영역을 표시하는 점선 상자 */
export function ComingSoon({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-48 items-center justify-center rounded-[5px] border-2 border-dashed border-line bg-sheet/60 p-8 text-center text-[15px] text-ink-soft">
      {children}
    </div>
  );
}
