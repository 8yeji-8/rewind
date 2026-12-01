"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  AutoCover, Button, Card, Chip, DirectionSelector, IndexTabs, MaskingTape, PageHeader, PostIt,
} from "@/components/ui";
import { POINT_GROUPS, noteColorOfPoint, type PointDirection } from "@/lib/constants";

const ALL_POINTS = POINT_GROUPS.flatMap((g) => g.points);

function toggle(list: string[], item: string) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

/** 1단계 확인용: 공통 컴포넌트를 한 화면에 모아 보여 줍니다. */
export default function DesignPreviewPage() {
  const [direction, setDirection] = useState<PointDirection>("liked");
  const [liked, setLiked] = useState<string[]>(["캐릭터", "가사"]);
  const [disliked, setDisliked] = useState<string[]>(["서사"]);
  const [tab, setTab] = useState("all");

  const showLiked = direction === "liked" || direction === "both";
  const showDisliked = direction === "disliked" || direction === "both";

  return (
    <>
      <PageHeader title="디자인 요소 미리보기" description="1단계에서 만든 공통 컴포넌트를 모아 둔 확인용 화면이에요." />

      <div className="grid gap-8">
        <Card title="버튼">
          <div className="flex flex-wrap items-center gap-3">
            <Button icon={<Plus size={16} aria-hidden />}>주 버튼</Button>
            <Button variant="secondary">보조 버튼</Button>
            <Button variant="ghost">글자 버튼</Button>
            <Button size="sm">작은 버튼</Button>
            <Button size="lg">큰 버튼</Button>
            <Button disabled>사용할 수 없음</Button>
          </div>
        </Card>

        <Card title="포인트 기록 방향 + 칩">
          <p className="mb-3 text-sm text-ink-soft">방향을 바꾸면 해당 영역만 보여요. 바꿔도 이미 고른 칩은 그대로 남아 있어요.</p>
          <DirectionSelector value={direction} onChange={setDirection} />

          {showLiked && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-semibold">좋았던 포인트</h3>
              <div className="flex flex-wrap gap-2">
                {ALL_POINTS.map((p) => (
                  <Chip key={p} label={p} variant="liked" color={noteColorOfPoint(p)} selected={liked.includes(p)} onToggle={() => setLiked(toggle(liked, p))} />
                ))}
              </div>
            </div>
          )}

          {showDisliked && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-semibold">아쉬웠던 포인트</h3>
              <div className="flex flex-wrap gap-2">
                {ALL_POINTS.map((p) => (
                  <Chip key={p} label={p} variant="disliked" selected={disliked.includes(p)} onToggle={() => setDisliked(toggle(disliked, p))} />
                ))}
              </div>
            </div>
          )}

          <div className="mt-6">
            <h3 className="mb-2 text-sm font-semibold">일반 칩 (감정 등)</h3>
            <div className="flex flex-wrap gap-2">
              <Chip label="설렘" selected />
              <Chip label="여운" />
              <Chip label="영감" />
            </div>
          </div>
        </Card>

        <div>
          <h2 className="mb-3 text-base font-semibold">인덱스 탭</h2>
          <IndexTabs
            tabs={[
              { value: "all", label: "전체" },
              { value: "type", label: "콘텐츠별" },
              { value: "point", label: "포인트별" },
              { value: "folder", label: "내 폴더" },
              { value: "calendar", label: "캘린더" },
            ]}
            value={tab}
            onChange={setTab}
          >
            <p className="text-sm text-ink-soft">지금 선택된 탭: {tab}</p>
          </IndexTabs>
        </div>

        <Card title="포스트잇과 마스킹 테이프">
          <div className="flex flex-wrap items-start gap-8 py-4">
            <PostIt color="yellow" rotate={-3} size="sm" taped>
              <p className="font-semibold">캐릭터</p>
              <p className="mt-1 text-xs text-ink/60">7번</p>
            </PostIt>
            <PostIt color="pink" rotate={2} size="md">
              <p className="font-semibold">가사</p>
              <p className="mt-1 text-xs text-ink/60">12번</p>
            </PostIt>
            <PostIt color="blue" rotate={-1} size="lg" taped>
              <p className="font-semibold">연출</p>
              <p className="mt-1 text-xs text-ink/60">20번</p>
            </PostIt>
            <PostIt placeholder rotate={3} size="sm">
              빈자리
            </PostIt>
            <div className="flex flex-col gap-4 pt-4">
              <MaskingTape color="yellow" />
              <MaskingTape color="sage" rotate={2} width={96} />
              <MaskingTape color="pink" rotate={-1} width={64} label="작성 중" />
            </div>
          </div>
        </Card>

        <Card title="자동 생성 표지">
          <div className="grid grid-cols-6 gap-5">
            <AutoCover title="밤의 도서관" contentType="책" creator="한서윤" />
            <AutoCover title="여름이 지나간 자리" contentType="영화" />
            <AutoCover title="파도 소리를 모으는 법" contentType="음악" />
            <AutoCover title="회색 정원" contentType="전시" />
            <AutoCover title="별빛 상점 팝업" contentType="팝업스토어" />
            <AutoCover title="" />
          </div>
        </Card>
      </div>
    </>
  );
}
