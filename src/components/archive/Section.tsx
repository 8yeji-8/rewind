import type { ReactNode } from "react";

export function Section({ id, title, count, children }: { id?: string; title: ReactNode; count: number; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <h3 className="mb-4 flex items-baseline gap-2 border-b border-line pb-2 text-base font-semibold">
        {title}
        <span className="text-sm font-normal text-ink-soft">{count}개</span>
      </h3>
      {children}
    </section>
  );
}
