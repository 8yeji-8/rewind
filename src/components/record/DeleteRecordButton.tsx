"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button, Dialog } from "@/components/ui";
import { deleteRecord } from "@/lib/db";

/** 쓰는 화면에서 기록 지우기 (작성 중인 기록도). 확인 창 후 지우고 아카이브로 */
export function DeleteRecordButton({ recordId, title, beforeDelete }: { recordId: string; title: string; beforeDelete?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} icon={<Trash2 size={15} aria-hidden />}>
        삭제
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="기록을 지울까요?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button
              className="!border-terracotta !bg-terracotta"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                beforeDelete?.();
                await deleteRecord(recordId);
                router.push("/archive");
              }}
            >
              지우기
            </Button>
          </>
        }
      >
        &quot;{title.trim() || "제목 없음"}&quot; 기록과 사진, 인터뷰 답이 모두 지워지고, 폴더와 취향 지도에서도 빠져요. 지운 기록은 되돌릴 수 없어요.
      </Dialog>
    </>
  );
}
