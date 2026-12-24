import type { Metadata } from "next";
import { CaseDetailLoader } from "@/components/CaseDetailLoader";
import { getPublicCase } from "@/lib/data";

type Props = { params: Promise<{ number: string }> };

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { number } = await params;
  const title = number.toUpperCase();
  const caseRecord = await getPublicCase(title);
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
  const caseRecord = await getPublicCase(title);
  return <CaseDetailLoader number={title} initial={caseRecord} />;
}
