import type { Metadata } from "next";
import { LandingFeed } from "@/components/LandingFeed";
import { listOpenCases } from "@/lib/data";

export const instant = false;

export const metadata: Metadata = {
  title: "導師",
  description: "瀏覽推薦導師檔案。",
};

export default async function TutorsPage() {
  const cases = await listOpenCases("tutor");
  return <LandingFeed kind="tutor" cases={cases} />;
}
