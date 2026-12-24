import type { Metadata } from "next";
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

export default async function HomePage() {
  const cases = await listOpenCases("student");
  return <LandingFeed kind="student" cases={cases} />;
}
