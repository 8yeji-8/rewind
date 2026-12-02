import Dexie, { type EntityTable } from "dexie";
import type {
  AnalysisCard, CustomChip, CustomChipKind, Folder, ImageBlob, InterviewTurn, RewindRecord, TasteSentenceCache,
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

export function newId() {
  return crypto.randomUUID();
}

export function today() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 새 기록의 기본값 */
export function emptyRecord(mode: RewindRecord["mode"]): RewindRecord {
  const now = new Date().toISOString();
  return {
    id: newId(),
    mode,
    pointDirection: mode === "free" ? undefined : "liked",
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

/** "기타(직접 입력)"으로 만든 칩을 다음에도 보이게 저장 */
export async function addCustomChip(kind: CustomChipKind, label: string) {
  const clean = label.trim();
  if (!clean) return;
  await db.customChips.put({ key: `${kind}:${clean}`, kind, label: clean, createdAt: new Date().toISOString() });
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
