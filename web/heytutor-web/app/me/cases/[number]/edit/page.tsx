export const instant = false;

import { notFound } from "next/navigation";
import { CaseFormWizard } from "@/components/CaseFormWizard";
import { getCaseByNumber } from "@/lib/sample-data";

export default async function EditCasePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const record = getCaseByNumber(number.toUpperCase());
  if (!record) notFound();
  return <CaseFormWizard kind={record.kind} initial={record} editMode />;
}
