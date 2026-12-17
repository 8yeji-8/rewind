import { contentTheme } from "@/lib/constants";

type Props = {
  title: string;
  contentType?: string;
  /** 제작자 (있으면 아래에 작게) */
  creator?: string;
  className?: string;
};

/**
 * 이미지가 없을 때 쓰는 자동 생성 표지.
 * 콘텐츠 종류 색의 단색 면에 제목을 굵게 크게 놓습니다.
 * 크기는 감싸는 요소의 가로 길이를 따르고, 비율은 4:5입니다.
 */
export function AutoCover({ title, contentType = "기타", creator, className = "" }: Props) {
  const { bg, ink } = contentTheme(contentType);
  return (
    <div
      className={`relative flex aspect-[4/5] w-full flex-col overflow-hidden rounded-[15px] p-[10%] [container-type:inline-size] ${className}`}
      style={{ backgroundColor: bg, color: ink }}
    >
      {/* 큰 원 하나: 사진 자리의 그림 역할 */}
      <span aria-hidden className="pointer-events-none absolute -right-[18%] -top-[14%] aspect-square w-[78%] rounded-full opacity-25" style={{ backgroundColor: ink }} />
      <p className="relative mt-auto line-clamp-4 break-keep text-[max(14px,13cqw)] font-black leading-[1.05] tracking-[-0.04em]">
        {title || "제목 없음"}
      </p>
      {creator && <p className="relative mt-1.5 truncate text-[max(10px,7cqw)] font-bold opacity-80">{creator}</p>}
    </div>
  );
}
