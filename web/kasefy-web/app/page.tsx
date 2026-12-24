import type { Metadata } from "next";
import { LandingFeed } from "@/components/LandingFeed";
import { getOpenCases } from "@/lib/sample-data";
import { COPY } from "@/lib/texts";

export const metadata: Metadata = {
  title: {
    absolute: `${COPY.brand} — ${COPY.tagline}`,
  },
  description: `${COPY.tagline}。瀏覽學生個案，向合適的補習需求提出配對。`,
};

export default function HomePage() {
  const cases = getOpenCases("student");
  return <LandingFeed kind="student" cases={cases} />;
}
