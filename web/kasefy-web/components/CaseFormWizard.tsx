"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  AREAS,
  EDUCATIONS,
  GENDERS,
  GRADES,
  LANGUAGES,
  MODES,
  SUBJECTS,
} from "@/lib/choices";
import { casePayload, rpcErrorMessage } from "@/lib/mappers";
import {
  studentCaseSchema,
  tutorCaseSchema,
  type StudentCaseFormValues,
  type TutorCaseFormValues,
} from "@/lib/schemas";
import { useSession } from "@/lib/session";
import { createClient } from "@/utils/supabase/client";
import { ERROR_CODES } from "@/lib/texts";
import type { CaseRecord } from "@/lib/types";
import { AvailabilityPicker } from "./AvailabilityPicker";
import { CaseCardContent } from "./CaseCardContent";
import { CaseProfileSummary } from "./CaseProfileSummary";
import { Button, Chip, FieldLabel, TextArea, TextInput } from "./ui";

const studentSteps = ["學生與科目", "地點與時間", "預算與需要", "確認刊登"];
const tutorSteps = ["導師與科目", "地點與時間", "收費與介紹", "確認刊登"];

export function CaseFormWizard({
  kind,
  initial,
  editMode,
}: {
  kind: "student" | "tutor";
  initial?: CaseRecord;
  editMode?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const published = !editMode && searchParams.get("done") === "1";
  const { user, loading } = useSession();
  const loggedIn = Boolean(user);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const steps = kind === "student" ? studentSteps : tutorSteps;
  const [step, setStep] = useState(0);
  const [returnToReview, setReturnToReview] = useState(false);

  const studentForm = useForm<StudentCaseFormValues>({
    resolver: zodResolver(studentCaseSchema) as never,
    defaultValues: initialDefaultsStudent(initial),
  });
  const tutorForm = useForm<TutorCaseFormValues>({
    resolver: zodResolver(tutorCaseSchema) as never,
    defaultValues: initialDefaultsTutor(initial),
  });
  const studentValues = useWatch({ control: studentForm.control });
  const tutorValues = useWatch({ control: tutorForm.control });

  useEffect(() => {
    if (loading || loggedIn) return;
    const editPath = initial
      ? `/me/cases/${kind === "student" ? "S" : "T"}${initial.id}/edit`
      : `/publish/${kind}`;
    router.push(`/login?return=${encodeURIComponent(editPath)}`);
  }, [loading, loggedIn, kind, router, initial]);

  if (loading || !loggedIn) {
    return <p className="px-4 py-6 text-sm text-ink-muted">請先登入…</p>;
  }

  if (published) {
    return (
      <div className="mx-auto max-w-lg space-y-6 px-4 py-12 text-center">
        <h1 className="text-2xl font-semibold text-teal-ink">已成功刊登</h1>
        <p className="text-ink-muted">你可以在「我的」管理個案，或返回主頁繼續瀏覽。</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/me">
            <Button type="button" className="w-full sm:w-auto">
              前往我的
            </Button>
          </Link>
          <Link href={kind === "student" ? "/" : "/tutors"}>
            <Button type="button" variant="secondary" className="w-full sm:w-auto">
              返回主頁
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  async function goNext() {
    const valid = await validateStep(kind, step, studentForm, tutorForm);
    if (!valid) {
      focusFirstError();
      return;
    }
    if (returnToReview) {
      setReturnToReview(false);
      setStep(steps.length - 1);
      return;
    }
    setStep((s) => s + 1);
  }

  function editSection(nextStep: number) {
    setReturnToReview(true);
    setStep(nextStep);
  }

  async function publish() {
    const valid =
      kind === "student" ? await studentForm.trigger() : await tutorForm.trigger();
    if (!valid) {
      const errors = kind === "student" ? studentForm.formState.errors : tutorForm.formState.errors;
      const first = firstErrorField(errors);
      if (!editMode && first) setStep(stepForField(kind, first));
      requestAnimationFrame(() => focusFirstError());
      return;
    }
    const supabase = createClient();
    const payload =
      kind === "student"
        ? casePayload({ ...toStudentRecord(studentForm.getValues(), initial), kind: "student" })
        : casePayload({ ...toTutorRecord(tutorForm.getValues(), initial), kind: "tutor" });
    const result =
      editMode && initial
        ? await supabase.rpc("edit_case", {
            p_number: `${kind === "student" ? "S" : "T"}${initial.id}`,
            p_payload: payload,
          })
        : await supabase.rpc("create_case", { p_payload: payload });
    if (result.error) {
      setSubmitError(rpcErrorMessage(result.error));
      return;
    }
    router.push(editMode ? "/me" : `/publish/${kind}?done=1`);
  }

  const reviewRecord =
    kind === "student"
      ? toStudentRecord(studentValues as StudentCaseFormValues, initial ?? { id: 900 })
      : toTutorRecord(tutorValues as TutorCaseFormValues, initial ?? { id: 900 });

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold text-ink">{editMode ? "修改個案" : "刊登個案"}</h1>
        {editMode && (
          <p className="mt-1 text-sm text-ink-muted">修改後請確認公開資料。</p>
        )}
      </header>

      {!editMode && <StepProgress steps={steps} current={step} />}

      {(editMode || step < steps.length - 1) &&
        (kind === "student" ? (
          <StudentFields form={studentForm} step={editMode ? 99 : step} />
        ) : (
          <TutorFields form={tutorForm} step={editMode ? 99 : step} />
        ))}

      {(editMode || step === steps.length - 1) && (
        <ReviewPanel
          caseRecord={reviewRecord}
          steps={steps}
          onEdit={editMode ? undefined : editSection}
        />
      )}

      {submitError && <p className="text-sm text-danger">{submitError}</p>}

      <div className="flex gap-2 pb-8">
        {!editMode && step > 0 && (
          <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)}>
            上一步
          </Button>
        )}
        {!editMode && step < steps.length - 1 && (
          <Button type="button" className="ml-auto" onClick={goNext}>
            {returnToReview ? "返回確認" : "下一步"}
          </Button>
        )}
        {(editMode || step === steps.length - 1) && (
          <Button type="button" variant="match" className="ml-auto" onClick={publish}>
            {editMode ? "儲存" : "確認刊登"}
          </Button>
        )}
      </div>
    </div>
  );
}

function ReviewPanel({
  caseRecord,
  steps,
  onEdit,
}: {
  caseRecord: CaseRecord;
  steps: string[];
  onEdit?: (step: number) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {onEdit &&
          steps.slice(0, 3).map((label, index) => (
            <Button
              key={label}
              type="button"
              variant="secondary"
              onClick={() => onEdit(index)}
            >
              修改{label}
            </Button>
          ))}
      </div>
      <div className="rounded-xl border border-border bg-surface p-2">
        <p className="mb-2 px-2 pt-2 text-xs text-ink-muted">卡片預覽</p>
        <CaseCardContent caseRecord={caseRecord} />
      </div>
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="mb-4 text-xs text-ink-muted">個案頁預覽</p>
        <CaseProfileSummary caseRecord={caseRecord} heading="h2" />
      </div>
    </div>
  );
}

function StepProgress({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="刊登進度">
      {steps.map((label, index) => {
        const active = index === current;
        const done = index < current;
        return (
          <li key={label} className="min-w-0">
            <div
              className={`h-1 rounded-full ${active || done ? "bg-blue" : "bg-track"}`}
              aria-hidden
            />
            <p
              className={`mt-2 truncate text-xs ${active ? "font-semibold text-ink" : "text-ink-muted"}`}
              aria-current={active ? "step" : undefined}
            >
              {label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function StudentFields({
  form,
  step,
}: {
  form: ReturnType<typeof useForm<StudentCaseFormValues>>;
  step: number;
}) {
  const subjects = form.watch("subjects") ?? [];
  const err = (name: keyof StudentCaseFormValues) => {
    const error = form.formState.errors[name];
    const message =
      error?.message ??
      (error && typeof error === "object" && "root" in error
        ? (error as { root?: { message?: string } }).root?.message
        : undefined);
    if (!message) {
      if (name === "availability" && error) return "請檢查可上課時間。";
      return null;
    }
    return ERROR_CODES[String(message)] ?? String(message);
  };
  const show = (n: number) => step === 99 || step === n;
  return (
    <div className="space-y-6">
      {show(0) && (
        <section className="space-y-4">
          {step === 99 && <h2 className="text-base font-semibold text-ink">學生與科目</h2>}
          <FieldLabel required>科目</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => {
              const active = subjects.some((x) => x.subject === s);
              return (
                <Chip
                  key={s}
                  active={active}
                  onClick={() => {
                    if (active) form.setValue("subjects", subjects.filter((x) => x.subject !== s));
                    else form.setValue("subjects", [...subjects, { subject: s }]);
                  }}
                >
                  {s}
                </Chip>
              );
            })}
          </div>
          {err("subjects") && <p className="text-sm text-danger">{err("subjects")}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required>年級</FieldLabel>
              <SelectRow value={form.watch("grade")} options={GRADES} onChange={(v) => form.setValue("grade", v as never)} />
            </div>
            <div>
              <FieldLabel required>性別</FieldLabel>
              <SelectRow value={form.watch("gender")} options={GENDERS} onChange={(v) => form.setValue("gender", v as never)} />
            </div>
          </div>
        </section>
      )}
      {show(1) && (
        <section className="space-y-4">
          {step === 99 && <h2 className="text-base font-semibold text-ink">地點與時間</h2>}
          <FieldLabel required>模式</FieldLabel>
          <MultiChoice
            values={form.watch("modes") ?? []}
            options={MODES}
            onChange={(next) => form.setValue("modes", next as never)}
          />
          {err("modes") && <p className="text-sm text-danger">{err("modes")}</p>}
          <FieldLabel required>地區</FieldLabel>
          <MultiChoice
            values={form.watch("areas") ?? []}
            options={AREAS}
            onChange={(next) => form.setValue("areas", next as never)}
          />
          {err("areas") && <p className="text-sm text-danger">{err("areas")}</p>}
          <div>
            <FieldLabel required htmlFor="student-location">大概位置</FieldLabel>
            <TextInput id="student-location" {...form.register("detailLocation")} />
            <p className="mt-1.5 text-sm text-ink-muted">
              請填寫屋苑、地區或附近地標，不要填寫完整地址。
            </p>
            {err("detailLocation") && <p className="text-sm text-danger">{err("detailLocation")}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required htmlFor="student-lessons">每星期堂數</FieldLabel>
              <TextInput id="student-lessons" type="number" {...form.register("lessonsPerWeek")} />
            </div>
            <div>
              <FieldLabel required htmlFor="student-minutes">每堂分鐘</FieldLabel>
              <TextInput id="student-minutes" type="number" {...form.register("minutesPerLesson")} />
            </div>
          </div>
          <AvailabilityPicker
            value={form.watch("availability")}
            onChange={(next) => form.setValue("availability", next, { shouldValidate: true })}
            error={err("availability")}
          />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("noVideo")} /> 不接受視像
          </label>
        </section>
      )}
      {show(2) && (
        <section className="space-y-4">
          {step === 99 && <h2 className="text-base font-semibold text-ink">預算與需要</h2>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required htmlFor="student-fee-min">最低時薪</FieldLabel>
              <TextInput id="student-fee-min" type="number" {...form.register("feeMin")} />
            </div>
            <div>
              <FieldLabel required htmlFor="student-fee-max">最高時薪</FieldLabel>
              <TextInput id="student-fee-max" type="number" {...form.register("feeMax")} />
            </div>
          </div>
          {err("feeMax") && <p className="text-sm text-danger">{err("feeMax")}</p>}
          <FieldLabel optional>授課語言</FieldLabel>
          <MultiChoice
            values={form.watch("languages") ?? []}
            options={LANGUAGES}
            onChange={(next) => form.setValue("languages", next as never)}
          />
          <div>
            <FieldLabel required htmlFor="student-intro">自我介紹</FieldLabel>
            <TextArea id="student-intro" {...form.register("selfIntro")} rows={5} />
            {err("selfIntro") && <p className="text-sm text-danger">{err("selfIntro")}</p>}
          </div>
          <div>
            <FieldLabel htmlFor="student-remarks" optional>
              備註
            </FieldLabel>
            <TextArea id="student-remarks" {...form.register("remarks")} rows={2} />
            {err("remarks") && <p className="text-sm text-danger">{err("remarks")}</p>}
          </div>
        </section>
      )}
    </div>
  );
}

function TutorFields({
  form,
  step,
}: {
  form: ReturnType<typeof useForm<TutorCaseFormValues>>;
  step: number;
}) {
  const subjects = form.watch("subjects") ?? [];
  const err = (name: keyof TutorCaseFormValues) => {
    const error = form.formState.errors[name];
    const message =
      error?.message ??
      (error && typeof error === "object" && "root" in error
        ? (error as { root?: { message?: string } }).root?.message
        : undefined);
    if (!message) {
      if (name === "availability" && error) return "請檢查可上課時間。";
      return null;
    }
    return ERROR_CODES[String(message)] ?? String(message);
  };
  const show = (n: number) => step === 99 || step === n;
  return (
    <div className="space-y-6">
      {show(0) && (
        <section className="space-y-4">
          {step === 99 && <h2 className="text-base font-semibold text-ink">導師與科目</h2>}
          <div>
            <FieldLabel required htmlFor="tutor-name">姓名</FieldLabel>
            <TextInput id="tutor-name" {...form.register("tutorName")} />
            {err("tutorName") && <p className="text-sm text-danger">{err("tutorName")}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required>學歷</FieldLabel>
              <SelectRow value={form.watch("education")} options={EDUCATIONS} onChange={(v) => form.setValue("education", v as never)} />
            </div>
            <div>
              <FieldLabel required>性別</FieldLabel>
              <SelectRow value={form.watch("gender")} options={GENDERS} onChange={(v) => form.setValue("gender", v as never)} />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="tutor-exam" optional>
              公開試成績
            </FieldLabel>
            <TextInput id="tutor-exam" {...form.register("examResults")} />
          </div>
          <FieldLabel required>科目</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => {
              const active = subjects.some((x) => x.subject === s);
              return (
                <Chip key={s} active={active} onClick={() => {
                  if (active) form.setValue("subjects", subjects.filter((x) => x.subject !== s));
                  else form.setValue("subjects", [...subjects, { subject: s }]);
                }}>{s}</Chip>
              );
            })}
          </div>
          {err("subjects") && <p className="text-sm text-danger">{err("subjects")}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required>最低任教年級</FieldLabel>
              <SelectRow value={form.watch("teachGradeMin")} options={GRADES} onChange={(v) => form.setValue("teachGradeMin", v as never)} />
            </div>
            <div>
              <FieldLabel required>最高任教年級</FieldLabel>
              <SelectRow value={form.watch("teachGradeMax")} options={GRADES} onChange={(v) => form.setValue("teachGradeMax", v as never)} />
              {err("teachGradeMax") && <p className="text-sm text-danger">{err("teachGradeMax")}</p>}
            </div>
          </div>
        </section>
      )}
      {show(1) && (
        <section className="space-y-4">
          {step === 99 && <h2 className="text-base font-semibold text-ink">地點與時間</h2>}
          <FieldLabel required>模式</FieldLabel>
          <MultiChoice
            values={form.watch("modes") ?? []}
            options={MODES}
            onChange={(next) => form.setValue("modes", next as never)}
          />
          {err("modes") && <p className="text-sm text-danger">{err("modes")}</p>}
          <FieldLabel required>地區</FieldLabel>
          <MultiChoice
            values={form.watch("areas") ?? []}
            options={AREAS}
            onChange={(next) => form.setValue("areas", next as never)}
          />
          {err("areas") && <p className="text-sm text-danger">{err("areas")}</p>}
          <div>
            <FieldLabel required htmlFor="tutor-location">大概位置</FieldLabel>
            <TextInput id="tutor-location" {...form.register("detailLocation")} />
            <p className="mt-1.5 text-sm text-ink-muted">
              請填寫可上門地區或附近地標，不要填寫完整地址。
            </p>
            {err("detailLocation") && <p className="text-sm text-danger">{err("detailLocation")}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required htmlFor="tutor-lessons">每星期堂數</FieldLabel>
              <TextInput id="tutor-lessons" type="number" {...form.register("lessonsPerWeek")} />
            </div>
            <div>
              <FieldLabel required htmlFor="tutor-minutes">每堂分鐘</FieldLabel>
              <TextInput id="tutor-minutes" type="number" {...form.register("minutesPerLesson")} />
            </div>
          </div>
          <AvailabilityPicker
            value={form.watch("availability")}
            onChange={(next) => form.setValue("availability", next, { shouldValidate: true })}
            error={err("availability")}
          />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("freeTrial")} /> 免費試堂
          </label>
        </section>
      )}
      {show(2) && (
        <section className="space-y-4">
          {step === 99 && <h2 className="text-base font-semibold text-ink">收費與介紹</h2>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required htmlFor="tutor-fee-min">最低時薪</FieldLabel>
              <TextInput id="tutor-fee-min" type="number" {...form.register("feeMin")} />
            </div>
            <div>
              <FieldLabel required htmlFor="tutor-fee-max">最高時薪</FieldLabel>
              <TextInput id="tutor-fee-max" type="number" {...form.register("feeMax")} />
            </div>
          </div>
          {err("feeMax") && <p className="text-sm text-danger">{err("feeMax")}</p>}
          <FieldLabel optional>授課語言</FieldLabel>
          <MultiChoice
            values={form.watch("languages") ?? []}
            options={LANGUAGES}
            onChange={(next) => form.setValue("languages", next as never)}
          />
          <div>
            <FieldLabel required htmlFor="tutor-intro">自我介紹</FieldLabel>
            <TextArea id="tutor-intro" {...form.register("selfIntro")} rows={5} />
            {err("selfIntro") && <p className="text-sm text-danger">{err("selfIntro")}</p>}
          </div>
          <div>
            <FieldLabel htmlFor="tutor-remarks" optional>
              備註
            </FieldLabel>
            <TextArea id="tutor-remarks" {...form.register("remarks")} rows={2} />
          </div>
        </section>
      )}
    </div>
  );
}

function MultiChoice({
  values,
  options,
  onChange,
}: {
  values: string[];
  options: readonly string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = values.includes(option);
        return (
          <Chip
            key={option}
            active={active}
            onClick={() =>
              onChange(active ? values.filter((item) => item !== option) : [...values, option])
            }
          >
            {option}
          </Chip>
        );
      })}
    </div>
  );
}

function SelectRow({
  value,
  options,
  onChange,
}: {
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      className="min-h-11 w-full rounded-lg border border-border bg-surface px-3"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">請選擇</option>
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
}

function initialDefaultsStudent(initial?: CaseRecord): StudentCaseFormValues {
  return {
    subjects: (initial?.subjects ?? [{ subject: "數學" }]) as StudentCaseFormValues["subjects"],
    grade: initial?.grade ?? "中四",
    gender: initial?.gender ?? "女",
    feeMin: initial?.feeMin ?? 200,
    feeMax: initial?.feeMax ?? 250,
    modes: initial?.modes ?? ["上門 1 對 1"],
    areas: initial?.areas ?? ["沙田"],
    detailLocation: initial?.detailLocation ?? "",
    lessonsPerWeek: initial?.lessonsPerWeek ?? 2,
    minutesPerLesson: initial?.minutesPerLesson ?? 90,
    availability: initial?.availability,
    languages: initial?.languages ?? ["粵語"],
    noVideo: initial?.noVideo ?? false,
    selfIntro: initial?.selfIntro ?? "",
    remarks: initial?.remarks,
  };
}

function initialDefaultsTutor(initial?: CaseRecord): TutorCaseFormValues {
  return {
    tutorName: initial?.tutorName ?? "",
    education: initial?.education ?? "大學在讀",
    gender: initial?.gender ?? "女",
    examResults: initial?.examResults,
    subjects: (initial?.subjects ?? [{ subject: "數學" }]) as TutorCaseFormValues["subjects"],
    teachGradeMin: initial?.teachGradeMin ?? "中一",
    teachGradeMax: initial?.teachGradeMax ?? "中六",
    feeMin: initial?.feeMin ?? 220,
    feeMax: initial?.feeMax ?? 260,
    modes: initial?.modes ?? ["視像"],
    areas: initial?.areas ?? ["沙田"],
    detailLocation: initial?.detailLocation ?? "",
    lessonsPerWeek: initial?.lessonsPerWeek ?? 2,
    minutesPerLesson: initial?.minutesPerLesson ?? 60,
    availability: initial?.availability,
    languages: initial?.languages ?? ["粵語"],
    freeTrial: initial?.freeTrial ?? false,
    selfIntro: initial?.selfIntro ?? "",
    remarks: initial?.remarks,
  };
}

function toStudentRecord(
  data: StudentCaseFormValues,
  initial?: Partial<CaseRecord> & { id?: number },
): CaseRecord {
  return {
    id: initial?.id ?? Date.now(),
    kind: "student",
    status: initial?.status ?? "open",
    gender: data.gender,
    grade: data.grade,
    subjects: data.subjects,
    feeMin: Number(data.feeMin),
    feeMax: Number(data.feeMax),
    modes: data.modes,
    areas: data.areas,
    detailLocation: data.detailLocation,
    lessonsPerWeek: Number(data.lessonsPerWeek),
    minutesPerLesson: Number(data.minutesPerLesson),
    availability: normalizeAvailability(data.availability),
    languages: data.languages ?? [],
    startWithinDays: initial?.startWithinDays,
    noVideo: data.noVideo,
    remarks: data.remarks,
    selfIntro: data.selfIntro,
    ownerId: initial?.ownerId,
    createdAt: initial?.createdAt ?? new Date().toISOString().slice(0, 10),
  };
}

const STUDENT_STEP_FIELDS: Array<Array<keyof StudentCaseFormValues>> = [
  ["subjects", "grade", "gender"],
  ["modes", "areas", "detailLocation", "lessonsPerWeek", "minutesPerLesson", "availability", "noVideo"],
  ["feeMin", "feeMax", "languages", "selfIntro", "remarks"],
];

const TUTOR_STEP_FIELDS: Array<Array<keyof TutorCaseFormValues>> = [
  ["tutorName", "education", "gender", "examResults", "subjects", "teachGradeMin", "teachGradeMax"],
  ["modes", "areas", "detailLocation", "lessonsPerWeek", "minutesPerLesson", "availability", "freeTrial"],
  ["feeMin", "feeMax", "languages", "selfIntro", "remarks"],
];

function stepForField(kind: "student" | "tutor", field: string): number {
  const groups = kind === "student" ? STUDENT_STEP_FIELDS : TUTOR_STEP_FIELDS;
  const index = groups.findIndex((fields) => fields.includes(field as never));
  return index === -1 ? 0 : index;
}

function firstErrorField(errors: Record<string, unknown>): string | null {
  const keys = Object.keys(errors);
  return keys[0] ?? null;
}

function focusFirstError() {
  const target = document.querySelector<HTMLElement>(
    "[aria-invalid='true'], .text-danger",
  );
  const field = target?.closest("section")?.querySelector<HTMLElement>(
    "input, select, textarea, button",
  );
  (field ?? target)?.focus();
  target?.scrollIntoView({ block: "center", behavior: "smooth" });
}

async function validateStep(
  kind: "student" | "tutor",
  step: number,
  studentForm: ReturnType<typeof useForm<StudentCaseFormValues>>,
  tutorForm: ReturnType<typeof useForm<TutorCaseFormValues>>,
): Promise<boolean> {
  if (kind === "student") {
    const fields = STUDENT_STEP_FIELDS[step] ?? [];
    const valid = await studentForm.trigger(fields);
    const values = studentForm.getValues();
    if (step === 2 && Number(values.feeMin) > Number(values.feeMax)) {
      studentForm.setError("feeMax", { message: "invalid_fee" });
      return false;
    }
    return valid;
  }
  const fields = TUTOR_STEP_FIELDS[step] ?? [];
  const valid = await tutorForm.trigger(fields);
  const values = tutorForm.getValues();
  if (
    step === 0 &&
    GRADES.indexOf(values.teachGradeMin) > GRADES.indexOf(values.teachGradeMax)
  ) {
    tutorForm.setError("teachGradeMax", { message: "任教年級範圍無效。" });
    return false;
  }
  if (step === 2 && Number(values.feeMin) > Number(values.feeMax)) {
    tutorForm.setError("feeMax", { message: "invalid_fee" });
    return false;
  }
  return valid;
}

function normalizeAvailability(
  availability: StudentCaseFormValues["availability"],
): CaseRecord["availability"] {
  if (!availability) return undefined;
  if (availability.flexible) return { flexible: true, days: [] };
  const days = availability.days.map((slot) => ({
    day: slot.day,
    start: slot.start || undefined,
    end: slot.end || undefined,
  }));
  if (days.length === 0) return undefined;
  return { flexible: false, days };
}

function toTutorRecord(
  data: TutorCaseFormValues,
  initial?: Partial<CaseRecord> & { id?: number },
): CaseRecord {
  return {
    id: initial?.id ?? Date.now(),
    kind: "tutor",
    status: initial?.status ?? "open",
    gender: data.gender,
    tutorName: data.tutorName,
    tutorPhoto: initial?.tutorPhoto,
    education: data.education,
    examResults: data.examResults,
    teachGradeMin: data.teachGradeMin,
    teachGradeMax: data.teachGradeMax,
    subjects: data.subjects,
    feeMin: Number(data.feeMin),
    feeMax: Number(data.feeMax),
    modes: data.modes,
    areas: data.areas,
    detailLocation: data.detailLocation,
    lessonsPerWeek: Number(data.lessonsPerWeek),
    minutesPerLesson: Number(data.minutesPerLesson),
    availability: normalizeAvailability(data.availability),
    languages: data.languages ?? [],
    startWithinDays: initial?.startWithinDays,
    freeTrial: data.freeTrial,
    remarks: data.remarks,
    selfIntro: data.selfIntro,
    ownerId: initial?.ownerId,
    createdAt: initial?.createdAt ?? new Date().toISOString().slice(0, 10),
  };
}
