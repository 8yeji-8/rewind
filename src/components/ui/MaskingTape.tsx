type Props = {
  /** 예전 장식용 속성 (새 디자인에서는 쓰지 않아요) */
  color?: string;
  width?: number;
  rotate?: number;
  className?: string;
  /** 붙일 글자 (예: "작성 중"). 글자가 있을 때만 알약 표시로 보여요 */
  label?: string;
};

/**
 * 예전 마스킹 테이프 자리. 2026-12 디자인 개편으로 장식은 없앴고,
 * 글자(label)가 있을 때만 작은 검정 알약으로 보여 줍니다.
 */
export function MaskingTape({ className = "", label }: Props) {
  if (!label) return null;
  return (
    <span className={`pointer-events-none inline-flex h-6 items-center rounded-full bg-ink px-2.5 text-[11px] font-bold text-sheet ${className}`}>
      {label}
    </span>
  );
}
