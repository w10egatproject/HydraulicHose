import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "คลังอะไหล่ BEML — Hydraulic Hose Operations",
  description:
    "ระบบรับเข้า เบิก/ประกอบสาย นับสต็อก และตรวจพิมพ์ สำหรับคลัง Hose, Fitting และ Sleeve",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full antialiased">
      <head>
        {/* Fonts are loaded globally once for the single-page operations surface. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
