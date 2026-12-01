import { NOTE_COLORS, type NoteColor } from "@/lib/constants";

type Props = {
  color?: NoteColor;
  /** 가로 길이(px) */
  width?: number;
  /** 기울기(도) */
  rotate?: number;
  /** 위치를 잡기 위한 클래스 (예: "absolute -top-3 left-1/2 -translate-x-1/2") */
  className?: string;
  /** 테이프 위에 쓸 작은 글자 (예: "작성 중") */
  label?: string;
};

/** 반투명 마스킹 테이프. 양 끝이 살짝 찢어진 모양 */
export function MaskingTape({ color = "yellow", width = 72, rotate = -3, className = "", label }: Props) {
  return (
    <span
      aria-hidden={!label}
      className={`pointer-events-none inline-flex h-6 items-center justify-center text-[11px] font-medium tracking-tight text-ink/70 ${className}`}
      style={{
        width,
        rotate: `${rotate}deg`,
        backgroundColor: NOTE_COLORS[color],
        opacity: 0.85,
        clipPath:
          "polygon(0 8%, 4% 0, 8% 10%, 12% 0, 88% 0, 92% 10%, 96% 0, 100% 8%, 100% 92%, 96% 100%, 92% 90%, 88% 100%, 12% 100%, 8% 90%, 4% 100%, 0 92%, 3% 50%)",
        backgroundImage:
          "repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 2px, transparent 2px 6px)",
      }}
    >
      {label}
    </span>
  );
}
