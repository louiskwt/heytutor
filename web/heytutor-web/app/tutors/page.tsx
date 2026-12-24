import type { Metadata } from "next";
import { LandingFeed } from "@/components/LandingFeed";
import { getOpenCases } from "@/lib/sample-data";

export const metadata: Metadata = {
  title: "導師",
  description: "瀏覽推薦導師檔案。",
};

export default function TutorsPage() {
  const cases = getOpenCases("tutor");
  return <LandingFeed kind="tutor" cases={cases} />;
}
