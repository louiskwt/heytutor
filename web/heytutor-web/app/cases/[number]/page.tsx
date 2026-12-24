import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseDetailView } from "@/components/CaseDetailView";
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
  const caseRecord = getCaseByNumber(number.toUpperCase());
  if (!caseRecord) return { title: "找不到個案" };
  const title = number.toUpperCase();
  return {
    title,
    description: caseRecord.selfIntro.slice(0, 120),
    robots: caseRecord.kind === "student" ? { index: false, follow: false } : undefined,
  };
}

export default async function CasePage({ params }: Props) {
  const { number } = await params;
  const caseRecord = getCaseByNumber(number.toUpperCase());
  if (!caseRecord) notFound();
  return <CaseDetailView caseRecord={caseRecord} />;
}
