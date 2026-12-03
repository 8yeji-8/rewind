import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { Toaster } from "@/components/layout/Toaster";

export const metadata: Metadata = {
  title: "Re:wind",
  description: "AI와 함께 기록하고 취향을 찾는 취향 지도",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="min-w-[1024px]">
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 px-10 py-10">
            <div className="mx-auto w-full max-w-[1200px]">{children}</div>
          </main>
        </div>
        <Toaster />
      </body>
    </html>
  );
}
