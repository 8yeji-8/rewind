"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";

/** IndexedDB에 저장된 이미지를 화면에 보여 줄 주소로 바꿉니다 */
export function useImageUrl(id?: string) {
  const image = useLiveQuery(() => (id ? db.images.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (!image) {
      setUrl(undefined);
      return;
    }
    const u = URL.createObjectURL(image.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [image]);

  return url;
}
