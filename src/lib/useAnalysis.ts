"use client";
import { currentChipLabels } from "./chips";
// 기록 상세 화면에서 분석 카드와 자유 기록 제안을 만들고 저장합니다.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  answeredTurns,
  applyFreeSuggestions,
  basicFreeSuggestions,
  buildBasicCard,
  cardBasis,
  freeBasis,
  mergeCard,
  shouldHaveCard,
  unansweredQuestions,
} from "./card";
import { db, saveRecord } from "./db";
import { collectImprovementIdeas } from "./ideas";
import { findLinks } from "./links";
import { answerToText } from "./interview";
import type { AnalysisCard, CardField, FreeSuggestions, InterviewTurn, RewindRecord } from "./types";

async function post<T>(url: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const SEED_FALLBACK = "이 작품을 다시 떠올리면 가장 먼저 생각나는 장면은 무엇인가요?";

export function useAnalysis(record: RewindRecord | undefined | null, turns: InterviewTurn[] | undefined) {
  const card = useLiveQuery(async () => (record ? ((await db.cards.get(record.id)) ?? null) : undefined), [record?.id]);
  const [cardState, setCardState] = useState<"idle" | "working" | "error">("idle");
  const [freeState, setFreeState] = useState<"idle" | "working" | "error">("idle");
  const [keyProblem, setKeyProblem] = useState(false);
  const tried = useRef(new Set<string>());

  /** 카드 만들기 (force: 내용이 같아도 다시) */
  const generateCard = useCallback(
    async (force = false) => {
      if (!record || !turns) return;
      const basis = cardBasis(record, turns);
      const key = `card:${basis}:${force ? Date.now() : ""}`;
      if (tried.current.has(key)) return;
      tried.current.add(key);
      setCardState("working");
      const qa = answeredTurns(turns);
      const res = await post<{ unavailable?: boolean; error?: string; keyProblem?: boolean; fields?: CardField[]; thoughtSeed?: string | null }>(
        "/api/card/generate",
        {
          record: {
            title: record.title,
            contentType: record.contentType,
            creator: record.creator,
            direction: record.pointDirection,
            firstImpression: record.firstImpression,
            oneLiner: record.oneLiner,
            freeText: record.freeText,
            likedPoints: record.points.filter((p) => p.type === "liked" && p.confirmed).map((p) => p.point),
            dislikedPoints: record.points.filter((p) => p.type === "disliked" && p.confirmed).map((p) => ({ point: p.point, reasons: p.reasons ?? [] })),
            emotions: record.emotions,
          },
          qa: qa.map((t) => ({ id: t.id, question: t.question, questionType: t.questionType, point: t.point, answer: answerToText(t) })),
        },
      );
      const prev = (await db.cards.get(record.id)) ?? undefined;
      let next: AnalysisCard;
      if (res?.unavailable) {
        next = buildBasicCard(record, turns);
      } else if (res?.fields) {
        next = {
          recordId: record.id,
          fields: res.fields,
          thoughtSeed: { question: unansweredQuestions(turns)[0]?.question ?? res.thoughtSeed ?? SEED_FALLBACK },
          generatedAt: new Date().toISOString(),
          generatedBy: "ai",
          basis,
        };
      } else {
        if (res?.keyProblem) setKeyProblem(true);
        setCardState("error");
        return;
      }
      const merged = mergeCard(prev, next);
      // 개선 아이디어는 아이디어 서랍에 자동으로 들어가요
      const latest = (await db.records.get(record.id)) ?? record;
      await db.cards.put(await collectImprovementIdeas(latest, { ...merged, collectedIdeas: prev?.collectedIdeas }));
      setCardState("idle");
      // 카드가 만들어지면 이어지는 기록도 찾아요 (조용히, 실패해도 그대로)
      void findLinks(record.id);
    },
    [record, turns],
  );

  /** 자유 기록 제안 만들기 */
  const analyzeFree = useCallback(
    async (force = false) => {
      if (!record?.freeText?.trim()) return;
      const basis = freeBasis(record);
      const key = `free:${basis}:${force ? Date.now() : ""}`;
      if (tried.current.has(key)) return;
      tried.current.add(key);
      setFreeState("working");
      const chipLabels = await currentChipLabels();
      const res = await post<{
        unavailable?: boolean;
        error?: string;
        keyProblem?: boolean;
        points?: RewindRecord["points"];
        suggestions?: Omit<FreeSuggestions, "analyzedAt" | "basis" | "generatedBy">;
      }>("/api/free/analyze", { title: record.title, contentType: record.contentType, freeText: record.freeText, points: chipLabels.points, emotions: chipLabels.emotions });
      const latest = await db.records.get(record.id);
      if (!latest) return;
      if (res?.unavailable) {
        const { suggestions, points } = basicFreeSuggestions(latest, chipLabels);
        await saveRecord(applyFreeSuggestions(latest, suggestions, points));
      } else if (res?.suggestions && res.points) {
        const suggestions: FreeSuggestions = { ...res.suggestions, analyzedAt: new Date().toISOString(), basis, generatedBy: "ai" };
        await saveRecord(applyFreeSuggestions(latest, suggestions, res.points));
      } else {
        if (res?.keyProblem) setKeyProblem(true);
        setFreeState("error");
        return;
      }
      setFreeState("idle");
    },
    [record],
  );

  // 저장된 기록을 열면 필요한 분석을 자동으로 (실패하면 다시 시도 버튼)
  useEffect(() => {
    if (!record || !turns || card === undefined || cardState === "working" || freeState === "working") return;
    if (record.mode === "free" && record.status === "done" && !record.noAnalysis && record.freeText?.trim()) {
      if (record.freeSuggestions?.basis !== freeBasis(record)) analyzeFree();
    }
    if (shouldHaveCard(record, turns) && (!card || card.basis !== cardBasis(record, turns))) generateCard();
  }, [record, turns, card, cardState, freeState, analyzeFree, generateCard]);

  return { card, cardState, freeState, keyProblem, generateCard, analyzeFree };
}
