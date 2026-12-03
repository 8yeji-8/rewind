import type { RewindRecord, WatchStatus } from "./types";

export type SortKey = "latest" | "experienced" | "rating";

export const SORTS: { value: SortKey; label: string }[] = [
  { value: "latest", label: "최신순" },
  { value: "experienced", label: "감상일순" },
  { value: "rating", label: "별점순" },
];

export const MODE_LABELS: Record<RewindRecord["mode"], string> = {
  quick: "1분 기록",
  deep: "심층 기록",
  free: "자유 기록",
};

export type ArchiveFilter = {
  query: string;
  watchStatus: WatchStatus | "";
  emotion: string;
  mode: RewindRecord["mode"] | "";
  draftOnly: boolean;
};

export const EMPTY_FILTER: ArchiveFilter = { query: "", watchStatus: "", emotion: "", mode: "", draftOnly: false };

/** 검색: 제목, 제작자, 본문(자유 기록·첫인상·한 줄 평), 인용 메모 */
function matchesQuery(r: RewindRecord, q: string) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const hay = [r.title, r.creator, r.freeText, r.firstImpression, r.oneLiner, ...r.quotes.flatMap((x) => [x.text, x.note])]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
  return hay.includes(needle);
}

export function applyFilter(records: RewindRecord[], f: ArchiveFilter) {
  return records.filter(
    (r) =>
      matchesQuery(r, f.query) &&
      (!f.watchStatus || r.watchStatus === f.watchStatus) &&
      (!f.emotion || r.emotions.includes(f.emotion)) &&
      (!f.mode || r.mode === f.mode) &&
      (!f.draftOnly || r.status === "draft"),
  );
}

export function applySort(records: RewindRecord[], sort: SortKey) {
  const list = [...records];
  if (sort === "latest") list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "experienced") list.sort((a, b) => b.experiencedAt.localeCompare(a.experiencedAt) || b.createdAt.localeCompare(a.createdAt));
  if (sort === "rating") list.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.createdAt.localeCompare(a.createdAt));
  return list;
}

/** 목록을 키별로 묶되, order에 있는 순서를 먼저 따릅니다 */
export function groupBy<T>(items: T[], keysOf: (item: T) => string[], order: string[] = []) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    for (const k of keysOf(item)) {
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(item);
    }
  }
  const keys = [...map.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
  return keys.map((k) => ({ key: k, items: map.get(k)! }));
}

/** 기록으로 가는 주소: 작성 중이면 멈춘 곳부터 이어 쓰기 */
export function recordHref(r: RewindRecord) {
  // 심층 기록은 인터뷰 화면으로 (인터뷰를 시작하지 않았으면 그 화면이 기록 정보 화면으로 보내 줌)
  if (r.status === "draft") return r.mode === "deep" ? `/record/deep/interview?id=${r.id}` : editHref(r);
  return `/record/${r.id}`;
}

/** 수정 화면 주소 */
export function editHref(r: RewindRecord): string {
  if (r.mode === "quick") return `/record/quick?id=${r.id}`;
  if (r.mode === "free") return `/record/free?id=${r.id}`;
  return `/record/deep?id=${r.id}`;
}
