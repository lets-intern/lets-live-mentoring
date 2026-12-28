import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// LetsOperation 과 같은 글꼴 규칙: 라틴은 Geist, 한글은 Pretendard → 시스템 고딕 순으로 떨어진다.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  // 탭 제목은 LetsOperation 처럼 "페이지 이름 · 서비스명" 으로 적는다. 페이지는 이름만 적는다.
  title: { default: "LetsMentoring", template: "%s · LetsMentoring" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
