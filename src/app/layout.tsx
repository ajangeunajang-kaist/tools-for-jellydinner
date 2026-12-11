import type { Metadata } from "next";
import { Google_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Template text: Google Sans for Latin/digits/punctuation; it has no Hangul, so Korean falls through to Pretendard.
const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin", "latin-ext", "symbols"],
  weight: "variable",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "KNCDC Promo Templates",
  description: "국립현대무용단 지역 투어 홍보물(포스터·웹전단) 편집기 — 텍스트 편집, 이미지 교체, 웹·인쇄용 다운로드",
  formatDetection: { telephone: false, email: false, address: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${plexMono.variable} ${googleSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
