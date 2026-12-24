import { z } from "zod";
import {
  AREAS,
  EDUCATIONS,
  GENDERS,
  GRADES,
  LANGUAGES,
  MODES,
  SUBJECTS,
  WEEKDAYS,
} from "./choices";
import { containsContact } from "./validation";

const subjectSchema = z.object({
  subject: z.enum(SUBJECTS),
  note: z.string().max(32).optional(),
});

const contactFreeText = z
  .string()
  .max(500)
  .refine((v) => !containsContact(v), { message: "contact_in_text" });

const remarksSchema = z
  .string()
  .max(200)
  .optional()
  .refine((v) => !v || !containsContact(v), { message: "contact_in_text" });

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "請輸入有效時間。");

const dayWindowSchema = z
  .object({
    day: z.enum(WEEKDAYS),
    start: z.union([timeSchema, z.literal("")]).optional(),
    end: z.union([timeSchema, z.literal("")]).optional(),
  })
  .refine(
    (slot) => {
      const start = slot.start || undefined;
      const end = slot.end || undefined;
      if (!start && !end) return true;
      return Boolean(start && end);
    },
    { message: "請同時填寫開始和結束時間，或兩者都留空。", path: ["end"] },
  )
  .refine(
    (slot) => {
      if (!slot.start || !slot.end) return true;
      return slot.start < slot.end;
    },
    { message: "結束時間必須晚於開始時間。", path: ["end"] },
  );

export const availabilitySchema = z
  .object({
    flexible: z.boolean(),
    days: z.array(dayWindowSchema),
  })
  .refine((value) => !(value.flexible && value.days.length > 0), {
    message: "彈性安排不能同時選擇指定日子。",
    path: ["days"],
  })
  .optional();

const sharedCaseFields = {
  gender: z.enum(GENDERS),
  subjects: z.array(subjectSchema).min(1, "no_subjects"),
  feeMin: z.coerce.number().int().positive("請輸入有效時薪。"),
  feeMax: z.coerce.number().int().positive("請輸入有效時薪。"),
  modes: z.array(z.enum(MODES)).min(1, "請至少選擇一個模式。"),
  areas: z.array(z.enum(AREAS)).min(1, "請至少選擇一個地區。"),
  detailLocation: z
    .string()
    .min(1, "請填寫大概位置。")
    .max(80, "大概位置不可超過 80 字。")
    .refine((v) => !containsContact(v), { message: "contact_in_text" }),
  lessonsPerWeek: z.coerce.number().int().positive("請輸入每星期堂數。"),
  minutesPerLesson: z.coerce.number().int().positive("請輸入每堂分鐘。"),
  availability: availabilitySchema,
  languages: z.array(z.enum(LANGUAGES)).optional(),
  startWithinDays: z.coerce.number().int().positive().optional(),
  remarks: remarksSchema,
  selfIntro: contactFreeText.min(20, "請填寫自我介紹。"),
};

export const studentCaseSchema = z
  .object({
    ...sharedCaseFields,
    grade: z.enum(GRADES),
    noVideo: z.boolean().default(false),
  })
  .refine((d) => d.feeMin <= d.feeMax, { message: "invalid_fee", path: ["feeMax"] });

export const tutorCaseSchema = z
  .object({
    ...sharedCaseFields,
    tutorName: z.string().min(1, "請填寫姓名。").max(32, "姓名不可超過 32 字。"),
    education: z.enum(EDUCATIONS),
    teachGradeMin: z.enum(GRADES),
    teachGradeMax: z.enum(GRADES),
    freeTrial: z.boolean().default(false),
    examResults: z.string().max(120).optional(),
  })
  .refine((d) => d.feeMin <= d.feeMax, { message: "invalid_fee", path: ["feeMax"] })
  .refine(
    (d) => GRADES.indexOf(d.teachGradeMin) <= GRADES.indexOf(d.teachGradeMax),
    { message: "任教年級範圍無效。", path: ["teachGradeMax"] },
  );

export const contactSchema = z.object({
  phone: z.string().min(8, "請輸入有效電話號碼。"),
  phoneIsWhatsapp: z.boolean(),
  wechat: z.string().max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().email("請輸入有效電郵。"),
  password: z.string().min(8, "密碼至少需要 8 個字元。"),
});

export type StudentCaseFormValues = z.infer<typeof studentCaseSchema>;
export type TutorCaseFormValues = z.infer<typeof tutorCaseSchema>;