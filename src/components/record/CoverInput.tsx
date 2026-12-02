"use client";

import { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, X } from "lucide-react";
import { AutoCover, Button } from "@/components/ui";
import { deleteImage, saveImage } from "@/lib/db";
import { guessContentType } from "@/lib/constants";
import { resizeImage } from "@/lib/image";
import { useImageUrl } from "@/lib/useImageUrl";
import type { RewindRecord } from "@/lib/types";
import { inputClass } from "./Field";

type Props = {
  record: RewindRecord;
  patch: (p: Partial<RewindRecord>) => void;
  onError: (message: string) => void;
  linkInputId?: string;
};

/** 표지 이미지: 업로드, 끌어다 놓기, 링크 붙여넣기. 없으면 자동 생성 표지 */
export function CoverInput({ record, patch, onError, linkInputId }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const url = useImageUrl(record.coverImageId);
  const [dragging, setDragging] = useState(false);
  const [link, setLink] = useState(record.sourceUrl ?? "");
  const [loading, setLoading] = useState(false);
  const [linkMsg, setLinkMsg] = useState<string>();

  const setCoverBlob = async (blob: Blob) => {
    try {
      const resized = await resizeImage(blob);
      const id = await saveImage(resized);
      const old = record.coverImageId;
      patch({ coverImageId: id });
      await deleteImage(old);
    } catch (e) {
      onError(e instanceof DOMException && e.name === "QuotaExceededError" ? "quota" : "이미지를 저장하지 못했어요. 다른 파일로 시도해 주세요.");
    }
  };

  const onFiles = (files: FileList | null) => {
    const f = files?.[0];
    if (f && f.type.startsWith("image/")) setCoverBlob(f);
  };

  const loadLink = async () => {
    const value = link.trim();
    if (!value) return;
    setLoading(true);
    setLinkMsg(undefined);
    const guessed = guessContentType(value);
    try {
      const res = await fetch(`/api/link-preview?url=${encodeURIComponent(value)}`);
      if (!res.ok) throw new Error();
      const data: { title?: string; image?: string | null } = await res.json();
      const next: Partial<RewindRecord> = { sourceUrl: value };
      if (data.title && !record.title.trim()) next.title = data.title;
      if (guessed && !record.contentType) next.contentType = guessed;
      patch(next);
      if (data.image) {
        const img = await fetch(`/api/fetch-image?url=${encodeURIComponent(data.image)}`);
        if (img.ok) await setCoverBlob(await img.blob());
      }
      setLinkMsg(data.title ? `"${data.title}" 정보를 가져왔어요. 필요하면 고쳐 주세요.` : "표지를 가져왔어요.");
    } catch {
      patch({ sourceUrl: value, ...(guessed && !record.contentType ? { contentType: guessed } : {}) });
      setLinkMsg("미리보기를 가져오지 못했어요. 직접 입력해 주세요");
    } finally {
      setLoading(false);
    }
  };

  const removeCover = async () => {
    const old = record.coverImageId;
    patch({ coverImageId: undefined });
    await deleteImage(old);
  };

  return (
    <div className="flex gap-6">
      <div
        className={`relative w-40 shrink-0 rounded-[5px] transition-shadow ${dragging ? "ring-2 ring-navy ring-offset-4 ring-offset-sheet" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFiles(e.dataTransfer.files);
        }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="표지" className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover" />
        ) : (
          <AutoCover title={record.title} contentType={record.contentType} creator={record.creator} />
        )}
        {url && (
          <button
            type="button"
            onClick={removeCover}
            aria-label="표지 지우기"
            className="absolute right-1.5 top-1.5 rounded-full bg-sheet/90 p-1 text-ink-soft hover:text-ink"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-sm text-ink-soft">
          이미지를 왼쪽 표지 칸에 끌어다 놓거나 파일을 골라 주세요. 이미지가 없으면 자동으로 표지를 만들어 드려요.
        </p>
        <div>
          <Button variant="secondary" size="sm" icon={<ImagePlus size={15} aria-hidden />} onClick={() => fileRef.current?.click()}>
            이미지 파일 고르기
          </Button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
            <input
              id={linkInputId}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && loadLink()}
              placeholder="링크 붙여넣기 (유튜브, 인스타그램, 기사 등)"
              className={`${inputClass} pl-9`}
            />
          </div>
          <Button variant="secondary" onClick={loadLink} disabled={loading || !link.trim()}>
            {loading ? <Loader2 size={15} className="animate-spin" aria-hidden /> : null}
            불러오기
          </Button>
        </div>
        {linkMsg && <p className="text-sm text-ink-soft">{linkMsg}</p>}
      </div>
    </div>
  );
}
