"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button, Card, Chip, Dialog } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { noteColorOfPoint } from "@/lib/constants";
import {
  CHIP_KINDS,
  POINT_GROUP_NAMES,
  addChip,
  countUses,
  deleteChip,
  renameChip,
  reorderChips,
  restoreDefaults,
  updateChipMeta,
  useChips,
  type ChipLists,
} from "@/lib/chips";
import type { ChipConfig, CustomChipKind } from "@/lib/types";

const selectClass = `${inputClass} !h-9 !w-auto !rounded-full !py-0 pr-8 text-sm font-semibold`;

function activeOf(lists: ChipLists, kind: CustomChipKind) {
  return lists.all.filter((c) => c.kind === kind && !c.deleted).sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

/** 아쉬움 이유가 붙는 포인트 고르기 (아무것도 안 고르면 공통) */
function PointsToggle({ points, value, onChange }: { points: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {points.map((p) => (
        <Chip key={p} label={p} variant="liked" color={noteColorOfPoint(p)} selected={value.includes(p)} onToggle={() => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])} />
      ))}
    </div>
  );
}

/** 지우기 창: 기록에 쓰였으면 그냥 지우기 / 다른 칩으로 합치기 */
function DeleteDialog({ chip, others, onClose }: { chip: ChipConfig; others: string[]; onClose: (msg?: string) => void }) {
  const [uses, setUses] = useState<number | null>(null);
  const [mode, setMode] = useState<"plain" | "merge">("plain");
  const [target, setTarget] = useState(others[0] ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    countUses(chip.kind, chip.label).then(setUses);
  }, [chip.kind, chip.label]);
  const run = async () => {
    setBusy(true);
    const res = await deleteChip(chip, mode === "merge" ? target : undefined);
    onClose(res.ok ? (mode === "merge" ? `'${chip.label}' 칩을 '${target}' 칩으로 합쳤어요.` : `'${chip.label}' 칩을 지웠어요.`) : "'기타'는 지울 수 없어요.");
  };
  return (
    <Dialog
      open
      onClose={() => onClose()}
      title={`'${chip.label}' 칩을 지울까요?`}
      footer={
        <>
          <Button variant="ghost" onClick={() => onClose()}>취소</Button>
          <Button disabled={busy || uses === null || (mode === "merge" && !target)} className="!border-terracotta !bg-terracotta" onClick={run}>
            {mode === "merge" ? "합치기" : "지우기"}
          </Button>
        </>
      }
    >
      {uses === null ? (
        <p className="text-ink-soft">쓰인 기록을 세고 있어요…</p>
      ) : uses === 0 ? (
        <p>아직 이 칩을 쓴 기록이 없어요. 새 기록의 선택지에서 빠져요.{chip.isDefault ? " 기본 칩이라 '기본 칩 되돌리기'로 다시 살릴 수 있어요." : ""}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="rounded-[14px] bg-note-yellow/60 px-3 py-2 text-sm font-semibold">이 칩은 기록 {uses}개에 쓰였어요.</p>
          <label className="flex cursor-pointer items-start gap-2">
            <input type="radio" name="del" checked={mode === "plain"} onChange={() => setMode("plain")} className="mt-1" />
            <span>
              <b>그냥 지우기</b>
              <span className="block text-sm text-ink-soft">기존 기록의 값은 그대로 남고, 새 기록의 선택지에서만 빠져요.</span>
            </span>
          </label>
          <label className={`flex items-start gap-2 ${others.length ? "cursor-pointer" : "opacity-40"}`}>
            <input type="radio" name="del" disabled={!others.length} checked={mode === "merge"} onChange={() => setMode("merge")} className="mt-1" />
            <span className="min-w-0 flex-1">
              <b>다른 칩으로 합치기</b>
              <span className="block text-sm text-ink-soft">기존 기록의 값도 고른 칩으로 바꿔요.</span>
              {mode === "merge" && (
                <select value={target} onChange={(e) => setTarget(e.target.value)} className={`${selectClass} mt-2`} aria-label="합칠 칩">
                  {others.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              )}
            </span>
          </label>
        </div>
      )}
    </Dialog>
  );
}

function ChipRow({
  chip, lists, index, count, onMove, onDragStart, onDrop, onMessage, onDelete,
}: {
  chip: ChipConfig;
  lists: ChipLists;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onDragStart: () => void;
  onDrop: () => void;
  onMessage: (m: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(chip.label);
  const [reasonEdit, setReasonEdit] = useState(false);
  const isEtc = chip.kind === "contentType" && (chip.baseLabel ?? chip.label) === "기타";
  const save = async () => {
    const res = await renameChip(chip, draft);
    if (!res.ok && res.reason === "exists") onMessage(`'${draft.trim()}' 칩이 이미 있어요. 지우기에서 '다른 칩으로 합치기'를 써 주세요.`);
    else if (res.ok) onMessage(`이름을 '${draft.trim()}' 칩으로 바꿨어요. 이 칩을 쓴 기록도 함께 바뀌었어요.`);
    setEditing(false);
  };
  return (
    <li
      draggable={!editing}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      className="flex flex-wrap items-center gap-2 rounded-[18px] bg-paper px-3 py-2"
    >
      <GripVertical size={16} className="cursor-grab text-ink-soft" aria-hidden />
      {editing ? (
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={20} className={`${inputClass} !h-9 !w-40`} aria-label="새 이름" />
          <Button type="submit" size="sm" disabled={!draft.trim()}>저장</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>취소</Button>
        </form>
      ) : (
        <span className="text-[15px] font-bold">{chip.label}</span>
      )}
      {chip.isDefault && <span className="rounded-full border border-ink/20 px-1.5 text-[11px] font-bold text-ink-soft">기본{chip.baseLabel && chip.baseLabel !== chip.label ? ` · 원래 '${chip.baseLabel}'` : ""}</span>}
      {chip.kind === "point" && (
        <select
          value={chip.group ?? "기타"}
          onChange={(e) => updateChipMeta(chip, { group: e.target.value })}
          className={selectClass}
          aria-label={`${chip.label} 그룹`}
        >
          {POINT_GROUP_NAMES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      )}
      {chip.kind === "reason" && (
        <button type="button" onClick={() => setReasonEdit(true)} className="text-xs font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
          {chip.appliesToPoints?.length ? `${chip.appliesToPoints.join(", ")}에 붙어요` : "모든 포인트에 공통"}
        </button>
      )}
      <span className="ml-auto flex items-center gap-0.5">
        <button type="button" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`${chip.label} 위로`} className="flex size-8 items-center justify-center rounded-full hover:bg-ink/10 disabled:opacity-30">
          <ArrowUp size={14} aria-hidden />
        </button>
        <button type="button" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`${chip.label} 아래로`} className="flex size-8 items-center justify-center rounded-full hover:bg-ink/10 disabled:opacity-30">
          <ArrowDown size={14} aria-hidden />
        </button>
        <button type="button" onClick={() => { setDraft(chip.label); setEditing(true); }} aria-label={`${chip.label} 이름 바꾸기`} className="flex size-8 items-center justify-center rounded-full hover:bg-ink/10">
          <Pencil size={14} aria-hidden />
        </button>
        <button
          type="button"
          disabled={isEtc}
          title={isEtc ? "콘텐츠 종류는 '기타' 하나는 남겨야 해요" : undefined}
          onClick={onDelete}
          aria-label={`${chip.label} 지우기`}
          className="flex size-8 items-center justify-center rounded-full hover:bg-ink/10 disabled:opacity-30"
        >
          <Trash2 size={14} aria-hidden />
        </button>
      </span>
      {reasonEdit && (
        <ReasonPointsDialog chip={chip} points={lists.points.map((p) => p.label)} onClose={() => setReasonEdit(false)} />
      )}
    </li>
  );
}

function ReasonPointsDialog({ chip, points, onClose }: { chip: ChipConfig; points: string[]; onClose: () => void }) {
  const [value, setValue] = useState(chip.appliesToPoints ?? []);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`'${chip.label}' 이유가 붙는 포인트`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button onClick={async () => { await updateChipMeta(chip, { appliesToPoints: value }); onClose(); }}>저장</Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-soft">아무것도 고르지 않으면 모든 포인트에 공통으로 보여요.</p>
      <PointsToggle points={points} value={value} onChange={setValue} />
    </Dialog>
  );
}

/** 마이페이지 M1: 칩 관리 */
export function ChipManager() {
  const lists = useChips();
  const [kind, setKind] = useState<CustomChipKind>("emotion");
  const [label, setLabel] = useState("");
  const [group, setGroup] = useState<string>("이야기");
  const [applies, setApplies] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<ChipConfig | null>(null);
  const chips = activeOf(lists, kind);
  const kindLabel = CHIP_KINDS.find((k) => k.kind === kind)!.label;
  const hiddenDefaults = lists.all.filter((c) => c.kind === kind && c.isDefault && c.deleted).length;

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= chips.length) return;
    const ids = chips.map((c) => c.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    reorderChips(kind, ids);
  };

  const add = async () => {
    const res = await addChip(kind, label, kind === "point" ? { group } : kind === "reason" ? { appliesToPoints: applies } : {});
    if (res.ok) {
      setMsg(`'${label.trim()}' 칩을 만들었어요.`);
      setLabel("");
      setApplies([]);
    } else if (res.reason === "exists") setMsg(`'${label.trim()}' 칩이 이미 있어요.`);
  };

  return (
    <Card
      title="칩 관리"
      action={
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw size={14} aria-hidden />}
          disabled={!hiddenDefaults}
          title={hiddenDefaults ? `지운 기본 ${kindLabel} 칩 ${hiddenDefaults}개를 다시 보여요` : "지운 기본 칩이 없어요"}
          onClick={async () => {
            const n = await restoreDefaults(kind);
            setMsg(n ? `기본 ${kindLabel} 칩 ${n}개를 되돌렸어요.` : "되돌릴 기본 칩이 없어요.");
          }}
        >
          기본 칩 되돌리기{hiddenDefaults ? ` (${hiddenDefaults})` : ""}
        </Button>
      }
    >
      <p className="mb-4 text-[15px] text-ink-soft">
        기록할 때 고르는 칩을 정리해요. 이름을 바꾸면 그 칩을 쓴 기록도 함께 바뀌고, 지운 칩은 기존 기록에는 그대로 남아요. 끌어서 옮기거나 화살표로 순서를 바꿀 수 있어요.
      </p>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="칩 종류">
        {CHIP_KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            role="tab"
            aria-selected={kind === k.kind}
            onClick={() => { setKind(k.kind); setMsg(null); }}
            className={`inline-flex h-9 items-center rounded-full border-[1.5px] px-4 text-sm font-bold ${kind === k.kind ? "border-ink bg-ink text-sheet" : "border-ink/20 hover:border-ink"}`}
          >
            {k.label} <span className="ml-1.5 font-[family-name:var(--font-num)] text-xs opacity-70">{activeOf(lists, k.kind).length}</span>
          </button>
        ))}
      </div>

      <ul className="flex max-h-[420px] flex-col gap-1.5 overflow-y-auto pr-1">
        {chips.map((c, i) => (
          <ChipRow
            key={c.id}
            chip={c}
            lists={lists}
            index={i}
            count={chips.length}
            onMove={move}
            onDragStart={() => setDragFrom(i)}
            onDrop={() => { if (dragFrom !== null) move(dragFrom, i); setDragFrom(null); }}
            onMessage={setMsg}
            onDelete={() => setDeleting(c)}
          />
        ))}
      </ul>

      <form
        className="mt-4 flex flex-col gap-3 rounded-[18px] border-[1.5px] border-dashed border-ink/20 px-4 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={20} placeholder={`새 ${kindLabel} 이름`} className={`${inputClass} !h-9 !w-48`} aria-label={`새 ${kindLabel} 이름`} />
          {kind === "point" && (
            <select value={group} onChange={(e) => setGroup(e.target.value)} className={selectClass} aria-label="포인트 그룹">
              {POINT_GROUP_NAMES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          )}
          <Button type="submit" size="sm" disabled={!label.trim()} icon={<Plus size={14} aria-hidden />}>만들기</Button>
        </div>
        {kind === "reason" && (
          <div>
            <p className="mb-2 text-xs font-semibold text-ink-soft">어떤 포인트에 붙나요? (고르지 않으면 공통)</p>
            <PointsToggle points={lists.points.map((p) => p.label)} value={applies} onChange={setApplies} />
          </div>
        )}
      </form>
      {msg && <p className="mt-3 text-sm font-semibold" role="status">{msg}</p>}

      {deleting && (
        <DeleteDialog
          chip={deleting}
          others={chips.filter((c) => c.id !== deleting.id).map((c) => c.label)}
          onClose={(m) => {
            setDeleting(null);
            if (m) setMsg(m);
          }}
        />
      )}
    </Card>
  );
}
