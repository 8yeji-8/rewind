import type { Metadata } from "next";
import { Archivo, Gothic_A1 } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { Toaster } from "@/components/layout/Toaster";
import { PasscodeSetup } from "@/components/layout/PasscodeSetup";
import { ChipsBoot } from "@/components/layout/ChipsBoot";

// 본문·제목: Gothic A1 (굵기 900까지), 큰 숫자: Archivo
const gothic = Gothic_A1({ weight: ["400", "500", "700", "800", "900"], subsets: ["latin"], preload: false, variable: "--font-gothic" });
const archivo = Archivo({ weight: ["800", "900"], subsets: ["latin"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "Re:wind",
  description: "AI와 함께 기록하고 취향을 찾는 취향 지도",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${gothic.variable} ${archivo.variable}`}>
      <body className="min-w-[1024px]">
        <PasscodeSetup />
        <ChipsBoot />
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 px-12 py-12">
            <div className="mx-auto w-full max-w-[1200px]">{children}</div>
          </main>
        </div>
        <Toaster />
      </body>
    </html>
  );
}
