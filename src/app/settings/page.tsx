"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, Download, KeyRound, Upload, XCircle } from "lucide-react";
import { Button, Card, Dialog, PageHeader } from "@/components/ui";
import { exportAll, importAll } from "@/lib/backup";
import { db } from "@/lib/db";
import { loadSamples, removeSamples } from "@/lib/sampleData";

type KeyStatus = { configured: boolean; model?: string; ok?: boolean; problem?: string };

function ApiKeyCard() {
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    fetch("/api/ai/status", { cache: "no-store" })
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ configured: false }));
  }, []);
  const check = async () => {
    setChecking(true);
    try {
      setStatus(await (await fetch("/api/ai/status?check=1", { cache: "no-store" })).json());
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card title="AI 연결 (API 키)">
      {!status ? (
        <p className="text-ink-soft">확인하는 중이에요…</p>
      ) : !status.configured ? (
        <div className="flex items-start gap-3">
          <KeyRound size={18} className="mt-0.5 text-ink-soft" aria-hidden />
          <div className="text-[15px]">
            <p className="font-semibold">API 키가 아직 설정되지 않았어요.</p>
            <p className="mt-1 text-ink-soft">
              키가 없어도 1분 기록, 자유 기록, 아카이브, 취향 지도는 모두 쓸 수 있어요. 인터뷰는 준비된 질문으로, 분석 카드는 내 답을 그대로 모은 카드로 만들어져요.
            </p>
            <p className="mt-2 text-ink-soft">
              설정 방법: rewind 폴더의 <code className="rounded bg-paper px-1">.env.local</code> 파일에{" "}
              <code className="rounded bg-paper px-1">ANTHROPIC_API_KEY=키</code> 를 적고 앱을 다시 켜 주세요. (README 3번)
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-[15px]">
          <div className="flex items-center gap-3">
            {status.ok === false ? (
              <XCircle size={18} className="text-terracotta" aria-hidden />
            ) : (
              <CheckCircle2 size={18} className="text-olive" aria-hidden />
            )}
            <p className="mr-auto">
              {status.ok === false ? status.problem : status.ok ? "AI에 잘 연결돼요." : "API 키가 설정되어 있어요."}
              <span className="ml-2 text-sm text-ink-soft">모델: {status.model}</span>
            </p>
            <Button variant="secondary" size="sm" onClick={check} disabled={checking}>
              {checking ? "확인하는 중…" : "연결 확인"}
            </Button>
          </div>
          <p className="text-sm text-ink-soft">키 값은 이 화면에 보여 주지 않아요. 키는 내 컴퓨터의 .env.local 파일에만 있어요.</p>
        </div>
      )}
    </Card>
  );
}

function BackupCard() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const count = useLiveQuery(() => db.records.count(), []);

  const doImport = async (replace: boolean) => {
    if (!pending) return;
    setBusy(true);
    try {
      const r = await importAll(pending, replace);
      setMsg({ text: `기록 ${r.records}개, 이미지 ${r.images}개를 가져왔어요.` });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "가져오지 못했어요.", error: true });
    } finally {
      setBusy(false);
      setPending(null);
    }
  };

  return (
    <Card title="내보내기 · 가져오기">
      <p className="mb-4 text-[15px] text-ink-soft">
        기록은 이 브라우저에만 저장돼요. 브라우저 데이터를 지우거나 다른 컴퓨터로 옮기기 전에 JSON 파일로 내보내 두세요. 사진도 함께 담겨요.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          icon={<Download size={16} aria-hidden />}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await exportAll();
              setMsg({ text: `기록 ${r.records}개, 이미지 ${r.images}개를 파일로 내보냈어요. 다운로드 폴더를 확인해 주세요.` });
            } catch {
              setMsg({ text: "내보내지 못했어요. 다시 시도해 주세요.", error: true });
            } finally {
              setBusy(false);
            }
          }}
        >
          내보내기
        </Button>
        <Button variant="secondary" icon={<Upload size={16} aria-hidden />} disabled={busy} onClick={() => fileRef.current?.click()}>
          가져오기
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="가져올 파일"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPending(f);
            e.target.value = "";
          }}
        />
        <span className={`ml-3 text-sm ${msg?.error ? "text-terracotta" : "text-ink-soft"}`}>{msg?.text ?? `지금 기록 ${count ?? 0}개`}</span>
      </div>

      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        title="기록을 가져올까요?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>취소</Button>
            <Button variant="secondary" disabled={busy} onClick={() => doImport(true)}>지우고 바꾸기</Button>
            <Button disabled={busy} onClick={() => doImport(false)}>합치기</Button>
          </>
        }
      >
        <p>&quot;{pending?.name}&quot; 파일을 가져와요.</p>
        <ul className="mt-3 list-disc pl-5 text-sm text-ink-soft">
          <li><b className="text-ink">합치기</b>: 지금 기록은 그대로 두고 파일의 기록을 더해요. 같은 기록이 있으면 파일 쪽으로 바뀌어요.</li>
          <li className="mt-1"><b className="text-ink">지우고 바꾸기</b>: 지금 기록을 모두 지우고 파일 내용으로 바꿔요. 되돌릴 수 없어요.</li>
        </ul>
      </Dialog>
    </Card>
  );
}

export default function SettingsPage() {
  const sampleCount = useLiveQuery(() => db.records.filter((r) => r.isSample === true).count(), []);
  const [msg, setMsg] = useState<string>();

  return (
    <>
      <PageHeader title="설정" description="AI 연결 상태, 데이터 내보내기와 가져오기, 샘플 기록을 관리해요." />
      <div className="flex flex-col gap-6">
        <ApiKeyCard />
        <BackupCard />
        <Card title="샘플 기록">
          <p className="mb-4 text-[15px] text-ink-soft">
            가상의 작품으로 만든 샘플 기록 10개를 불러와 아카이브와 취향 지도를 둘러볼 수 있어요. 내가 쓴 기록은 건드리지 않아요.
          </p>
          <div className="flex items-center gap-2">
            <Button
              onClick={async () => {
                const n = await loadSamples();
                setMsg(`샘플 기록 ${n}개를 불러왔어요.`);
              }}
            >
              샘플 기록 불러오기
            </Button>
            <Button
              variant="secondary"
              disabled={!sampleCount}
              onClick={async () => {
                const n = await removeSamples();
                setMsg(`샘플 기록 ${n}개를 지웠어요.`);
              }}
            >
              샘플 기록 지우기
            </Button>
            <span className="ml-3 text-sm text-ink-soft">{msg ?? (sampleCount ? `지금 샘플 기록 ${sampleCount}개가 있어요.` : "")}</span>
          </div>
        </Card>
        <p className="text-sm text-ink-soft">
          <Link href="/design" className="underline underline-offset-4 hover:text-ink">공통 디자인 요소 미리보기</Link>
        </p>
      </div>
    </>
  );
}
