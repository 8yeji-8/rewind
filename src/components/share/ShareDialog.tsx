"use client";
// 3차 C: 공유 전 미리보기. 담길 내용을 그대로 보여 주고, 항목마다 켜고 끌 수 있어요.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Link2 } from "lucide-react";
import { Button, Dialog } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { updateSettings, useSettings } from "@/lib/prefs";
import { POSTER_SIZES, savePoster, type PosterSize } from "@/lib/saveImage";
import {
  CARD_ITEM_LABELS, LINK_MAX_LENGTH, LINK_WARN_LENGTH, TASTE_ITEM_LABELS, buildCardPayload, buildTastePayload, cardValues, clipQuote,
  encodePayload, includedItems, logSharedLink, shareUrl,
  type CardToggles, type SharePayload, type TasteSource, type TasteToggles,
} from "@/lib/share";
import type { AnalysisCard, RewindRecord } from "@/lib/types";
import { CardPoster, TastePoster } from "./SharePosters";

type Target = { kind: "taste"; source: TasteSource } | { kind: "card"; record: RewindRecord; card: AnalysisCard };

function Check2({ label, checked, onChange, disabled, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <label className={`flex items-start gap-2.5 rounded-[14px] px-3 py-2 ${disabled ? "opacity-40" : "cursor-pointer hover:bg-paper"}`}>
      <input type="checkbox" className="mt-1 size-4 accent-black" checked={checked && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">
        <span className="block text-[15px] font-bold">{label}</span>
        {hint && <span className="block text-xs font-medium text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

export function ShareDialog({ open, onClose, target }: { open: boolean; onClose: () => void; target: Target }) {
  const settings = useSettings();
  const [size, setSize] = useState<PosterSize>("4:5");
  const [taste, setTaste] = useState<Omit<TasteToggles, "nickname">>({ liked: true, disliked: true, emotions: true, sentences: true, keyword: true, works: 4, spoiler: true });
  const [card, setCard] = useState<Omit<CardToggles, "nickname">>({ oneLiner: true, liked: true, disliked: true, keyElements: true, interpretation: true, quoteId: "", spoiler: true });
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<"link" | "image" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [overflow, setOverflow] = useState(false);
  const sizeTouched = useRef(false);
  const posterRef = useRef<HTMLDivElement>(null);
  const nickname = settings.nickname ?? "";

  const payload: SharePayload = useMemo(
    () => (target.kind === "taste" ? buildTastePayload(target.source, { ...taste, nickname }) : buildCardPayload(target.record, target.card, { ...card, nickname })),
    [target, taste, card, nickname],
  );

  // 고른 항목이 바뀌면 이전 링크는 지워요 (새로 만들어야 해요)
  useEffect(() => {
    setLink(null);
    setCopied(false);
    setMsg(null);
  }, [payload]);

  // 카드 밖으로 넘치는지 확인
  useEffect(() => {
    const el = posterRef.current;
    if (!el) return;
    const t = setTimeout(() => {
      const over = el.scrollHeight > el.clientHeight + 2;
      // 처음 열었을 때 다 들어가지 않으면 세로로 긴 크기로 바꿔 둬요 (직접 고른 뒤에는 그대로)
      if (over && size === "4:5" && !sizeTouched.current) {
        sizeTouched.current = true;
        setSize("9:16");
        return;
      }
      setOverflow(over);
    }, 50);
    return () => clearTimeout(t);
  }, [payload, size, open]);

  const makeLink = async () => {
    setBusy("link");
    setMsg(null);
    try {
      const url = shareUrl(await encodePayload(payload));
      if (url.length > LINK_MAX_LENGTH) {
        setMsg("담을 내용이 너무 많아요. 항목을 몇 개 꺼 주세요.");
        return;
      }
      setLink(url);
      await logSharedLink({
        kind: target.kind === "taste" ? "taste_page" : "card",
        title: target.kind === "taste" ? `취향 페이지 · ${target.source.periodLabel}` : `분석 카드 · ${target.record.title || "제목 없음"}`,
        url,
        includedItems: includedItems(payload),
      });
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      } catch {
        /* 복사가 막힌 브라우저: 아래 칸에서 직접 복사 */
      }
      if (url.length > LINK_WARN_LENGTH) setMsg("링크가 길어서 일부 메신저에서는 잘릴 수 있어요. 잘리면 항목을 줄여 다시 만들어 주세요.");
    } finally {
      setBusy(null);
    }
  };

  const saveImage = async () => {
    if (!posterRef.current) return;
    setBusy("image");
    setMsg(null);
    try {
      const name = target.kind === "taste" ? `rewind-취향-${payload.at}` : `rewind-카드-${target.record.title}`;
      await savePoster(posterRef.current, size, name);
    } catch {
      setMsg("이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  };

  const src = target.kind === "taste" ? target.source : null;
  const cv = target.kind === "card" ? cardValues(target.record, target.card) : null;
  const quotes = target.kind === "card" ? target.record.quotes.filter((q) => q.text.trim()) : [];

  return (
    <Dialog open={open} onClose={onClose} size="wide" title={target.kind === "taste" ? "취향 페이지 공유" : "분석 카드 공유"}>
      <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-8">
        <div className="flex flex-col gap-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">닉네임 (선택)</span>
            <input
              value={nickname}
              maxLength={20}
              onChange={(e) => updateSettings({ nickname: e.target.value })}
              placeholder="비워 두면 이름 없이 보여요"
              className={inputClass}
              aria-label="닉네임"
            />
          </label>

          <div>
            <p className="mb-1 text-sm font-bold">담을 항목</p>
            <div className="flex flex-col">
              {src ? (
                <>
                  <Check2 label={TASTE_ITEM_LABELS.liked} checked={taste.liked} disabled={!src.liked.length} onChange={(v) => setTaste({ ...taste, liked: v })} />
                  <Check2 label={TASTE_ITEM_LABELS.disliked} checked={taste.disliked} disabled={!src.disliked} hint="가장 자주 아쉬웠던 포인트 하나" onChange={(v) => setTaste({ ...taste, disliked: v })} />
                  <Check2 label={TASTE_ITEM_LABELS.emotions} checked={taste.emotions} disabled={!src.emotions.length} onChange={(v) => setTaste({ ...taste, emotions: v })} />
                  <Check2 label={TASTE_ITEM_LABELS.sentences} checked={taste.sentences} disabled={!src.sentences.length} hint={src.sentences.length ? "취향 지도의 경향 문장 1~2개" : "아직 만든 문장이 없어요"} onChange={(v) => setTaste({ ...taste, sentences: v })} />
                  <Check2 label={TASTE_ITEM_LABELS.keyword} checked={taste.keyword} disabled={!src.keyword} hint={src.keyword ? undefined : "이 기간에 뽑은 키워드가 없어요"} onChange={(v) => setTaste({ ...taste, keyword: v })} />
                  <div className="flex items-center gap-2.5 rounded-[14px] px-3 py-2">
                    <span className="mr-auto text-[15px] font-bold">{TASTE_ITEM_LABELS.works}</span>
                    <select
                      value={taste.works}
                      onChange={(e) => setTaste({ ...taste, works: Number(e.target.value) })}
                      className={`${inputClass} !h-9 !w-32 !rounded-full !py-0 text-sm font-semibold`}
                      aria-label="대표 작품 수"
                    >
                      <option value={0}>담지 않기</option>
                      {[3, 4, 5].filter((n) => n <= Math.max(3, src.works.length)).map((n) => (
                        <option key={n} value={n}>{n}개</option>
                      ))}
                    </select>
                  </div>
                  <p className="px-3 text-xs font-medium text-ink-soft">대표 작품은 제목과 종류만 담겨요. 표지 사진은 담지 않고 자동 표지로 보여요.</p>
                </>
              ) : cv ? (
                <>
                  <Check2 label={CARD_ITEM_LABELS.oneLiner} checked={card.oneLiner} disabled={!cv.oneLiner} onChange={(v) => setCard({ ...card, oneLiner: v })} />
                  <Check2 label={CARD_ITEM_LABELS.liked} checked={card.liked} disabled={!cv.liked.length} onChange={(v) => setCard({ ...card, liked: v })} />
                  <Check2 label={CARD_ITEM_LABELS.disliked} checked={card.disliked} disabled={!cv.disliked.length} onChange={(v) => setCard({ ...card, disliked: v })} />
                  <Check2 label={CARD_ITEM_LABELS.keyElements} checked={card.keyElements} disabled={!cv.keyElements.length} onChange={(v) => setCard({ ...card, keyElements: v })} />
                  <Check2 label={CARD_ITEM_LABELS.interpretation} checked={card.interpretation} disabled={!cv.interpretation} onChange={(v) => setCard({ ...card, interpretation: v })} />
                  <div className="rounded-[14px] px-3 py-2">
                    <p className="text-[15px] font-bold">인용 메모 (선택)</p>
                    {quotes.length ? (
                      <select
                        value={card.quoteId}
                        onChange={(e) => setCard({ ...card, quoteId: e.target.value })}
                        className={`${inputClass} mt-1.5 !h-10 !rounded-full !py-0 text-sm font-semibold`}
                        aria-label="담을 인용 메모"
                      >
                        <option value="">담지 않기</option>
                        {quotes.map((q) => (
                          <option key={q.id} value={q.id}>{clipQuote(q.text).replaceAll("\n", " ").slice(0, 40)}</option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs font-medium text-ink-soft">이 기록에는 인용 메모가 없어요.</p>
                    )}
                    <p className="mt-1 text-xs font-medium text-ink-soft">2줄까지만 담기고, 작품 제목이 출처로 붙어요. 가사·본문 전체는 담을 수 없어요.</p>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div className="rounded-[18px] bg-paper">
            <Check2
              label="스포일러 가리기"
              hint={target.kind === "taste" ? "취향 문장과 키워드 설명을 흐리게 가려요. 받은 사람이 눌러야 보여요." : "핵심 요소, 내 해석, 인용을 흐리게 가려요. 받은 사람이 눌러야 보여요."}
              checked={target.kind === "taste" ? taste.spoiler : card.spoiler}
              onChange={(v) => (target.kind === "taste" ? setTaste({ ...taste, spoiler: v }) : setCard({ ...card, spoiler: v }))}
            />
          </div>

          <p className="rounded-[18px] bg-note-yellow/60 px-4 py-3 text-sm font-semibold">
            링크 안에 내용이 담겨요. 한 번 보낸 링크는 되돌릴 수 없어요. &quot;분석하지 않기&quot; 기록은 담기지 않아요.
          </p>

          {link && (
            <div className="rounded-[18px] bg-mint/70 px-4 py-3">
              <p className="text-sm font-bold">{copied ? "링크를 복사했어요. 원하는 곳에 붙여 넣어 보내 주세요." : "링크를 만들었어요. 아래 칸에서 복사해 주세요."}</p>
              <div className="mt-2 flex gap-2">
                <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={`${inputClass} !h-10 !rounded-full text-xs`} aria-label="공유 링크" />
                <Button
                  size="sm"
                  variant="secondary"
                  icon={copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setCopied(true);
                    } catch {
                      /* 칸을 눌러 직접 복사 */
                    }
                  }}
                >
                  복사
                </Button>
              </div>
              <p className="mt-1.5 text-xs font-medium text-ink-soft">마이페이지 &gt; 공유 링크 목록에도 남겨 두었어요.</p>
            </div>
          )}
          {msg && <p className="text-sm font-semibold text-terracotta" role="status">{msg}</p>}
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold">받는 사람에게 보일 모습</p>
          {payload.k === "t" ? <TastePoster ref={posterRef} data={payload} size={size} width={380} /> : <CardPoster ref={posterRef} data={payload} size={size} width={380} />}
          {overflow && <p className="text-xs font-semibold text-terracotta">내용이 카드 밖으로 넘쳐 잘려 보여요. 항목을 줄이거나 1080×1920 크기를 골라 주세요.</p>}
          <select value={size} onChange={(e) => { sizeTouched.current = true; setSize(e.target.value as PosterSize); }} className={`${inputClass} !h-10 !rounded-full !py-0 text-sm font-semibold`} aria-label="이미지 크기">
            {POSTER_SIZES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" disabled={!!busy} onClick={saveImage} icon={<Download size={15} aria-hidden />}>
              {busy === "image" ? "만드는 중…" : "이미지로 저장"}
            </Button>
            <Button className="flex-1" disabled={!!busy} onClick={makeLink} icon={<Link2 size={15} aria-hidden />}>
              {busy === "link" ? "만드는 중…" : link ? "다시 만들기" : "링크 만들기"}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
