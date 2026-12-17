import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui";

/** 기록이 하나도 없을 때: 빈 진열장 */
export function EmptyShelf() {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <div className="mb-8 w-full max-w-xl">
        <div className="flex items-end justify-center gap-4 px-6">
          {[-3, 2, -1, 3, -2].map((r, i) => (
            <div key={i} className="aspect-[4/5] w-20 rounded-full border-2 border-dashed border-line" style={{ rotate: `${r}deg` }} />
          ))}
        </div>
        <div className="mt-2 h-2 rounded-full bg-line/70" />
        <div className="mx-6 h-3 bg-gradient-to-b from-line/40 to-transparent" />
      </div>
      <p className="text-lg font-semibold">아직 진열장이 비어 있어요</p>
      <p className="mt-2 text-[15px] text-ink-soft">첫 기록을 남기면 여기에 표지로 쌓여요. 마이페이지에서 샘플 기록을 불러와 둘러볼 수도 있어요.</p>
      <ButtonLink href="/record/quick" className="mt-6" icon={<Plus size={17} aria-hidden />}>
        첫 기록 남기기
      </ButtonLink>
    </div>
  );
}
