"use client";

import { Save } from "lucide-react";
import { Button } from "@/components/ui";

/** 화면 아래 고정 저장 막대: 자동 저장 상태 + 저장하기 */
export function SaveBar({
  status,
  savedAt,
  error,
  disabled,
  onSave,
  hint,
  extra,
}: {
  status: "draft" | "done";
  savedAt: Date | null;
  error: string | null;
  disabled: boolean;
  onSave: () => void;
  hint?: string;
  /** 저장하기 왼쪽에 둘 버튼 (예: 삭제) */
  extra?: React.ReactNode;
}) {
  return (
    <div className="fixed bottom-0 left-60 right-0 z-20 border-t border-line bg-sheet/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-10 py-3">
        <p className={`mr-auto text-sm ${error ? "text-terracotta" : "text-ink-soft"}`}>
          {error ??
            (savedAt
              ? `${status === "done" ? "자동 저장했어요" : "작성 중으로 자동 저장했어요"} · ${savedAt.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`
              : hint ?? "입력하면 자동으로 저장돼요")}
        </p>
        {extra}
        <Button size="lg" onClick={onSave} disabled={disabled} icon={<Save size={17} aria-hidden />}>
          저장하기
        </Button>
      </div>
    </div>
  );
}
