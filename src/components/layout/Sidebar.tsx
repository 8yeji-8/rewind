"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";

const NAV = [
  { href: "/", label: "홈" },
  { href: "/archive", label: "아카이브" },
  { href: "/taste-map", label: "취향 지도" },
  { href: "/ideas", label: "아이디어 서랍" },
  { href: "/settings", label: "마이페이지" },
];

const MODES = [
  { label: "1분 기록", desc: "한 화면에서 가볍게 끝내요", href: "/record/quick", bg: "bg-lime", fg: "text-ink" },
  { label: "심층 기록", desc: "AI 인터뷰로 깊게 남겨요", href: "/record/deep", bg: "bg-cobalt", fg: "text-sheet" },
  { label: "자유 기록", desc: "빈 페이지에 자유롭게 써요", href: "/record/free", bg: "bg-orange", fg: "text-ink" },
];

/** 왼쪽 세로 메뉴: 흰 면 위에 글자 메뉴, 지금 화면은 회색 알약 */
export function Sidebar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-sheet px-6 pb-6 pt-9">
      <Link href="/" className="block">
        <span className="text-[30px] font-black tracking-[-0.04em]">Re:wind</span>
        <span className="mt-0.5 block text-xs font-medium text-ink-soft">모아 두면 보이는 내 취향</span>
      </Link>

      <div className="relative mt-8">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-bold text-sheet hover:bg-navy-dark"
        >
          <Plus size={18} strokeWidth={2.4} aria-hidden />
          기록하기
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} aria-hidden />
            <ul role="menu" className="absolute left-0 top-full z-40 mt-2 flex w-72 flex-col gap-1.5 rounded-[28px] bg-sheet p-2 shadow-[0_24px_50px_-20px_rgba(0,0,0,0.45)]">
              {MODES.map((m) => (
                <li key={m.label} role="none">
                  <Link role="menuitem" href={m.href} onClick={() => setMenuOpen(false)} className={`flex items-center gap-3 rounded-[22px] px-5 py-4 ${m.bg} ${m.fg}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-black tracking-tight">{m.label}</span>
                      <span className="block text-xs font-medium opacity-85">{m.desc}</span>
                    </span>
                    <ArrowRight size={18} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <nav aria-label="주 메뉴" className="mt-8 flex flex-col gap-1">
        {NAV.map(({ href, label }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-4 py-2.5 text-[15px] transition-colors ${
                active ? "bg-paper font-extrabold text-ink" : "font-semibold text-ink-soft hover:text-ink"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      <p className="mt-auto text-xs font-medium leading-relaxed text-ink-soft">기록은 이 브라우저에만 저장돼요</p>
    </aside>
  );
}
