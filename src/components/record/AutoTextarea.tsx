"use client";

import { forwardRef, useCallback, useEffect, useRef, type TextareaHTMLAttributes } from "react";
import { textareaClass } from "./Field";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  /** 한 줄 평처럼 줄바꿈 없이 쓰는 칸: Enter로 줄을 나누지 않고, 길어지면 칸만 늘어나요 */
  singleLine?: boolean;
};

/** 글이 길어지면 칸이 아래로 늘어나며 줄을 바꿔 보여 주는 입력 칸 */
export const AutoTextarea = forwardRef<HTMLTextAreaElement, Props>(function AutoTextarea({ value, onChange, singleLine, className = "", onKeyDown, ...rest }, outer) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const setRef = useCallback(
    (el: HTMLTextAreaElement | null) => {
      inner.current = el;
      if (typeof outer === "function") outer(el);
      else if (outer) outer.current = el;
    },
    [outer],
  );
  // 내용에 맞춰 높이 조절
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 3}px`;
  }, [value]);

  return (
    <textarea
      ref={setRef}
      rows={1}
      value={value}
      onChange={(e) => onChange(singleLine ? e.target.value.replace(/\r?\n/g, " ") : e.target.value)}
      onKeyDown={(e) => {
        if (singleLine && e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
        onKeyDown?.(e);
      }}
      className={`${textareaClass} resize-none overflow-hidden ${className}`}
      {...rest}
    />
  );
});
