"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, House, Plus, Settings, StickyNote } from "lucide-react";
import { NOTE_COLORS, type NoteColor } from "@/lib/constants";
import { buttonClass } from "@/components/ui/Button";

const NAV: { href: string; label: string; icon: typeof House; color: NoteColor }[] = [
  { href: "/", label: "홈", icon: House, color: "yellow" },
  { href: "/archive", label: "아카이브", icon: Archive, color: "blue" },
  { href: "/taste-map", label: "취향 지도", icon: StickyNote, color: "pink" },
  { href: "/settings", label: "설정", icon: Settings, color: "sage" },
];

/** 왼쪽 세로 사이드바. 수첩 옆면에 붙은 인덱스 탭 모양 */
export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-sheet/90 backdrop-blur-[1px]">
      <div className="px-6 pb-6 pt-8">
        <Link href="/" className="block">
          <span className="text-2xl font-extrabold tracking-tight text-navy">Re:wind</span>
          <span className="mt-1 block text-xs text-ink-soft">기록으로 찾는 나의 취향 지도</span>
        </Link>
      </div>

      <div className="px-6">
        {/* 지금은 1분 기록으로 연결합니다. 모드 선택은 홈 화면(8단계)에서 합니다. */}
        <Link href="/record/quick" className={buttonClass("primary", "lg", "w-full")}>
          <Plus size={18} strokeWidth={2} aria-hidden />
          기록하기
        </Link>
      </div>

      <nav aria-label="주 메뉴" className="mt-8 flex flex-col gap-2 pl-6">
        {NAV.map(({ href, label, icon: Icon, color }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`group relative flex h-11 items-center gap-3 rounded-l-[6px] border border-r-0 pl-4 text-[15px] transition-all ${
                active
                  ? "-mr-px border-line bg-paper font-semibold text-ink"
                  : "mr-4 border-transparent text-ink-soft hover:bg-paper/60 hover:text-ink"
              }`}
            >
              {/* 인덱스 탭 색 띠 */}
              <span
                aria-hidden
                className={`absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-[2px] transition-opacity ${
                  active ? "opacity-100" : "opacity-50 group-hover:opacity-80"
                }`}
                style={{ backgroundColor: NOTE_COLORS[color] }}
              />
              <Icon size={18} strokeWidth={1.75} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <p className="mt-auto px-6 pb-6 text-xs text-ink-soft/80">1차 버전 · 기록은 이 브라우저에만 저장돼요</p>
    </aside>
  );
}
