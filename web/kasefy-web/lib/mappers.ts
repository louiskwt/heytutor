import type { CaseRecord, ContactInfo } from "./types";

export type ProfileRow = {
  id: number;
  phone: string | null;
  phone_is_whatsapp: boolean | null;
  wechat: string | null;
  tutor_photo_path: string | null;
  premium_until: string | null;
  is_banned: boolean;
};

export function photoUrl(path: string | null | undefined) {
  if (!path) return undefined;
  if (path.startsWith("http") || path.startsWith("/")) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/avatars/${path}`;
}

export function toContact(profile: ProfileRow | null): ContactInfo | undefined {
  if (!profile?.phone || profile.phone_is_whatsapp === null) return undefined;
  return {
    phone: profile.phone,
    phoneIsWhatsapp: profile.phone_is_whatsapp,
    wechat: profile.wechat ?? undefined,
  };
}

export function toCaseRecord(payload: Record<string, unknown>): CaseRecord {
  return {
    id: Number(payload.id),
    kind: payload.kind as CaseRecord["kind"],
    status: payload.status as CaseRecord["status"],
    gender: payload.gender as CaseRecord["gender"],
    subjects: (payload.subjects as CaseRecord["subjects"]) ?? [],
    feeMin: Number(payload.feeMin),
    feeMax: Number(payload.feeMax),
    modes: (payload.modes as CaseRecord["modes"]) ?? [],
    areas: (payload.areas as CaseRecord["areas"]) ?? [],
    detailLocation: String(payload.detailLocation ?? ""),
    lessonsPerWeek: Number(payload.lessonsPerWeek),
    minutesPerLesson: Number(payload.minutesPerLesson),
    availability: payload.availability as CaseRecord["availability"],
    languages: (payload.languages as CaseRecord["languages"]) ?? [],
    startWithinDays: payload.startWithinDays ? Number(payload.startWithinDays) : undefined,
    remarks: (payload.remarks as string | undefined) ?? undefined,
    grade: payload.grade as CaseRecord["grade"],
    education: payload.education as CaseRecord["education"],
    teachGradeMin: payload.teachGradeMin as CaseRecord["teachGradeMin"],
    teachGradeMax: payload.teachGradeMax as CaseRecord["teachGradeMax"],
    noVideo: Boolean(payload.noVideo),
    freeTrial: Boolean(payload.freeTrial),
    selfIntro: String(payload.selfIntro ?? ""),
    tutorName: (payload.tutorName as string | undefined) ?? undefined,
    tutorPhoto: photoUrl(payload.tutorPhoto as string | undefined),
    examResults: (payload.examResults as string | undefined) ?? undefined,
    viewCount: payload.viewCount === undefined ? undefined : Number(payload.viewCount),
    lifetimeMatchCount:
      payload.lifetimeMatchCount === undefined ? undefined : Number(payload.lifetimeMatchCount),
    createdAt: String(payload.createdAt ?? ""),
  };
}

export function casePayload(record: Partial<CaseRecord> & { kind: CaseRecord["kind"] }) {
  return {
    kind: record.kind,
    gender: record.gender,
    grade: record.grade,
    education: record.education,
    teachGradeMin: record.teachGradeMin,
    teachGradeMax: record.teachGradeMax,
    tutorName: record.tutorName,
    examResults: record.examResults,
    subjects: record.subjects,
    feeMin: record.feeMin,
    feeMax: record.feeMax,
    modes: record.modes,
    areas: record.areas,
    detailLocation: record.detailLocation,
    lessonsPerWeek: record.lessonsPerWeek,
    minutesPerLesson: record.minutesPerLesson,
    availability: record.availability,
    languages: record.languages ?? [],
    startWithinDays: record.startWithinDays,
    noVideo: record.noVideo ?? false,
    freeTrial: record.freeTrial ?? false,
    remarks: record.remarks,
    selfIntro: record.selfIntro,
  };
}

export function rpcErrorMessage(error: { message?: string } | null) {
  const raw = error?.message ?? "";
  const code = raw.replace(/^.*?:\s*/, "").trim();
  return code || "操作失敗，請稍後再試。";
}
