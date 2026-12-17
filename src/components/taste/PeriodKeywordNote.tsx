"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { RefreshCw, Sparkles } from "lucide-react";
import { RecordCover } from "@/components/archive/RecordCover";
import { db } from "@/lib/db";
import { josa } from "@/lib/josa";
import { aiNeedText, fetchAiStatus } from "@/lib/interviewClient";
import { KEYWORD_MIN_RECORDS, drawKeyword, keywordId, recordsHash } from "@/lib/periodKeyword";
import type { RewindRecord } from "@/lib/types";

/** 취향 지도 "이 기간의 키워드" 쪽지 (3차 A) */
export function PeriodKeywordNote({ records, periodKey, contentType, label }: { records: RewindRecord[]; periodKey: string; contentType: string; label: string }) {
  const id = keywordId(periodKey, contentType);
  const saved = useLiveQuery(() => db.periodKeywords.get(id), [id], null);
  const [aiReady, setAiReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    fetchAiStatus().then(setAiReady);
  }, []);
  useEffect(() => setMsg(null), [id]);
  if (saved === null) return null;

  const enough = records.length >= KEYWORD_MIN_RECORDS;
  const stale = !!saved && saved.recordsHash !== recordsHash(records);
  const byId = new Map(records.map((r) => [r.id, r]));
  const evidence = (saved?.evidenceRecordIds ?? []).map((x) => byId.get(x)).filter(Boolean) as RewindRecord[];

  const run = async () => {
    setBusy(true);
    setMsg(null);
    const res = await drawKeyword({ periodKey, contentType, label, records });
    setBusy(false);
    if (!res.ok) setMsg(res.keyProblem ? "API 키가 올바르지 않아요. 키를 다시 확인해 주세요." : res.message === "AI 연결이 필요해요." ? aiNeedText() : res.message);
  };

  const button = (text: string) => (
    <button
      type="button"
      onClick={run}
      disabled={busy || !aiReady || !enough}
      title={!aiReady ? aiNeedText() : undefined}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-bold text-sheet disabled:cursor-not-allowed disabled:opacity-40"
    >
      {busy ? <RefreshCw size={14} className="animate-spin" aria-hidden /> : <Sparkles size={14} aria-hidden />}
      {busy ? "뽑는 중…" : text}
    </button>
  );

  return (
    <section className="rounded-[28px] bg-mustard/70 px-7 py-6" aria-label="이 기간의 키워드">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-extrabold tracking-tight">
          이 기간의 키워드 <span className="ml-1 text-sm font-semibold text-ink/60">{label}</span>
        </h2>
        {saved ? stale && button("다시 뽑기") : button("키워드 뽑기")}
      </div>

      {saved ? (
        <>
          {stale && <p className="mt-2 text-sm font-semibold">새 기록이 있어요. 다시 뽑으면 지금 기록으로 키워드를 찾아요.</p>}
          <p className="mt-4 text-[34px] font-black leading-none tracking-[-0.04em]">&lsquo;{saved.word}&rsquo;</p>
          <p className="mt-3 text-[15px] font-semibold leading-relaxed">
            이 기간의 키워드는 &lsquo;{saved.word}&rsquo;{josa(saved.word, "이에요", "예요").slice(saved.word.length)}. {saved.sentence}
          </p>
          {saved.subWords?.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {saved.subWords.map((w) => (
                <span key={w} className="inline-flex h-8 items-center rounded-full border-[1.5px] border-ink px-3 text-xs font-bold">{w}</span>
              ))}
            </div>
          ) : null}
          {evidence.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-bold text-ink/60">근거 기록</p>
              <ul className="flex flex-wrap gap-2">
                {evidence.map((r) => (
                  <li key={r.id}>
                    <Link href={`/record/${r.id}`} className="flex items-center gap-2 rounded-full bg-sheet/70 py-1 pl-1 pr-3 text-sm font-bold hover:bg-sheet">
                      <span className="w-7">
                        <RecordCover record={r} compact showDraft={false} />
                      </span>
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-[11px] font-semibold text-ink/60">AI 제안 · {new Date(saved.generatedAt).toLocaleDateString("ko-KR")}에 기록 {saved.recordCountAtGeneration}개로 뽑았어요</p>
        </>
      ) : (
        <p className="mt-2 text-sm font-medium text-ink/75">
          {enough
            ? "버튼을 누르면 이 기간 기록을 대표하는 키워드를 찾아 드려요. 이 기간 기록만 AI로 보내요."
            : `기록이 ${KEYWORD_MIN_RECORDS}개 이상이면 키워드를 뽑을 수 있어요. (지금 ${records.length}개)`}
        </p>
      )}
      {msg && <p className="mt-3 text-sm font-semibold text-terracotta">{msg}</p>}
    </section>
  );
}
