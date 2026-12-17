"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Search, Shuffle } from "lucide-react";
import { ComboResults, type Combo } from "@/components/ideas/ComboResults";
import { IdeaCard } from "@/components/ideas/IdeaCard";
import { IdeaDetail, IdeaEditor } from "@/components/ideas/IdeaPanels";
import { SidePanel } from "@/components/ideas/SidePanel";
import { Button, IndexTabs, PageHeader } from "@/components/ui";
import { groupBy } from "@/lib/archive";
import { useChips } from "@/lib/chips";
import { db } from "@/lib/db";
import { IDEA_SORTS, IDEA_STATUSES, matchIdea, sortIdeas, type IdeaSort } from "@/lib/ideas";
import { aiNeedText, fetchAiStatus } from "@/lib/interviewClient";
import type { Idea, IdeaStatus, RewindRecord } from "@/lib/types";

const selectClass = "h-10 rounded-full border-[1.5px] border-transparent bg-sheet px-4 text-sm font-semibold text-ink focus:border-ink focus:outline-none";

type Tab = "all" | IdeaStatus;
type GroupBy = "none" | "point" | "type";

const TABS: { value: Tab; label: string }[] = [{ value: "all", label: "전체" }, ...IDEA_STATUSES];

function Grid({ ideas, recordsById, selecting, selected, onCard }: { ideas: Idea[]; recordsById: Map<string, RewindRecord>; selecting: boolean; selected: string[]; onCard: (i: Idea) => void }) {
  return (
    <div className="grid grid-cols-3 gap-4 xl:grid-cols-4">
      {ideas.map((idea) => (
        <IdeaCard
          key={idea.id}
          idea={idea}
          records={idea.sourceRecordIds.map((id) => recordsById.get(id)).filter(Boolean) as RewindRecord[]}
          selectable={selecting}
          selected={selected.includes(idea.id)}
          onClick={() => onCard(idea)}
        />
      ))}
    </div>
  );
}

function IdeasInner() {
  const params = useSearchParams();
  const chips = useChips();
  const router = useRouter();
  const openId = params.get("id");
  const ideas = useLiveQuery(() => db.ideas.toArray(), []);
  const records = useLiveQuery(() => db.records.toArray(), []);
  const [tab, setTab] = useState<Tab>("all");
  const [group, setGroup] = useState<GroupBy>("none");
  const [sort, setSort] = useState<IdeaSort>("latest");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [combo, setCombo] = useState<{ state: "working" | "error" | "done"; combos: Combo[]; materials: Idea[] } | null>(null);

  useEffect(() => {
    fetchAiStatus().then(setAiReady);
  }, []);

  const recordsById = useMemo(() => new Map((records ?? []).map((r) => [r.id, r])), [records]);
  const ideasById = useMemo(() => new Map((ideas ?? []).map((i) => [i.id, i])), [ideas]);
  const openIdea = openId ? ideasById.get(openId) : undefined;

  const setOpen = useCallback((id: string | null) => router.replace(id ? `/ideas?id=${id}` : "/ideas", { scroll: false }), [router]);

  const runCombo = useCallback(async (materials: Idea[]) => {
    setCombo({ state: "working", combos: [], materials });
    try {
      const res = await fetch("/api/ideas/combine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ideas: materials.map((m) => ({
            id: m.id,
            title: m.title,
            content: m.content,
            sourceTitles: m.sourceRecordIds.map((id) => recordsById.get(id)?.title).filter(Boolean),
            points: m.points,
            contentTypes: m.contentTypes,
          })),
        }),
      });
      const json = (await res.json()) as { combos?: Combo[]; unavailable?: boolean };
      if (json.combos?.length) setCombo({ state: "done", combos: json.combos, materials });
      else setCombo({ state: "error", combos: [], materials });
    } catch {
      setCombo({ state: "error", combos: [], materials });
    }
  }, [recordsById]);

  if (!ideas || !records) return <p className="text-ink-soft">불러오는 중이에요…</p>;

  const filtered = sortIdeas(
    ideas.filter((i) => (tab === "all" ? i.status !== "archived" : i.status === tab) && matchIdea(i, query, recordsById)),
    sort,
  );
  const archivedCount = ideas.filter((i) => i.status === "archived").length;

  const onCard = (idea: Idea) => {
    if (!selecting) return setOpen(idea.id);
    setSelected((s) => (s.includes(idea.id) ? s.filter((x) => x !== idea.id) : s.length >= 3 ? s : [...s, idea.id]));
  };

  const groups =
    group === "point"
      ? groupBy(filtered, (i) => (i.points.length ? i.points : ["포인트 없음"]), chips.points.map((p) => p.label))
      : group === "type"
        ? groupBy(filtered, (i) => (i.contentTypes.length ? i.contentTypes : ["종류 없음"]), chips.contentTypes)
        : null;

  return (
    <div className={selecting ? "pb-28" : ""}>
      <PageHeader
        title="아이디어 서랍"
        description="기록에서 나온 아이디어 조각을 한곳에 모아요. 두세 개를 골라 엮어 볼 수도 있어요."
        action={
          <div className="flex gap-2">
            <Button
              variant={selecting ? "primary" : "secondary"}
              onClick={() => {
                setSelecting((s) => !s);
                setSelected([]);
              }}
              icon={<Shuffle size={16} aria-hidden />}
            >
              {selecting ? "고르기 그만" : "조합해 보기"}
            </Button>
            <Button onClick={() => setCreating(true)} icon={<Plus size={16} aria-hidden />}>
              새 아이디어
            </Button>
          </div>
        }
      />

      {combo && (
        <ComboResults
          key={combo.materials.map((m) => m.id).join()}
          state={combo.state}
          combos={combo.combos}
          materials={combo.materials}
          recordsById={recordsById}
          onRetry={() => runCombo(combo.materials)}
          onClose={() => setCombo(null)}
        />
      )}

      {ideas.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center rounded-[32px] bg-sheet px-8 text-center">
          <p className="text-2xl font-black tracking-[-0.03em]">서랍이 아직 비어 있어요</p>
          <p className="mt-3 max-w-md text-[15px] font-medium leading-relaxed text-ink-soft">
            분석 카드가 만들어지면 개선 아이디어가 자동으로 들어와요. 카드 항목이나 생각 씨앗 답 옆의 &quot;서랍에 넣기&quot;로도 모을 수 있어요.
          </p>
          <Button className="mt-6" onClick={() => setCreating(true)} icon={<Plus size={16} aria-hidden />}>
            직접 써서 넣기
          </Button>
        </div>
      ) : (
        <IndexTabs tabs={TABS.map((t) => ({ value: t.value, label: t.value === "archived" && archivedCount ? `${t.label} ${archivedCount}` : t.label }))} value={tab} onChange={(v) => setTab(v as Tab)}>
          <div className="-mt-2 mb-6 flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="내용, 제목, 메모, 작품명으로 찾기"
                aria-label="아이디어 찾기"
                className="h-10 w-72 rounded-full border-[1.5px] border-transparent bg-sheet pl-10 pr-4 text-sm font-medium focus:border-ink focus:outline-none"
              />
            </div>
            <select aria-label="묶어 보기" value={group} onChange={(e) => setGroup(e.target.value as GroupBy)} className={selectClass}>
              <option value="none">묶지 않기</option>
              <option value="point">포인트별</option>
              <option value="type">콘텐츠 종류별</option>
            </select>
            <select aria-label="정렬" value={sort} onChange={(e) => setSort(e.target.value as IdeaSort)} className={selectClass}>
              {IDEA_SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <span className="ml-auto text-sm font-semibold text-ink-soft">{filtered.length}개</span>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-[28px] bg-sheet px-7 py-10 text-center text-[15px] font-medium text-ink-soft">
              {query ? "찾는 아이디어가 없어요." : tab === "all" ? "보관하지 않은 아이디어가 없어요." : "이 상태의 아이디어가 없어요."}
            </p>
          ) : groups ? (
            <div className="flex flex-col gap-10">
              {groups.map((g) => (
                <section key={g.key}>
                  <h2 className="mb-4 text-lg font-extrabold tracking-tight">
                    {g.key} <span className="ml-1 text-sm font-semibold text-ink-soft">{g.items.length}</span>
                  </h2>
                  <Grid ideas={g.items} recordsById={recordsById} selecting={selecting} selected={selected} onCard={onCard} />
                </section>
              ))}
            </div>
          ) : (
            <Grid ideas={filtered} recordsById={recordsById} selecting={selecting} selected={selected} onCard={onCard} />
          )}
        </IndexTabs>
      )}

      {selecting && (
        <div className="fixed bottom-6 left-[calc(50%+120px)] z-30 flex -translate-x-1/2 items-center gap-4 rounded-full bg-ink py-2.5 pl-6 pr-2.5 text-sheet shadow-[0_20px_40px_-16px_rgba(0,0,0,0.5)]">
          <span className="text-sm font-bold">
            {selected.length === 0 ? "엮어 볼 카드를 2~3개 골라 주세요" : `${selected.length}개 골랐어요${selected.length === 3 ? " (최대)" : ""}`}
          </span>
          {aiReady === false && <span className="text-xs font-medium opacity-75">{aiNeedText()}</span>}
          <button
            type="button"
            disabled={selected.length < 2 || !aiReady || combo?.state === "working"}
            onClick={() => {
              const materials = selected.map((id) => ideasById.get(id)).filter(Boolean) as Idea[];
              runCombo(materials);
              setSelecting(false);
              setSelected([]);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-lime px-5 text-sm font-bold text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Shuffle size={15} aria-hidden /> 조합해 보기
          </button>
        </div>
      )}

      <SidePanel open={!!openIdea} onClose={() => setOpen(null)} title="아이디어">
        {openIdea && <IdeaDetail key={openIdea.id} idea={openIdea} recordsById={recordsById} ideasById={ideasById} onOpenIdea={(id) => setOpen(id)} onDeleted={() => setOpen(null)} />}
      </SidePanel>
      <SidePanel open={creating} onClose={() => setCreating(false)} title="새 아이디어">
        <IdeaEditor
          records={records.filter((r) => r.status === "done" || r.title)}
          onSaved={(idea) => {
            setCreating(false);
            setOpen(idea.id);
          }}
        />
      </SidePanel>
    </div>
  );
}

export default function IdeasPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft">불러오는 중이에요…</p>}>
      <IdeasInner />
    </Suspense>
  );
}
