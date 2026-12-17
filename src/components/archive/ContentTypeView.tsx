"use client";

import { useChips } from "@/lib/chips";
import { groupBy } from "@/lib/archive";
import type { RewindRecord } from "@/lib/types";
import { CoverGrid } from "./CoverGrid";
import { Section } from "./Section";

/** 콘텐츠별: 종류별 구역 */
export function ContentTypeView({ records }: { records: RewindRecord[] }) {
  const chips = useChips();
  const groups = groupBy(records, (r) => [r.contentType || "기타"], chips.contentTypes);
  return (
    <div className="flex flex-col gap-10">
      {groups.map((g) => (
        <Section key={g.key} title={g.key} count={g.items.length}>
          <CoverGrid records={g.items} />
        </Section>
      ))}
    </div>
  );
}
