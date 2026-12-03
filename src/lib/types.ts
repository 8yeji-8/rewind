// Re:wind 데이터 구조 (지시서 8장)
import type { PointDirection } from "./constants";

export type WatchStatus = "wish" | "watching" | "done" | "dropped";
export type QuoteKind = "문장" | "가사" | "대사" | "기타";

export interface RecordPoint {
  point: string;
  type: "liked" | "disliked";
  reasons?: string[];
  confirmed: boolean;
}

export interface Quote {
  id: string;
  text: string;
  kind: QuoteKind;
  location?: string;
  note?: string;
}

/** 기록 하나. (JS 기본 Record 타입과 이름이 겹치지 않게 RewindRecord로 씁니다) */
export interface RewindRecord {
  id: string;
  mode: "quick" | "deep" | "free";
  pointDirection?: PointDirection;
  status: "draft" | "done";
  title: string;
  contentType?: string; // ContentType 또는 직접 입력한 종류
  creator?: string;
  experiencedAt: string; // YYYY-MM-DD
  watchStatus: WatchStatus;
  droppedAt?: string;
  coverImageId?: string;
  sourceUrl?: string;
  rating?: number; // 0.5~5
  emotions: string[];
  points: RecordPoint[];
  oneLiner?: string;
  firstImpression?: string;
  freeText?: string;
  noAnalysis?: boolean;
  quotes: Quote[];
  photoIds: string[];
  folderIds: string[];
  /** 설정의 "샘플 기록 불러오기"로 만든 기록 (샘플 지우기 때 이것만 지웁니다) */
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewTurn {
  id: string;
  recordId: string;
  order: number;
  point?: string;
  questionType: "main" | "follow_up" | "counter" | "improvement";
  format: "choice" | "scale" | "element_pick" | "open";
  question: string;
  options?: string[];
  starters?: string[];
  replacedFromTurnId?: string;
  /** 몇 번째 질문 자리인지 (꼬리 질문·쉬운 질문은 원래 질문과 같은 자리) */
  slot?: number;
  /** 척도형 양 끝 라벨 [1점 쪽, 5점 쪽] */
  scaleLabels?: string[];
  /** "다른 질문"으로 한 번 바꾼 질문인지 */
  rephrased?: boolean;
  answerText?: string;
  answerChoices?: string[];
  answerScale?: number;
  status: "pending" | "answered" | "skipped" | "unsure";
}

export interface AnalysisCard {
  recordId: string;
  fields: { key: string; value: string; source: string[]; isInferred: boolean; userEdited: boolean }[];
  thoughtSeed?: { question: string; answer?: string; answeredAt?: string };
  generatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
  /** 폴더용으로 따로 올린 표지 이미지 */
  coverImageId?: string;
  /** 폴더 안 기록 중 하나의 표지를 폴더 표지로 쓸 때 그 기록 id */
  coverRecordId?: string;
  createdAt: string;
}

export interface ImageBlob {
  id: string;
  blob: Blob;
  createdAt: string;
}

export type CustomChipKind = "contentType" | "point" | "emotion" | "reason";

export interface CustomChip {
  /** kind:label 형태의 고유 값 */
  key: string;
  kind: CustomChipKind;
  label: string;
  createdAt: string;
}

export interface TasteSentenceCache {
  id: "current";
  sentences: { text: string; evidenceRecordIds: string[] }[];
  generatedAt: string;
  recordCount: number;
}
