import Dexie, { type EntityTable } from "dexie";
import { getSettings } from "./prefs";
import type {
  AnalysisCard, ChipConfig, CustomChip, PeriodKeyword, Recommendation, SharedLinkLog, YearlyWrapped, Folder, Idea, ImageBlob, InterviewTurn, MonthlyWrapped, RecordLink,
  RewindRecord, SurpriseInsight, TasteSentenceCache, WorldView,
} from "./types";

/** 브라우저 안의 Re:wind 저장소 (IndexedDB) */
export const db = new Dexie("rewind") as Dexie & {
  records: EntityTable<RewindRecord, "id">;
  images: EntityTable<ImageBlob, "id">;
  interviewTurns: EntityTable<InterviewTurn, "id">;
  cards: EntityTable<AnalysisCard, "recordId">;
  folders: EntityTable<Folder, "id">;
  customChips: EntityTable<CustomChip, "key">;
  tasteSentences: EntityTable<TasteSentenceCache, "id">;
  // 2차
  ideas: EntityTable<Idea, "id">;
  recordLinks: EntityTable<RecordLink, "id">;
  surpriseInsights: EntityTable<SurpriseInsight, "id">;
  worldViews: EntityTable<WorldView, "recordId">;
  monthlyWrapped: EntityTable<MonthlyWrapped, "monthKey">;
  // 3차
  chipConfigs: EntityTable<ChipConfig, "id">;
  periodKeywords: EntityTable<PeriodKeyword, "id">;
  recommendations: EntityTable<Recommendation, "id">;
  sharedLinks: EntityTable<SharedLinkLog, "id">;
  yearlyWrapped: EntityTable<YearlyWrapped, "year">;
};

db.version(1).stores({
  records: "id, mode, status, contentType, experiencedAt, createdAt, updatedAt, *folderIds",
  images: "id, createdAt",
  interviewTurns: "id, recordId, [recordId+order]",
  cards: "recordId",
  folders: "id, createdAt",
  customChips: "key, kind",
  tasteSentences: "id",
});

/**
 * 2차: 새 표 5개를 더합니다. 기존 표는 그대로라 예전 기록은 손대지 않고 그대로 남아요.
 * (Dexie는 바뀐 표만 만들고, 적지 않은 표는 버전 1 그대로 이어 씁니다)
 */
db.version(2).stores({
  ideas: "id, status, origin, createdAt, updatedAt, *sourceRecordIds",
  recordLinks: "id, recordAId, recordBId",
  surpriseInsights: "id, recordId, status",
  worldViews: "recordId",
  monthlyWrapped: "monthKey",
});

/**
 * 3차: 칩 관리 표를 더합니다. 기본 칩과 예전에 직접 만든 칩(customChips)은
 * 처음 칩 목록을 읽을 때 chips.ts 의 ensureChips 가 옮겨 담아요 (새 브라우저에서도 똑같이 동작하도록).
 */
db.version(3).stores({
  chipConfigs: "id, kind",
});

/** 3차 4·5단계: 기간 키워드, AI 추천 */
db.version(4).stores({
  periodKeywords: "id, periodKey",
  recommendations: "id, batchId, createdAt, feedback",
});

/** 3차 6·7단계: 공유 링크 목록, 올해의 Re:wind */
db.version(5).stores({
  sharedLinks: "id, createdAt",
  yearlyWrapped: "year",
});

export function newId() {
  return crypto.randomUUID();
}

export function today() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 새 기록의 기본값 (포인트 기록 방향·분석하지 않기는 마이페이지 기본값 설정을 따라요) */
export function emptyRecord(mode: RewindRecord["mode"]): RewindRecord {
  const now = new Date().toISOString();
  const settings = getSettings();
  return {
    id: newId(),
    mode,
    pointDirection: mode === "free" ? undefined : settings.defaultPointDirection,
    ...(mode === "free" && settings.defaultNoAnalysisForFree ? { noAnalysis: true } : {}),
    status: "draft",
    title: "",
    experiencedAt: today(),
    watchStatus: "done",
    emotions: [],
    points: [],
    quotes: [],
    photoIds: [],
    folderIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** 기록 저장(있으면 덮어쓰기) */
export async function saveRecord(record: RewindRecord) {
  const next = { ...record, updatedAt: new Date().toISOString() };
  await db.records.put(next);
  return next;
}


/** 이미지 저장. 저장 공간이 부족하면 오류를 그대로 던집니다 */
export async function saveImage(blob: Blob) {
  const id = newId();
  await db.images.add({ id, blob, createdAt: new Date().toISOString() });
  return id;
}

export async function deleteImage(id?: string) {
  if (id) await db.images.delete(id);
}

/**
 * 기록 삭제: 기록에 딸린 이미지, 인터뷰, 분석 카드, 연결, 의외의 취향, 세상의 평가도 함께 지웁니다.
 * 폴더에서도 자동으로 빠집니다. 아이디어 서랍의 카드는 사용자 자산이라 남기고, 출처 연결만 뺍니다.
 */
export async function deleteRecord(id: string) {
  await db.transaction("rw", [db.records, db.images, db.interviewTurns, db.cards, db.folders, db.ideas, db.recordLinks, db.surpriseInsights, db.worldViews], async () => {
    const r = await db.records.get(id);
    if (!r) return;
    const imageIds = [r.coverImageId, ...r.photoIds].filter(Boolean) as string[];
    await db.images.bulkDelete(imageIds);
    await db.interviewTurns.where("recordId").equals(id).delete();
    await db.cards.delete(id);
    await db.recordLinks.where("recordAId").equals(id).or("recordBId").equals(id).delete();
    await db.surpriseInsights.where("recordId").equals(id).delete();
    await db.worldViews.delete(id);
    await db.ideas.where("sourceRecordIds").equals(id).modify((idea) => {
      idea.sourceRecordIds = idea.sourceRecordIds.filter((r) => r !== id);
    });
    // 이 기록 표지를 폴더 표지로 쓰고 있었다면 비웁니다
    if (r.coverImageId) {
      await db.folders.filter((f) => f.coverImageId === r.coverImageId).modify({ coverImageId: undefined });
    }
    await db.records.delete(id);
  });
}

export async function createFolder(name: string) {
  const folder = { id: newId(), name: name.trim() || "새 폴더", createdAt: new Date().toISOString() };
  await db.folders.add(folder);
  return folder;
}

/** 폴더 삭제: 폴더만 지우고 기록은 그대로 둡니다 */
export async function deleteFolder(folderId: string) {
  await db.transaction("rw", [db.records, db.folders, db.images], async () => {
    const folder = await db.folders.get(folderId);
    await db.records.where("folderIds").equals(folderId).modify((r) => {
      r.folderIds = r.folderIds.filter((f) => f !== folderId);
    });
    // 폴더용으로 따로 올린 표지만 지웁니다 (기록 표지를 고른 경우는 남김)
    if (folder?.coverImageId) {
      const usedByRecord = await db.records.filter((r) => r.coverImageId === folder.coverImageId).count();
      if (!usedByRecord) await db.images.delete(folder.coverImageId);
    }
    await db.folders.delete(folderId);
  });
}

/** 기록을 폴더에 넣거나 뺍니다 (한 기록은 여러 폴더에 들어갈 수 있어요) */
export async function setRecordInFolder(recordId: string, folderId: string, inFolder: boolean) {
  await db.records.update(recordId, (r) => {
    const has = r.folderIds.includes(folderId);
    if (inFolder && !has) r.folderIds = [...r.folderIds, folderId];
    if (!inFolder && has) r.folderIds = r.folderIds.filter((f) => f !== folderId);
  });
}

/** 3차 M4: 모든 기록 지우기. withChips 면 칩 목록도 처음 상태로 (설정은 prefs.resetSettings 로 따로) */
export async function wipeAll(withChips: boolean) {
  const tables = [
    db.records, db.images, db.interviewTurns, db.cards, db.folders, db.tasteSentences,
    db.ideas, db.recordLinks, db.surpriseInsights, db.worldViews, db.monthlyWrapped, db.periodKeywords, db.recommendations, db.sharedLinks, db.yearlyWrapped,
    ...(withChips ? [db.chipConfigs, db.customChips] : []),
  ];
  await db.transaction("rw", tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
  });
  // 브라우저에 남은 기록별 횟수 기록(연결 찾기 하루 3회 등)도 정리
  for (const k of Object.keys(localStorage)) if (k.startsWith("rewind:linkRuns:")) localStorage.removeItem(k);
}
