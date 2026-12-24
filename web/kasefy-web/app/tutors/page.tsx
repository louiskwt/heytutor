import type { Metadata } from "next";
import { Suspense } from "react";
import { LandingFeed } from "@/components/LandingFeed";
import { listOpenCases } from "@/lib/data";

export const instant = false;

export const metadata: Metadata = {
  title: "導師",
  description: "瀏覽推薦導師檔案。",
};

export default function TutorsPage() {
  return (
    <Suspense fallback={<p className="px-4 py-6 text-sm text-ink-muted">載入中…</p>}>
      <TutorFeed />
    </Suspense>
  );
}

async function TutorFeed() {
  const cases = await listOpenCases("tutor");
  return <LandingFeed kind="tutor" cases={cases} />;
}
