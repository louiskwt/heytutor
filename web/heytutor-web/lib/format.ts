import type { CaseRecord } from "./types";

export function caseNumber(caseId: number, kind: CaseRecord["kind"]): string {
  return `${kind === "student" ? "S" : "T"}${caseId}`;
}

export function parseCaseNumber(raw: string): { kind: CaseRecord["kind"]; id: number } | null {
  const trimmed = raw.trim().toUpperCase();
  const match = trimmed.match(/^(S|T)?(\d+)$/);
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isFinite(id)) return null;
  const kind = match[1] === "T" ? "tutor" : match[1] === "S" ? "student" : null;
  return { kind: kind ?? "student", id };
}

export function formatChoices(values: readonly string[]): string {
  return values.join("、");
}

export function formatFee(min: number, max: number): string {
  if (min === max) return `$${min} /每小時`;
  return `$${min} - ${max} /每小時`;
}

export function formatSchedule(caseRecord: CaseRecord): string {
  const hours = formatHours(caseRecord.minutesPerLesson);
  return `每星期${caseRecord.lessonsPerWeek}堂 ｜${hours}每堂`;
}

function formatHours(minutes: number): string {
  if (minutes % 60 === 0) return `${minutes / 60}小時`;
  const value = minutes / 60;
  const rendered = value.toFixed(1).replace(/\.0$/, "");
  return `${rendered}小時`;
}

export function formatSubjects(
  subjects: CaseRecord["subjects"],
  max = 3,
): { display: string; extra: number } {
  const labels = subjects.map((s) => (s.note ? `${s.subject}(${s.note})` : s.subject));
  if (labels.length <= max) return { display: labels.join("、"), extra: 0 };
  return {
    display: labels.slice(0, max).join("、"),
    extra: labels.length - max,
  };
}

export function formatTeachGrades(caseRecord: CaseRecord): string {
  if (!caseRecord.teachGradeMin || !caseRecord.teachGradeMax) return "";
  if (caseRecord.teachGradeMin === caseRecord.teachGradeMax) {
    return caseRecord.teachGradeMin;
  }
  return `${caseRecord.teachGradeMin}至${caseRecord.teachGradeMax}`;
}

export function formatLanguages(languages: string[]): string {
  if (languages.length === 0) return "";
  if (languages.length === 1) return `${languages[0]}授課`;
  if (languages.length === 2) return `${languages[0]}及${languages[1]}授課`;
  return `${languages.slice(0, -1).join("、")}及${languages[languages.length - 1]}授課`;
}

export function formatRemarks(caseRecord: CaseRecord): string {
  const parts: string[] = [];
  if (caseRecord.startWithinDays) {
    const template =
      caseRecord.kind === "student"
        ? `期望最快上課時間:${caseRecord.startWithinDays}天內`
        : `最快可以上堂時間:${caseRecord.startWithinDays}天內`;
    parts.push(template);
  }
  if (caseRecord.languages.length > 0) {
    parts.push(formatLanguages(caseRecord.languages));
  }
  if (caseRecord.kind === "student" && caseRecord.noVideo) {
    parts.push("不接受視像");
  }
  if (caseRecord.kind === "tutor" && caseRecord.freeTrial) {
    parts.push("免費試堂");
  }
  if (caseRecord.remarks) parts.push(caseRecord.remarks);
  return parts.join("，");
}

export function studentIdentity(caseRecord: CaseRecord): string {
  return `${caseRecord.grade ?? ""}｜${caseRecord.gender}`;
}

export function tutorIdentity(caseRecord: CaseRecord): string {
  const name = caseRecord.tutorName ?? "導師";
  return `${name}｜${caseRecord.education ?? ""}`;
}