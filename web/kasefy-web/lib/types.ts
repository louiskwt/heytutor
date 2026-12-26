import type {
  Area,
  Education,
  Gender,
  Grade,
  Language,
  Mode,
  Weekday,
} from "./choices";

export type CaseKind = "student" | "tutor";
export type CaseStatus = "open" | "hidden" | "matched" | "closed" | "removed";

export type SubjectEntry = {
  subject: string;
  note?: string;
};

export type DayWindow = {
  day: Weekday;
  start?: string;
  end?: string;
};

export type WeeklyAvailability = {
  flexible: boolean;
  days: DayWindow[];
};

export type CaseRecord = {
  id: number;
  kind: CaseKind;
  status: CaseStatus;
  gender: Gender;
  subjects: SubjectEntry[];
  feeMin: number;
  feeMax: number;
  modes: Mode[];
  areas: Area[];
  detailLocation: string;
  lessonsPerWeek: number;
  minutesPerLesson: number;
  availability?: WeeklyAvailability;
  languages: Language[];
  ownerId?: string;
  startWithinDays?: number;
  remarks?: string;
  grade?: Grade;
  education?: Education;
  teachGradeMin?: Grade;
  teachGradeMax?: Grade;
  noVideo?: boolean;
  freeTrial?: boolean;
  selfIntro: string;
  tutorName?: string;
  tutorPhoto?: string;
  examResults?: string;
  viewCount?: number;
  lifetimeMatchCount?: number;
  createdAt: string;
};

export type ContactInfo = {
  phone: string;
  phoneIsWhatsapp: boolean;
  wechat?: string;
};

export type MockUser = {
  email: string;
  contact?: ContactInfo;
  telegramLinked: boolean;
  isPremium: boolean;
  ownCaseIds: number[];
};

export type ApplicationStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "missed"
  | "withdrawn";

export type ApplicationRecord = {
  id: number;
  applicantCaseId: number;
  targetCaseId: number;
  direction: "sent" | "received";
  status: ApplicationStatus;
  expiresAt: string;
  createdAt: string;
};

export type MatchRecord = {
  id: number;
  studentCaseId: number;
  tutorCaseId: number;
  contactLine: string;
  createdAt: string;
};

export type LandingFilters = {
  subjects: string[];
  areas: string[];
  modes: string[];
};