import type { Metadata } from "next";
import { Google_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import SpinningFavicon from "@/components/SpinningFavicon";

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

const SITE_TITLE = "젤리디너 2027 지역투어 홍보물";
const SITE_DESC = "지역 공연 포스터, 웹전단, 카드뉴스 제작하기";

export const metadata: Metadata = {
  title: { default: SITE_TITLE, template: "%s · Tools for Jelly Dinner" },
  description: SITE_DESC,
  // the image itself comes from app/opengraph-image.jpg and app/twitter-image.jpg
  openGraph: { title: SITE_TITLE, description: SITE_DESC, type: "website", locale: "ko_KR" },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESC },
  formatDetection: { telephone: false, email: false, address: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${plexMono.variable} ${googleSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SpinningFavicon />
        {children}
      </body>
    </html>
  );
}
