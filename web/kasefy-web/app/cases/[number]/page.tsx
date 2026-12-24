import type { Metadata } from "next";
import { CaseDetailLoader } from "@/components/CaseDetailLoader";
import { getAllCases, getCaseByNumber } from "@/lib/sample-data";
import { caseNumber } from "@/lib/format";

type Props = { params: Promise<{ number: string }> };

export const instant = false;

export function generateStaticParams() {
  return getAllCases()
    .filter((c) => c.status === "open" || c.status === "hidden")
    .map((c) => ({ number: caseNumber(c.id, c.kind) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { number } = await params;
  const title = number.toUpperCase();
  const caseRecord = getCaseByNumber(title);
  if (!caseRecord) {
    return {
      title,
      description: "Kasefy 個案。詳情只供配對使用。",
      robots: { index: false, follow: false },
    };
  }
  if (caseRecord.kind === "student") {
    return {
      title,
      description: "Kasefy 學生個案。詳情只供配對使用。",
      robots: { index: false, follow: false },
    };
  }
  return {
    title,
    description: caseRecord.selfIntro.slice(0, 120),
  };
}

export default async function CasePage({ params }: Props) {
  const { number } = await params;
  const title = number.toUpperCase();
  const caseRecord = getCaseByNumber(title) ?? null;
  return <CaseDetailLoader number={title} sample={caseRecord} />;
}
