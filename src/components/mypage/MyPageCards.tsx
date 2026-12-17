"use client";

import { useState } from "react";
import { Copy, Download, ExternalLink, Link2, Trash2 } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, Dialog, DirectionSelector } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { exportAll } from "@/lib/backup";
import { ensureChips } from "@/lib/chips";
import { db, wipeAll } from "@/lib/db";
import { resetSettings, updateSettings, useSettings } from "@/lib/prefs";
import type { PointDirection } from "@/lib/constants";

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-ink" : "bg-ink/20"}`}
    >
      <span className={`absolute top-1 size-5 rounded-full bg-sheet transition-all ${checked ? "left-6" : "left-1"}`} />
    </button>
  );
}

function Row({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-[18px] bg-paper px-4 py-3">
      <div className="mr-auto min-w-0">
        <p className="text-[15px] font-bold">{title}</p>
        {desc && <p className="mt-0.5 text-sm text-ink-soft">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

/** M2: 새 기록의 기본값 */
export function DefaultsCard() {
  const s = useSettings();
  return (
    <Card title="기본값 설정">
      <div className="flex flex-col gap-2">
        <Row title="처음 고를 포인트 기록 방향" desc="1분 기록과 심층 기록을 새로 시작할 때 먼저 골라 둘 방향이에요.">
          <DirectionSelector value={s.defaultPointDirection} onChange={(d: PointDirection) => updateSettings({ defaultPointDirection: d })} />
        </Row>
        <Row title="자유 기록 '분석하지 않기' 기본으로 켜기" desc="켜 두면 새 자유 기록은 AI 분석 없이 저장돼요. 기록마다 다시 바꿀 수 있어요.">
          <Toggle label="자유 기록 분석하지 않기 기본값" checked={s.defaultNoAnalysisForFree} onChange={(v) => updateSettings({ defaultNoAnalysisForFree: v })} />
        </Row>
      </div>
    </Card>
  );
}

/** M3: 개인정보 안내 */
export function PrivacyCard() {
  const items = [
    "기록은 이 브라우저에만 저장돼요. 다른 기기나 브라우저에서는 보이지 않아요. 옮기려면 내보내기·가져오기를 써 주세요.",
    "AI 기능을 쓸 때만 그 기록의 내용이 AI(Claude)로 전송돼요. '분석하지 않기'를 켠 기록은 보내지 않아요.",
    "세상의 평가와 추천은 웹 검색을 써요.",
    "공유 링크에는 고른 내용이 링크 주소 안에 담겨요. 한 번 보낸 링크는 되돌릴 수 없어요.",
    "브라우저 데이터를 지우면 기록도 사라지니, 가끔 내보내기로 백업해 주세요.",
  ];
  return (
    <Card title="개인정보 안내" className="!bg-mint/70">
      <ul className="flex flex-col gap-2 text-[15px] leading-relaxed">
        {items.map((t) => (
          <li key={t} className="flex gap-2">
            <span aria-hidden>·</span>
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** 공유 링크 목록 (3차 C에서 만든 링크) */
function SharedLinkList() {
  const links = useLiveQuery(() => db.sharedLinks.orderBy("createdAt").reverse().toArray(), []);
  const [copied, setCopied] = useState<string | null>(null);
  if (!links) return null;
  if (!links.length) return <p className="mt-2 text-sm font-semibold text-ink-soft">아직 만든 공유 링크가 없어요. 취향 지도나 분석 카드에서 공유할 수 있어요.</p>;
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {links.map((l) => (
        <li key={l.id} className="flex items-center gap-3 rounded-[14px] bg-sheet px-3.5 py-2.5">
          <div className="mr-auto min-w-0">
            <p className="truncate text-sm font-bold">{l.title}</p>
            <p className="truncate text-xs text-ink-soft">
              {new Date(l.createdAt).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })} · {l.includedItems.join(", ") || "기본 정보만"}
            </p>
          </div>
          <a href={l.url} target="_blank" rel="noreferrer" aria-label="링크 열어 보기" title="열어 보기" className="rounded-full p-1.5 text-ink-soft hover:bg-ink/5 hover:text-ink">
            <ExternalLink size={15} aria-hidden />
          </a>
          <button
            type="button"
            aria-label="링크 복사"
            title={copied === l.id ? "복사했어요" : "복사"}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(l.url);
                setCopied(l.id);
              } catch {
                /* 열어 보기로 주소를 확인할 수 있어요 */
              }
            }}
            className="rounded-full p-1.5 text-ink-soft hover:bg-ink/5 hover:text-ink"
          >
            <Copy size={15} aria-hidden />
          </button>
          <button type="button" aria-label="목록에서 지우기" title="목록에서 지우기" onClick={() => db.sharedLinks.delete(l.id)} className="rounded-full p-1.5 text-ink-soft hover:bg-ink/5 hover:text-terracotta">
            <Trash2 size={15} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** M4: 다시 묻기, 공유 링크 목록, 모든 기록 지우기 */
export function OtherCard() {
  const s = useSettings();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [withChips, setWithChips] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const close = () => {
    setOpen(false);
    setTyped("");
    setWithChips(false);
  };
  return (
    <Card title="기타">
      <div className="flex flex-col gap-2">
        <Row title="1분 기록 다시 묻기" desc="저장한 지 3일 지난 1분 기록을 홈의 '더 이야기해 볼까요?'에 보여 줘요.">
          <Toggle label="1분 기록 다시 묻기" checked={s.followUpPromptEnabled} onChange={(v) => updateSettings({ followUpPromptEnabled: v })} />
        </Row>
        <div className="rounded-[18px] bg-paper px-4 py-3">
          <p className="flex items-center gap-1.5 text-[15px] font-bold">
            <Link2 size={15} aria-hidden /> 공유 링크 목록
          </p>
          <p className="mt-0.5 text-sm text-ink-soft">내가 만든 공유 링크예요. 링크 안에 내용이 담겨 있어서, 목록에서 지워도 이미 보낸 링크는 계속 열려요.</p>
          <SharedLinkList />
        </div>
        <Row title="모든 기록 지우기" desc="기록, 폴더, 분석 카드, 아이디어 서랍까지 이 브라우저의 Re:wind 데이터를 모두 지워요. 되돌릴 수 없어요.">
          <Button variant="secondary" size="sm" className="!border-terracotta !text-terracotta" onClick={() => setOpen(true)}>
            모두 지우기
          </Button>
        </Row>
        {msg && <p className="text-sm font-semibold" role="status">{msg}</p>}
      </div>

      <Dialog
        open={open}
        onClose={close}
        title="모든 기록을 지울까요?"
        footer={
          <>
            <Button variant="ghost" onClick={close}>취소</Button>
            <Button
              disabled={typed.trim() !== "지우기" || busy}
              className="!border-terracotta !bg-terracotta"
              onClick={async () => {
                setBusy(true);
                await wipeAll(withChips);
                if (withChips) {
                  resetSettings();
                  await ensureChips();
                }
                setBusy(false);
                close();
                setMsg(withChips ? "모든 기록과 칩·설정을 지웠어요." : "모든 기록을 지웠어요. 칩과 설정은 그대로예요.");
              }}
            >
              모두 지우기
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 text-[15px]">
          <div className="rounded-[18px] bg-note-yellow/60 px-4 py-3">
            <p className="font-bold">먼저 내보내기로 백업하시겠어요?</p>
            <p className="mt-0.5 text-sm text-ink-soft">백업 파일이 있으면 나중에 가져오기로 되살릴 수 있어요.</p>
            <Button variant="secondary" size="sm" className="mt-2" icon={<Download size={14} aria-hidden />} onClick={() => exportAll()}>
              백업 파일 받기
            </Button>
          </div>
          <label className="flex cursor-pointer items-start gap-2">
            <input type="checkbox" checked={withChips} onChange={(e) => setWithChips(e.target.checked)} className="mt-1" />
            <span>
              칩과 설정도 처음 상태로 되돌리기
              <span className="block text-sm text-ink-soft">끄면 칩 관리와 기본값 설정은 그대로 남아요. AI 비밀번호는 어느 쪽이든 남아요.</span>
            </span>
          </label>
          <div>
            <p className="mb-1.5 text-sm font-semibold">확인을 위해 <b>지우기</b>라고 입력해 주세요.</p>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="지우기" className={`${inputClass} h-10`} aria-label="확인 문구" autoComplete="off" />
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
