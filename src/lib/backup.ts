"use client";
// 전체 데이터 내보내기·가져오기 (JSON 파일). 이미지도 글자로 바꿔 함께 담습니다.
import { db } from "./db";
import { ensureChips } from "./chips";
import type {
  AnalysisCard, ChipConfig, CustomChip, PeriodKeyword, Recommendation, SharedLinkLog, YearlyWrapped, Folder, Idea, InterviewTurn, MonthlyWrapped, RecordLink, RewindRecord, SurpriseInsight, TasteSentenceCache, WorldView,
} from "./types";

type Backup = {
  app: "rewind";
  /** 1: 1차 파일, 2: 2차 표까지, 3: 칩 관리까지 담은 파일 (예전 파일도 그대로 가져올 수 있어요) */
  version: 1 | 2 | 3;
  exportedAt: string;
  records: RewindRecord[];
  interviewTurns: InterviewTurn[];
  cards: AnalysisCard[];
  folders: Folder[];
  customChips: CustomChip[];
  tasteSentences: TasteSentenceCache[];
  ideas?: Idea[];
  recordLinks?: RecordLink[];
  surpriseInsights?: SurpriseInsight[];
  worldViews?: WorldView[];
  monthlyWrapped?: MonthlyWrapped[];
  chipConfigs?: ChipConfig[];
  periodKeywords?: PeriodKeyword[];
  recommendations?: Recommendation[];
  sharedLinks?: SharedLinkLog[];
  yearlyWrapped?: YearlyWrapped[];
  images: { id: string; dataUrl: string; createdAt: string }[];
};

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(url: string) {
  return (await fetch(url)).blob();
}

export async function exportAll() {
  const images = await db.images.toArray();
  const data: Backup = {
    app: "rewind",
    version: 3,
    exportedAt: new Date().toISOString(),
    records: await db.records.toArray(),
    interviewTurns: await db.interviewTurns.toArray(),
    cards: await db.cards.toArray(),
    folders: await db.folders.toArray(),
    customChips: await db.customChips.toArray(),
    tasteSentences: await db.tasteSentences.toArray(),
    ideas: await db.ideas.toArray(),
    recordLinks: await db.recordLinks.toArray(),
    surpriseInsights: await db.surpriseInsights.toArray(),
    worldViews: await db.worldViews.toArray(),
    monthlyWrapped: await db.monthlyWrapped.toArray(),
    chipConfigs: await db.chipConfigs.toArray(),
    periodKeywords: await db.periodKeywords.toArray(),
    recommendations: await db.recommendations.toArray(),
    sharedLinks: await db.sharedLinks.toArray(),
    yearlyWrapped: await db.yearlyWrapped.toArray(),
    images: await Promise.all(images.map(async (i) => ({ id: i.id, createdAt: i.createdAt, dataUrl: await blobToDataUrl(i.blob) }))),
  };
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `rewind-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return { records: data.records.length, images: data.images.length };
}

/** 가져올 파일을 읽어 확인만 해요 (아직 저장하지 않음). 이미 있는 기록과 겹치는 수도 함께 알려 줘요 */
export async function readBackup(file: File) {
  let data: Backup;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("JSON 파일을 읽지 못했어요. Re:wind에서 내보낸 파일인지 확인해 주세요.");
  }
  if (data?.app !== "rewind" || !Array.isArray(data.records)) throw new Error("Re:wind에서 내보낸 파일이 아니에요.");
  const existing = await db.records.bulkGet(data.records.map((r) => r.id));
  return { data, overlap: existing.filter(Boolean).length };
}

/**
 * 가져오기
 * - replace: 지금 데이터를 모두 지우고 파일 내용으로 바꿈
 * - overwrite: 합치되, 같은 것(같은 id)이 있으면 파일 쪽으로 덮어씀
 * - skip: 합치되, 같은 것이 있으면 지금 것을 그대로 두고 건너뜀
 */
export type ImportMode = "replace" | "overwrite" | "skip";

export async function importAll(data: Backup, mode: ImportMode) {
  const images = await Promise.all((data.images ?? []).map(async (i) => ({ id: i.id, createdAt: i.createdAt, blob: await dataUrlToBlob(i.dataUrl) })));
  const tables = [
    db.records, db.interviewTurns, db.cards, db.folders, db.customChips, db.tasteSentences, db.images,
    db.ideas, db.recordLinks, db.surpriseInsights, db.worldViews, db.monthlyWrapped, db.chipConfigs, db.periodKeywords, db.recommendations, db.sharedLinks, db.yearlyWrapped,
  ];
  let skippedRecords = 0;
  await db.transaction("rw", tables, async () => {
    if (mode === "replace") await Promise.all(tables.map((t) => t.clear()));
    // 건너뛰기: 이미 있는 기록에 딸린 것(인터뷰·카드·세상의 평가 등)도 지금 것을 그대로 둬요
    const keep = new Set<string>();
    if (mode === "skip") {
      const found = await db.records.bulkGet(data.records.map((r) => r.id));
      found.forEach((r) => r && keep.add(r.id));
      skippedRecords = keep.size;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const put = async (table: any, items: any[] | undefined, keyOf: (x: any) => string, recordOf?: (x: any) => string | undefined) => {
      let list = items ?? [];
      if (mode === "skip") {
        const exists = await table.bulkGet(list.map(keyOf));
        list = list.filter((x, i) => !exists[i] && !(recordOf && keep.has(recordOf(x) ?? "")));
      }
      if (list.length) await table.bulkPut(list);
    };
    await put(db.records, data.records, (r) => r.id);
    await put(db.interviewTurns, data.interviewTurns, (t) => t.id, (t) => t.recordId);
    await put(db.cards, data.cards, (c) => c.recordId, (c) => c.recordId);
    await put(db.folders, data.folders, (f) => f.id);
    await put(db.customChips, data.customChips, (c) => c.key);
    await put(db.tasteSentences, data.tasteSentences, (t) => t.id);
    await put(db.images, images, (i) => i.id);
    await put(db.ideas, data.ideas, (i) => i.id);
    await put(db.recordLinks, data.recordLinks, (l) => l.id);
    await put(db.surpriseInsights, data.surpriseInsights, (i) => i.id, (i) => i.recordId);
    await put(db.worldViews, data.worldViews, (w) => w.recordId, (w) => w.recordId);
    await put(db.monthlyWrapped, data.monthlyWrapped, (m) => m.monthKey);
    await put(db.chipConfigs, data.chipConfigs, (c) => c.id);
    await put(db.periodKeywords, data.periodKeywords, (k) => k.id);
    await put(db.recommendations, data.recommendations, (r) => r.id);
    await put(db.sharedLinks, data.sharedLinks, (l) => l.id);
    await put(db.yearlyWrapped, data.yearlyWrapped, (w) => w.year);
  });
  // 예전 파일의 직접 만든 칩(customChips)은 칩 목록으로 옮기고, 비어 있으면 기본 칩을 채워요
  await ensureChips();
  return { records: data.records.length - skippedRecords, skipped: skippedRecords, images: images.length };
}

export type { Backup };
