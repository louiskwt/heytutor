import type { Metadata } from "next";
import { Suspense } from "react";
import { LandingFeed } from "@/components/LandingFeed";
import { listOpenCases } from "@/lib/data";
import { COPY } from "@/lib/texts";

export const instant = false;

export const metadata: Metadata = {
  title: {
    absolute: `${COPY.brand} — ${COPY.tagline}`,
  },
  description: `${COPY.tagline}。瀏覽學生個案，向合適的補習需求提出配對。`,
};

export default function HomePage() {
  return (
    <Suspense fallback={<p className="px-4 py-6 text-sm text-ink-muted">載入中…</p>}>
      <StudentFeed />
    </Suspense>
  );
}

async function StudentFeed() {
  const cases = await listOpenCases("student");
  return <LandingFeed kind="student" cases={cases} />;
}
