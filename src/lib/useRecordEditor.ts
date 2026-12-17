"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { db, emptyRecord, saveRecord } from "./db";
import type { RewindRecord } from "./types";

const DEBOUNCE_MS = 1000;

/**
 * 기록 편집 상태 + 자동 저장(입력 후 1초).
 * 새 기록은 처음 무언가 입력했을 때 "작성 중"으로 저장되고, 그때 onCreated가 불립니다.
 */
export function useRecordEditor(mode: RewindRecord["mode"], id: string | null, onCreated?: (id: string) => void) {
  const [record, setRecord] = useState<RewindRecord | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const latest = useRef<RewindRecord | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persisted = useRef(false);
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;

  // 불러오기
  useEffect(() => {
    let alive = true;
    (async () => {
      if (id) {
        const found = await db.records.get(id);
        if (!alive) return;
        if (!found) {
          setNotFound(true);
          return;
        }
        persisted.current = true;
        latest.current = found;
        setRecord(found);
        setSavedAt(new Date(found.updatedAt));
      } else if (!latest.current) {
        const fresh = emptyRecord(mode);
        latest.current = fresh;
        setRecord(fresh);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, mode]);

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const r = latest.current;
    if (!r) return null;
    try {
      const saved = await saveRecord(r);
      latest.current = { ...latest.current!, updatedAt: saved.updatedAt };
      setSavedAt(new Date());
      setSaveError(null);
      if (!persisted.current) {
        persisted.current = true;
        onCreatedRef.current?.(r.id);
      }
      return saved;
    } catch (e) {
      setSaveError(
        e instanceof DOMException && e.name === "QuotaExceededError"
          ? "브라우저 저장 공간이 부족해요. 사진을 줄이거나, 마이페이지에서 데이터를 내보낸 뒤 정리해 주세요."
          : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
      return null;
    }
  }, []);

  const patch = useCallback(
    (p: Partial<RewindRecord>) => {
      if (!latest.current) return;
      latest.current = { ...latest.current, ...p };
      setRecord(latest.current);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, DEBOUNCE_MS);
    },
    [flush],
  );

  // 화면을 떠날 때 남은 입력 저장
  useEffect(() => {
    const onHide = () => {
      if (timer.current) flush();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      onHide();
    };
  }, [flush]);

  /** 지우기 전에: 남은 자동 저장을 취소해서 지운 기록이 다시 저장되지 않게 */
  const discard = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    latest.current = null;
  }, []);

  /** 저장 버튼: 작성 완료로 바꾸고 바로 저장 */
  const complete = useCallback(async () => {
    if (!latest.current) return null;
    latest.current = { ...latest.current, status: "done", contentType: latest.current.contentType || "기타" };
    setRecord(latest.current);
    return flush();
  }, [flush]);

  return { record, notFound, patch, complete, flush, discard, savedAt, saveError, setSaveError };
}
