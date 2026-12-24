import { caseNumber } from "./format";
import { getAllCases, getCaseByNumber } from "./sample-data";
import type { CaseRecord } from "./types";

export function listingKey(caseRecord: Pick<CaseRecord, "id" | "kind">): string {
  return caseNumber(caseRecord.id, caseRecord.kind);
}

export function mergeCatalog(
  sample: CaseRecord[],
  ownCases: CaseRecord[],
): CaseRecord[] {
  const merged = new Map<string, CaseRecord>();
  for (const item of sample) merged.set(listingKey(item), item);
  for (const item of ownCases) merged.set(listingKey(item), item);
  return [...merged.values()];
}

export function resolveCase(
  number: string,
  ownCases: CaseRecord[],
): CaseRecord | undefined {
  const upper = number.trim().toUpperCase();
  const owned = ownCases.find((item) => listingKey(item) === upper);
  if (owned) return owned;
  return getCaseByNumber(upper);
}

export function resolveOpenCases(
  kind: CaseRecord["kind"],
  ownCases: CaseRecord[],
): CaseRecord[] {
  return mergeCatalog(getAllCases(), ownCases).filter(
    (item) => item.kind === kind && item.status === "open",
  );
}

export function resolveAllCases(ownCases: CaseRecord[]): CaseRecord[] {
  return mergeCatalog(getAllCases(), ownCases);
}
