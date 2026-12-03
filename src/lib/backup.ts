"use client";
// 전체 데이터 내보내기·가져오기 (JSON 파일). 이미지도 글자로 바꿔 함께 담습니다.
import { db } from "./db";
import type { AnalysisCard, CustomChip, Folder, InterviewTurn, RewindRecord, TasteSentenceCache } from "./types";

type Backup = {
  app: "rewind";
  version: 1;
  exportedAt: string;
  records: RewindRecord[];
  interviewTurns: InterviewTurn[];
  cards: AnalysisCard[];
  folders: Folder[];
  customChips: CustomChip[];
  tasteSentences: TasteSentenceCache[];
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
    version: 1,
    exportedAt: new Date().toISOString(),
    records: await db.records.toArray(),
    interviewTurns: await db.interviewTurns.toArray(),
    cards: await db.cards.toArray(),
    folders: await db.folders.toArray(),
    customChips: await db.customChips.toArray(),
    tasteSentences: await db.tasteSentences.toArray(),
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

/** 가져오기. replace 가 true 면 지금 데이터를 모두 지우고 파일 내용으로 바꿈, 아니면 합침(같은 기록은 파일 쪽으로) */
export async function importAll(file: File, replace: boolean) {
  let data: Backup;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("JSON 파일을 읽지 못했어요. Re:wind에서 내보낸 파일인지 확인해 주세요.");
  }
  if (data?.app !== "rewind" || !Array.isArray(data.records)) throw new Error("Re:wind에서 내보낸 파일이 아니에요.");
  const images = await Promise.all((data.images ?? []).map(async (i) => ({ id: i.id, createdAt: i.createdAt, blob: await dataUrlToBlob(i.dataUrl) })));
  await db.transaction("rw", [db.records, db.interviewTurns, db.cards, db.folders, db.customChips, db.tasteSentences, db.images], async () => {
    if (replace) await Promise.all([db.records.clear(), db.interviewTurns.clear(), db.cards.clear(), db.folders.clear(), db.customChips.clear(), db.tasteSentences.clear(), db.images.clear()]);
    await db.records.bulkPut(data.records);
    await db.interviewTurns.bulkPut(data.interviewTurns ?? []);
    await db.cards.bulkPut(data.cards ?? []);
    await db.folders.bulkPut(data.folders ?? []);
    await db.customChips.bulkPut(data.customChips ?? []);
    await db.tasteSentences.bulkPut(data.tasteSentences ?? []);
    await db.images.bulkPut(images);
  });
  return { records: data.records.length, images: images.length };
}
