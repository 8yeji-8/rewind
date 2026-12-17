"use client";

import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, Download, KeyRound, Lock, Upload, XCircle } from "lucide-react";
import { Button, Card, Dialog, PageHeader } from "@/components/ui";
import { exportAll, importAll, readBackup, type Backup, type ImportMode } from "@/lib/backup";
import { getPasscode, setPasscode } from "@/lib/passcode";
import { inputClass } from "@/components/record/Field";
import { db } from "@/lib/db";
import { loadSamples, removeSamples } from "@/lib/sampleData";
import { ChipManager } from "@/components/mypage/ChipManager";
import { DefaultsCard, OtherCard, PrivacyCard } from "@/components/mypage/MyPageCards";

type KeyStatus = { configured: boolean; keySet?: boolean; passcodeRequired?: boolean; passcodeOk?: boolean; model?: string; ok?: boolean; problem?: string };

/** 배포한 주소에서 AI 기능을 쓰기 위한 비밀번호 (Vercel 의 APP_PASSCODE 와 같아야 해요) */
function PasscodeRow({ status, onSaved }: { status: KeyStatus; onSaved: () => void }) {
  const [value, setValue] = useState("");
  const [tried, setTried] = useState(false);
  const saved = Boolean(getPasscode());
  if (!status.passcodeRequired) return null;
  if (status.passcodeOk) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-paper px-4 py-3 text-[15px]">
        <Lock size={16} aria-hidden />
        <p className="mr-auto font-semibold">AI 기능 비밀번호가 확인됐어요.</p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setPasscode("");
            onSaved();
          }}
        >
          이 브라우저에서 지우기
        </Button>
      </div>
    );
  }
  return (
    <div className="rounded-[18px] bg-note-yellow/60 px-4 py-4 text-[15px]">
      <p className="flex items-center gap-2 font-bold">
        <Lock size={16} aria-hidden /> AI 기능 비밀번호를 입력해 주세요.
      </p>
      <p className="mt-1 text-sm text-ink-soft">한 번 입력하면 이 브라우저에 저장돼요. 비밀번호가 없어도 기록, 아카이브, 취향 지도, 아이디어 서랍은 그대로 쓸 수 있어요.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPasscode(value);
          setTried(true);
          setValue("");
          onSaved();
        }}
      >
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} placeholder="AI 기능 비밀번호" className={`${inputClass} h-10 max-w-xs`} aria-label="AI 기능 비밀번호" autoComplete="off" />
        <Button type="submit" size="sm" className="h-10" disabled={!value.trim()}>
          저장
        </Button>
      </form>
      {tried && saved && <p className="mt-2 text-sm font-semibold text-terracotta">비밀번호가 맞지 않아요. 다시 확인해 주세요.</p>}
    </div>
  );
}

function ApiKeyCard() {
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const load = () =>
    fetch("/api/ai/status", { cache: "no-store" })
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ configured: false }));
  useEffect(() => {
    load();
  }, []);
  const check = async () => {
    setChecking(true);
    try {
      setStatus(await (await fetch("/api/ai/status?check=1", { cache: "no-store" })).json());
    } finally {
      setChecking(false);
    }
  };
  const keySet = status?.keySet ?? status?.configured;

  return (
    <Card title="AI 연결">
      {!status ? (
        <p className="text-ink-soft">확인하는 중이에요…</p>
      ) : !keySet ? (
        <div className="flex items-start gap-3">
          <KeyRound size={18} className="mt-0.5 text-ink-soft" aria-hidden />
          <div className="text-[15px]">
            <p className="font-semibold">API 키가 아직 설정되지 않았어요.</p>
            <p className="mt-1 text-ink-soft">
              키가 없어도 1분 기록, 자유 기록, 아카이브, 취향 지도는 모두 쓸 수 있어요. 인터뷰는 준비된 질문으로, 분석 카드는 내 답을 그대로 모은 카드로 만들어져요.
            </p>
            <p className="mt-2 text-ink-soft">
              설정 방법: 내 컴퓨터에서는 rewind 폴더의 <code className="rounded bg-paper px-1">.env.local</code> 파일에{" "}
              <code className="rounded bg-paper px-1">ANTHROPIC_API_KEY=키</code> 를 적고 앱을 다시 켜 주세요. 배포한 주소에서는 Vercel 환경 변수에 넣어요. (README 3번, 14번)
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-[15px]">
          <PasscodeRow status={status} onSaved={load} />
          {status.configured && (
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
          )}
          <p className="text-sm text-ink-soft">키 값은 이 화면에 보여 주지 않아요. 키는 서버(내 컴퓨터의 .env.local 또는 Vercel 환경 변수)에만 있어요.</p>
        </div>
      )}
    </Card>
  );
}

function BackupCard() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; data: Backup; overlap: number } | null>(null);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const count = useLiveQuery(() => db.records.count(), []);

  const doImport = async (mode: ImportMode) => {
    if (!pending) return;
    setBusy(true);
    try {
      const r = await importAll(pending.data, mode);
      setMsg({ text: `기록 ${r.records}개, 이미지 ${r.images}개를 가져왔어요.${r.skipped ? ` 이미 있던 기록 ${r.skipped}개는 건너뛰었어요.` : ""}` });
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
      <p className="mb-4 rounded-[18px] bg-paper px-4 py-3 text-sm text-ink-soft">
        브라우저 저장은 <b className="text-ink">주소마다 따로</b>예요. 내 컴퓨터(localhost)에서 쓴 기록은 배포한 주소에서 자동으로 보이지 않아요. localhost에서 <b className="text-ink">내보내기</b> → 배포한
        주소의 마이페이지에서 <b className="text-ink">가져오기</b>로 옮겨 주세요.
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
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const { data, overlap } = await readBackup(f);
              setPending({ name: f.name, data, overlap });
            } catch (err) {
              setMsg({ text: err instanceof Error ? err.message : "파일을 읽지 못했어요.", error: true });
            }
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
            <Button variant="secondary" disabled={busy} onClick={() => doImport("replace")}>지우고 바꾸기</Button>
            {pending?.overlap ? (
              <>
                <Button variant="secondary" disabled={busy} onClick={() => doImport("skip")}>겹치면 건너뛰기</Button>
                <Button disabled={busy} onClick={() => doImport("overwrite")}>겹치면 덮어쓰기</Button>
              </>
            ) : (
              <Button disabled={busy} onClick={() => doImport("overwrite")}>합치기</Button>
            )}
          </>
        }
      >
        <p>
          &quot;{pending?.name}&quot; 파일에서 기록 {pending?.data.records.length ?? 0}개를 가져와요.
        </p>
        {pending?.overlap ? (
          <p className="mt-2 rounded-[14px] bg-note-yellow/60 px-3 py-2 text-sm font-semibold">이미 있는 기록과 같은 기록이 {pending.overlap}개 있어요. 어떻게 할지 골라 주세요.</p>
        ) : null}
        <ul className="mt-3 list-disc pl-5 text-sm text-ink-soft">
          {pending?.overlap ? (
            <>
              <li><b className="text-ink">겹치면 덮어쓰기</b>: 같은 기록은 파일 쪽 내용으로 바꾸고, 나머지는 더해요.</li>
              <li className="mt-1"><b className="text-ink">겹치면 건너뛰기</b>: 같은 기록은 지금 것을 그대로 두고, 새 기록만 더해요.</li>
            </>
          ) : (
            <li><b className="text-ink">합치기</b>: 지금 기록은 그대로 두고 파일의 기록을 더해요.</li>
          )}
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
      <PageHeader title="마이페이지" description="칩과 기본값을 내 방식대로 바꾸고, AI 연결 상태와 데이터를 관리해요." />
      <div className="flex flex-col gap-6">
        <ChipManager />
        <DefaultsCard />
        <ApiKeyCard />
        <BackupCard />
        <Card title="샘플 기록">
          <p className="mb-4 text-[15px] text-ink-soft">
            개발자가 직접 남긴 실제 기록 18개를 샘플로 불러와 아카이브, 취향 지도, 아이디어 서랍을 둘러볼 수 있어요. 내가 쓴 기록은 건드리지 않아요.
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
        <PrivacyCard />
        <OtherCard />
      </div>
    </>
  );
}
