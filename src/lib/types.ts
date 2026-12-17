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
  /** 자유 기록 AI 제안 중 아직 확인하지 않은 것 (포인트 제안은 points 의 confirmed:false) */
  freeSuggestions?: FreeSuggestions;
  /** 설정의 "샘플 기록 불러오기"로 만든 기록 (샘플 지우기 때 이것만 지웁니다) */
  isSample?: boolean;
  /** 의외의 취향에 단 답 (2차) */
  surpriseMemo?: { text: string; createdAt: string };
  /** 3차 S1: 1분 기록 다시 묻기. dismissed = "괜찮아요", done = 인터뷰로 이어감 */
  followUpPrompt?: { status: "dismissed" | "done"; at: string };
  /** 3차 S2: 다시 본 기록. 바로 이전 기록 id */
  revisitOf?: string;
  /** 3차 S2: 같은 작품 기록 묶음 id (묶음의 첫 기록 id) */
  revisitGroupId?: string;
  /** 3차 S2: "다시 본 기록으로 이을까요?"에 답했는지 (따로 둘게요 = separate) */
  revisitDecision?: "linked" | "separate";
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

/** 카드 항목의 근거: "turn:<인터뷰 id>" | "first"(첫인상) | "oneliner"(한 줄 평) | "text:<자유 기록 원문 일부>" */
export type CardSource = string;

export interface CardField {
  key: string;
  value: string;
  source: CardSource[];
  isInferred: boolean;
  userEdited: boolean;
}

export interface AnalysisCard {
  recordId: string;
  fields: CardField[];
  thoughtSeed?: { question: string; answer?: string; answeredAt?: string };
  generatedAt: string;
  /** 누가 만들었는지: AI / AI 없이 답을 그대로 모은 기본 카드 */
  generatedBy?: "ai" | "basic";
  /** 카드를 만들 때 쓴 내용의 요약값. 내용이 바뀌면 다시 만듦 */
  basis?: string;
  /** 아이디어 서랍에 이미 자동으로 넣은 개선 아이디어 문장 (2차) */
  collectedIdeas?: string[];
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
  /** 필터별로 따로 저장 (예: "all|전체") */
  id: string;
  /** 문장을 만들 때 쓴 집계의 요약값. 기록이 바뀌면 다시 만듦 */
  basis?: string;
  generatedBy?: "ai" | "basic";
  sentences: { text: string; evidenceRecordIds: string[] }[];
  generatedAt: string;
  recordCount: number;
}

export interface FreeSuggestions {
  analyzedAt: string;
  /** 분석한 원문의 요약값 (원문이 바뀌면 다시 분석) */
  basis: string;
  generatedBy: "ai" | "basic";
  /** 제목이 비었을 때 "○○에 대한 기록인가요?" */
  title?: string;
  emotions: string[];
  /** 인용으로 보이는 문장 (원문 그대로) */
  quotes: string[];
  /** 칩별 원문 근거. 키는 "liked:가사", "disliked:서사", "emotion:여운", "title" */
  evidence: Record<string, string>;
}

// ───────── 2차 데이터 구조 (2차 지시서 8장) ─────────

export type IdeaOrigin =
  | "improvement" // 분석 카드의 개선 아이디어 (자동 수집)
  | "card_field" // 분석 카드의 다른 항목
  | "thought_seed" // 생각 씨앗에 단 답
  | "my_perspective" // 세상의 평가 vs 나의 평가의 "나만의 관점"
  | "surprise_answer" // 의외의 취향에 단 답
  | "ai_combo" // AI 조합
  | "manual"; // 직접 작성

export type IdeaStatus = "seed" | "growing" | "done" | "archived";

/** 아이디어 서랍의 카드 한 장 */
export interface Idea {
  id: string;
  title?: string;
  /** 사용자 원문 그대로 (AI 조합 저장 시는 AI 제안 문장) */
  content: string;
  origin: IdeaOrigin;
  /** AI 조합이면 true → "AI 제안" 라벨 */
  isAiGenerated: boolean;
  /** 개선 아이디어 자동 수집 */
  autoCollected?: boolean;
  /** 카드 항목에서 넣었을 때 어떤 항목인지 (예: "my_interpretation"). 같은 내용이 두 번 들어가지 않게 씁니다 */
  sourceField?: string;
  sourceRecordIds: string[];
  /** AI 조합의 재료 카드 */
  sourceIdeaIds?: string[];
  points: string[];
  contentTypes: string[];
  status: IdeaStatus;
  memos: { text: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export type RecordLinkType = "same_point" | "character" | "narrative" | "emotion" | "mood" | "same_dislike" | "idea" | "rewatch";

/** 작품 연결 (양방향: recordAId 와 recordBId 어느 쪽에서도 찾음) */
export interface RecordLink {
  id: string;
  recordAId: string;
  recordBId: string;
  linkType: RecordLinkType;
  /** 화면에 보여 줄 한 문장 */
  reason: string;
  /** 사용자 말 일부 */
  evidence: { recordId: string; source: string; excerpt: string }[];
  feedback?: "agree" | "disagree";
  createdAt: string;
}

export interface SurpriseInsight {
  id: string;
  recordId: string;
  criterion: "low_overlap_high_rating" | "disliked_became_liked" | "rare_type_high_rating";
  question: string;
  usualTendency: { label: string; evidenceRecordIds: string[] }[];
  /** 이 기록의 해당 부분 (포인트, 감정, 종류 등) */
  focus?: string[];
  /** 질문 문장을 누가 만들었는지: AI / 기준별 고정 문장 */
  questionBy?: "ai" | "template";
  status: "active" | "answered" | "not_surprising" | "later";
  answer?: string;
  answeredAt?: string;
  /** "나중에 볼게요": 분석된 기록 수가 이 값이 되면 다시 후보로 */
  laterUntilRecordCount?: number;
  createdAt: string;
}

/** 나의 평가 쪽 근거: 내 기록에서 그대로 옮긴 말 (source 예: 좋았던 포인트, 한 줄 평, 답변) */
export interface WorldViewEvidence {
  source: string;
  excerpt: string;
}

export interface WorldView {
  recordId: string;
  confirmedTitle: string;
  confirmedCreator?: string;
  confirmedYear?: string;
  publicKeywords: string[];
  criticKeywords: string[];
  /** AI 자체 요약, 원문 인용 금지 */
  backgroundSummary: string;
  sources: { title: string; url: string }[];
  confidence: "high" | "low";
  comparison: {
    overlap: { text: string; evidence: WorldViewEvidence[] }[];
    onlyWorld: string[];
    onlyMe: { text: string; evidence: WorldViewEvidence[] }[];
    /** 근거가 확인되지 않으면 text 가 빈 문자열 */
    myPerspective: { text: string; evidence: WorldViewEvidence[] };
  };
  fetchedAt: string;
}

export interface MonthlyWrapped {
  /** '2026-11' */
  monthKey: string;
  keyword?: { word: string; sentence: string; evidenceRecordIds: string[] };
  chosenLine?: { recordId: string; quoteId?: string; text: string };
  generatedAt: string;
  recordCountAtGeneration: number;
}

// ───────── 3차 데이터 구조 ─────────

/** 마이페이지 칩 관리 (M1). 기본 칩도 여기 들어 있고, 지우면 deleted 표시만 해요 (기본 칩 되돌리기용) */
export interface ChipConfig {
  id: string;
  kind: CustomChipKind;
  label: string;
  /** 포인트 그룹 (이야기, 말과 글, 감각, 기획, 시대, 기타) */
  group?: string;
  /** 아쉬움 이유가 붙는 포인트 이름 (비어 있으면 공통) */
  appliesToPoints?: string[];
  order: number;
  isDefault: boolean;
  /** 기본 칩의 원래 이름 (이름을 바꿔도 색·질문은 원래 이름 기준) */
  baseLabel?: string;
  deleted: boolean;
  createdAt: string;
}

/** 3차 A: 기간 키워드. id = periodKey + "|" + 콘텐츠 종류 필터 */
export interface PeriodKeyword {
  id: string;
  /** 'month:2026-12', 'year:2026', 'range:2026-09-01~2026-11-30', 'all' */
  periodKey: string;
  contentType?: string;
  word: string;
  sentence: string;
  subWords?: string[];
  evidenceRecordIds: string[];
  recordCountAtGeneration: number;
  /** 기록이 바뀌었는지 알아보는 값 */
  recordsHash: string;
  generatedAt: string;
}

/** 3차 B: AI 추천 한 개 */
export interface Recommendation {
  id: string;
  type: "match" | "expand";
  title: string;
  contentType: string;
  creator?: string;
  year?: string;
  /** 스포일러 없는 짧은 소개 (AI 자체 문장) */
  shortIntro: string;
  /** 내 기록의 말에 근거한 이유 */
  reason: string;
  evidenceRecordIds: string[];
  /** 아쉬웠던 패턴과 부딪힐 수 있으면 */
  caution?: string;
  sources: { title: string; url: string }[];
  feedback?: "want" | "seen" | "not_interested";
  /** "보고 싶어요"로 만든 기록 */
  recordId?: string;
  /** 추천 받을 때 고른 콘텐츠 종류 필터 */
  filterType?: string;
  batchId: string;
  createdAt: string;
}

/** 3차 C: 내가 만든 공유 링크 (마이페이지 목록) */
export interface SharedLinkLog {
  id: string;
  kind: "taste_page" | "card";
  /** 무엇을 공유했는지 한 줄 (예: 취향 페이지 · 전체 기간, 분석 카드 · 작품 제목) */
  title: string;
  url: string;
  includedItems: string[];
  createdAt: string;
}

/** 3차 D: 올해의 Re:wind. AI는 올해의 키워드에만 써요 */
export interface YearlyWrapped {
  /** '2026' */
  year: string;
  keyword?: { word: string; sentence: string; evidenceRecordIds: string[] };
  generatedAt: string;
  recordCountAtGeneration: number;
}
