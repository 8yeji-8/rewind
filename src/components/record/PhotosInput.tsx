"use client";

import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { deleteImage, saveImage } from "@/lib/db";
import { resizeImage } from "@/lib/image";
import { useImageUrl } from "@/lib/useImageUrl";

function Thumb({ id, onRemove }: { id: string; onRemove: () => void }) {
  const url = useImageUrl(id);
  return (
    <div className="relative h-24 w-24 overflow-hidden rounded-[4px] border border-line bg-paper">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="첨부 사진" className="h-full w-full object-cover" />}
      <button type="button" onClick={onRemove} aria-label="사진 지우기" className="absolute right-1 top-1 rounded-full bg-sheet/90 p-0.5 text-ink-soft hover:text-ink">
        <X size={13} />
      </button>
    </div>
  );
}

/** 첨부 사진 여러 장 (책 문장, 전시 사진, 티켓 등) */
export function PhotosInput({ ids, onChange, onError }: { ids: string[]; onChange: (ids: string[]) => void; onError: (m: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | null) => {
    if (!files) return;
    const added: string[] = [];
    try {
      for (const f of Array.from(files)) {
        if (!f.type.startsWith("image/")) continue;
        added.push(await saveImage(await resizeImage(f)));
      }
    } catch (e) {
      onError(e instanceof DOMException && e.name === "QuotaExceededError" ? "quota" : "사진 일부를 저장하지 못했어요.");
    }
    if (added.length) onChange([...ids, ...added]);
  };

  return (
    <div
      className="flex flex-wrap gap-3"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(e.dataTransfer.files);
      }}
    >
      {ids.map((id) => (
        <Thumb
          key={id}
          id={id}
          onRemove={() => {
            onChange(ids.filter((x) => x !== id));
            deleteImage(id);
          }}
        />
      ))}
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-[4px] border border-dashed border-line text-xs text-ink-soft hover:border-ink-soft hover:text-ink"
      >
        <ImagePlus size={18} aria-hidden />
        사진 추가
      </button>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
