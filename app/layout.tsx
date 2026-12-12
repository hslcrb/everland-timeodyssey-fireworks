import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "타임 오디세이 — 컬러 ASCII 불꽃놀이",
  description: "에버랜드 타임 오디세이의 불꽃놀이를 1,814프레임 컬러 ASCII 애니메이션으로 기록했습니다.",
  applicationName: "Everland Time Odyssey Fireworks",
  metadataBase: new URL("https://fireworks.everland.rhee.life"),
  openGraph: {
    title: "타임 오디세이 — 컬러 ASCII 불꽃놀이",
    description: "60초의 불꽃을 작은 컬러 ASCII 애니메이션으로.",
    type: "website",
    locale: "ko_KR"
  },
};

export const viewport: Viewport = {
  themeColor: "#08080b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}