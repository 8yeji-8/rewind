"use client";

import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, ComingSoon, PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import { loadSamples, removeSamples } from "@/lib/sampleData";

export default function SettingsPage() {
  const sampleCount = useLiveQuery(() => db.records.filter((r) => r.isSample === true).count(), []);
  const [msg, setMsg] = useState<string>();

  return (
    <>
      <PageHeader title="설정" description="AI 연결 상태, 데이터 내보내기와 가져오기, 샘플 기록을 관리해요." />
      <div className="flex flex-col gap-6">
        <Card title="샘플 기록">
          <p className="mb-4 text-[15px] text-ink-soft">
            가상의 작품으로 만든 샘플 기록 10개를 불러와 아카이브와 취향 지도를 둘러볼 수 있어요. 내가 쓴 기록은 건드리지 않아요.
          </p>
          <div className="flex items-center gap-2">
            <Button
              onClick={async () => {
                const n = await loadSamples();
                setMsg(`샘플 기록 ${n}개를 불러왔어요.`);
              }}
            >
              샘플 기록 불러오기
            </Button>
            <Button
              variant="secondary"
              disabled={!sampleCount}
              onClick={async () => {
                const n = await removeSamples();
                setMsg(`샘플 기록 ${n}개를 지웠어요.`);
              }}
            >
              샘플 기록 지우기
            </Button>
            <span className="ml-3 text-sm text-ink-soft">{msg ?? (sampleCount ? `지금 샘플 기록 ${sampleCount}개가 있어요.` : "")}</span>
          </div>
        </Card>
        <ComingSoon>
          <span>
            API 키 상태, 내보내기·가져오기는 8단계에서 만들어져요.
            <br />
            <Link href="/design" className="mt-2 inline-block text-navy underline underline-offset-4">
              공통 디자인 요소 미리보기
            </Link>
          </span>
        </ComingSoon>
      </div>
    </>
  );
}
