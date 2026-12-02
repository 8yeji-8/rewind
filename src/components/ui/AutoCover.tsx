import { CONTENT_TYPE_COLORS, NOTE_COLORS, type ContentType } from "@/lib/constants";

type Props = {
  title: string;
  contentType?: string;
  /** 제작자 (있으면 아래에 작게) */
  creator?: string;
  className?: string;
};

/**
 * 이미지가 없을 때 쓰는 자동 생성 표지.
 * 콘텐츠 종류별 포스트잇 색 바탕에 종류와 제목을 고딕으로 배치합니다.
 * 크기는 감싸는 요소의 가로 길이를 따르고, 비율은 3:4입니다.
 */
export function AutoCover({ title, contentType = "기타", creator, className = "" }: Props) {
  const bg = NOTE_COLORS[CONTENT_TYPE_COLORS[contentType as ContentType] ?? "blue"];
  return (
    <div
      className={`relative flex aspect-[3/4] w-full flex-col overflow-hidden rounded-[4px] border border-ink/10 p-[9%] text-ink shadow-paper [container-type:inline-size] ${className}`}
      style={{ backgroundColor: bg }}
    >
      {/* 옅은 줄 노트 무늬 */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 15px, rgba(47,45,42,0.08) 15px 16px)" }}
      />
      <span className="relative self-start rounded-[2px] border border-ink/30 px-1.5 py-0.5 text-[max(10px,7cqw)] font-medium leading-none text-ink/70">
        {contentType}
      </span>
      <p className="relative mt-auto line-clamp-4 break-keep text-[max(13px,11cqw)] font-bold leading-snug">
        {title || "제목 없음"}
      </p>
      {creator && <p className="relative mt-1 truncate text-[max(10px,7cqw)] text-ink/60">{creator}</p>}
      <span aria-hidden className="relative mt-[8%] border-t border-ink/20 pt-1 text-[max(9px,6cqw)] font-medium tracking-wide text-ink/40">
        Re:wind
      </span>
    </div>
  );
}
