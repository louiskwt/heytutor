import { parseCaseNumber } from "./format";
import type { CaseRecord, LandingFilters } from "./types";

export function filterCases(
  cases: CaseRecord[],
  query: string,
  filters: LandingFilters,
): CaseRecord[] {
  const q = query.trim().toLowerCase();
  return cases.filter((item) => {
    if (filters.subjects.length > 0) {
      const hit = item.subjects.some((s) => filters.subjects.includes(s.subject));
      if (!hit) return false;
    }
    if (filters.areas.length > 0 && !item.areas.some((area) => filters.areas.includes(area)))
      return false;
    if (filters.modes.length > 0 && !item.modes.some((mode) => filters.modes.includes(mode)))
      return false;
    if (!q) return true;
    const parsed = parseCaseNumber(q);
    if (parsed) {
      return item.id === parsed.id && item.kind === parsed.kind;
    }
    if (/^\d+$/.test(q)) {
      const id = Number(q);
      return item.id === id;
    }
    const haystack = [
      item.tutorName,
      item.grade,
      item.education,
      ...item.areas,
      ...item.modes,
      item.detailLocation,
      item.selfIntro,
      item.remarks,
      ...item.subjects.map((s) => `${s.subject} ${s.note ?? ""}`),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}