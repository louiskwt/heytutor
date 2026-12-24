import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { SiteHeader } from "@/components/SiteHeader";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "HeyTutor — 搵補習配對",
    template: "%s · HeyTutor",
  },
  description: "香港學生與導師個案配對平台。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant-HK" className={`${geistSans.variable} h-full`}>
      <body className="flex min-h-full flex-col antialiased">
        <Providers>
          <Suspense fallback={<div className="h-14 border-b border-border bg-surface" />}>
            <SiteHeader />
            <AppNav />
          </Suspense>
          <main className="flex-1 pb-16 md:pb-0">{children}</main>
        </Providers>
      </body>
    </html>
  );
}