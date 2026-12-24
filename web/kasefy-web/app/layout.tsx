import type { Metadata, Viewport } from "next";
import { Geist, Nunito } from "next/font/google";
import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { SiteHeader } from "@/components/SiteHeader";
import { COPY } from "@/lib/texts";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["700", "800"],
});

export const viewport: Viewport = {
  themeColor: "#F8FAFC",
};

export const metadata: Metadata = {
  applicationName: COPY.brand,
  title: {
    default: `${COPY.brand} — ${COPY.tagline}`,
    template: `%s · ${COPY.brand}`,
  },
  description: `${COPY.tagline}。香港獨立導師與學生個案配對平台。`,
  manifest: "/site.webmanifest",
  openGraph: {
    title: `${COPY.brand} — ${COPY.tagline}`,
    description: `${COPY.tagline}。香港獨立導師與學生個案配對平台。`,
    locale: "zh_HK",
    type: "website",
    siteName: COPY.brand,
  },
  twitter: {
    card: "summary_large_image",
    title: `${COPY.brand} — ${COPY.tagline}`,
    description: `${COPY.tagline}。香港獨立導師與學生個案配對平台。`,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant-HK" className={`${geistSans.variable} ${nunito.variable} h-full`}>
      <body className="flex min-h-full flex-col antialiased">
        <Providers>
          <Suspense fallback={<div className="h-[var(--header-h)] border-b border-border bg-surface" />}>
            <SiteHeader />
            <AppNav />
          </Suspense>
          <main className="flex-1 pb-16 md:pb-0">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
