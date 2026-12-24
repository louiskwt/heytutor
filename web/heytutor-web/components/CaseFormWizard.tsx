"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  AREAS,
  EDUCATIONS,
  GENDERS,
  GRADES,
  MODES,
  SUBJECTS,
} from "@/lib/choices";
import { useMockStore } from "@/lib/mock-store";
import {
  studentCaseSchema,
  tutorCaseSchema,
  type StudentCaseFormValues,
  type TutorCaseFormValues,
} from "@/lib/schemas";
import { ERROR_CODES } from "@/lib/texts";
import type { CaseRecord } from "@/lib/types";
import { CaseCardContent } from "./CaseCardContent";
import { Button, Chip, FieldLabel, TextArea, TextInput } from "./ui";

const studentSteps = ["科目", "學費與地點", "安排", "介紹", "預覽"];
const tutorSteps = ["檔案", "科目與學費", "安排", "介紹", "預覽"];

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
  const { addOwnCase, updateOwnCase, loggedIn } = useMockStore();
  const steps = kind === "student" ? studentSteps : tutorSteps;
  const [step, setStep] = useState(0);

  const studentForm = useForm<StudentCaseFormValues>({
    resolver: zodResolver(studentCaseSchema) as never,
    defaultValues: initialDefaultsStudent(initial),
  });
  const tutorForm = useForm<TutorCaseFormValues>({
    resolver: zodResolver(tutorCaseSchema) as never,
    defaultValues: initialDefaultsTutor(initial),
  });

  useEffect(() => {
    if (!loggedIn) router.push(`/login?return=/publish/${kind}`);
  }, [loggedIn, kind, router]);

  if (!loggedIn) {
    return <p className="px-4 py-6 text-sm text-ink-muted">請先登入…</p>;
  }

  if (published) {
    return (
      <div className="mx-auto max-w-lg space-y-6 px-4 py-12 text-center">
        <h1 className="text-2xl font-semibold">已成功刊登</h1>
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

  async function publish() {
    if (kind === "student") {
      const valid = await studentForm.trigger();
      if (!valid) return;
      const data = studentForm.getValues();
      const record = toStudentRecord(data, initial?.id);
      if (editMode && initial) updateOwnCase(record);
      else addOwnCase(record);
    } else {
      const valid = await tutorForm.trigger();
      if (!valid) return;
      const data = tutorForm.getValues();
      const record = toTutorRecord(data, initial?.id);
      if (editMode && initial) updateOwnCase(record);
      else addOwnCase(record);
    }
    router.push(editMode ? "/me" : `/publish/${kind}?done=1`);
  }

  return (
    <Panel className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold">{editMode ? "修改個案" : "刊登個案"}</h1>
        {!editMode && (
          <p className="mt-1 text-sm text-ink-muted">
            步驟 {step + 1}／{steps.length}：{steps[step]}
          </p>
        )}
      </header>

      {kind === "student" ? (
        <StudentFields form={studentForm} step={editMode ? 99 : step} />
      ) : (
        <TutorFields form={tutorForm} step={editMode ? 99 : step} />
      )}

      {step === steps.length - 1 && (
        <PreviewBox className="rounded-xl border border-border bg-surface p-2">
          <p className="mb-2 px-2 pt-2 text-xs text-ink-muted">卡片預覽</p>
          <CaseCardContent
            caseRecord={
              kind === "student"
                ? toStudentRecord(studentForm.getValues(), initial?.id ?? 900)
                : toTutorRecord(tutorForm.getValues(), initial?.id ?? 900)
            }
          />
        </PreviewBox>
      )}

      <ActionsRow className="flex gap-2 pb-8">
        {!editMode && step > 0 && (
          <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)}>
            上一步
          </Button>
        )}
        {!editMode && step < steps.length - 1 && (
          <Button type="button" className="ml-auto" onClick={() => setStep((s) => s + 1)}>
            下一步
          </Button>
        )}
        {(editMode || step === steps.length - 1) && (
          <Button type="button" variant="match" className="ml-auto" onClick={publish}>
            {editMode ? "儲存" : "確認刊登"}
          </Button>
        )}
      </ActionsRow>
    </Panel>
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
    const message = form.formState.errors[name]?.message;
    if (!message) return null;
    return ERROR_CODES[String(message)] ?? String(message);
  };
  const show = (n: number) => step === 99 || step === n;
  return (
    <div className="space-y-4">
      {show(0) && (
        <>
          <FieldLabel>科目</FieldLabel>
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
          <FieldLabel>年級</FieldLabel>
          <SelectRow value={form.watch("grade")} options={GRADES} onChange={(v) => form.setValue("grade", v as never)} />
          <FieldLabel>性別</FieldLabel>
          <SelectRow value={form.watch("gender")} options={GENDERS} onChange={(v) => form.setValue("gender", v as never)} />
        </>
      )}
      {show(1) && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>最低時薪</FieldLabel>
              <TextInput type="number" {...form.register("feeMin")} />
            </div>
            <div>
              <FieldLabel>最高時薪</FieldLabel>
              <TextInput type="number" {...form.register("feeMax")} />
            </div>
          </div>
          {err("feeMax") && <p className="text-sm text-danger">{err("feeMax")}</p>}
          <FieldLabel>模式</FieldLabel>
          <MultiChoice
            values={form.watch("modes") ?? []}
            options={MODES}
            onChange={(next) => form.setValue("modes", next as never)}
          />
          {err("modes") && <p className="text-sm text-danger">{err("modes")}</p>}
          <FieldLabel>地區</FieldLabel>
          <MultiChoice
            values={form.watch("areas") ?? []}
            options={AREAS}
            onChange={(next) => form.setValue("areas", next as never)}
          />
          {err("areas") && <p className="text-sm text-danger">{err("areas")}</p>}
          <FieldLabel>詳細地點</FieldLabel>
          <TextInput {...form.register("detailLocation")} />
        </>
      )}
      {show(2) && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>每星期堂數</FieldLabel>
              <TextInput type="number" {...form.register("lessonsPerWeek")} />
            </div>
            <div>
              <FieldLabel>每堂分鐘</FieldLabel>
              <TextInput type="number" {...form.register("minutesPerLesson")} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("noVideo")} /> 不接受視像
          </label>
        </>
      )}
      {show(3) && (
        <>
          <FieldLabel>自我介紹</FieldLabel>
          <TextArea {...form.register("selfIntro")} rows={5} />
          <FieldLabel>備註（選填）</FieldLabel>
          <TextArea {...form.register("remarks")} rows={2} />
        </>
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
    const message = form.formState.errors[name]?.message;
    if (!message) return null;
    return ERROR_CODES[String(message)] ?? String(message);
  };
  const show = (n: number) => step === 99 || step === n;
  return (
    <div className="space-y-4">
      {show(0) && (
        <>
          <FieldLabel>姓名</FieldLabel>
          <TextInput {...form.register("tutorName")} />
          <FieldLabel>學歷</FieldLabel>
          <SelectRow value={form.watch("education")} options={EDUCATIONS} onChange={(v) => form.setValue("education", v as never)} />
          <FieldLabel>性別</FieldLabel>
          <SelectRow value={form.watch("gender")} options={GENDERS} onChange={(v) => form.setValue("gender", v as never)} />
          <FieldLabel>公開試成績（選填）</FieldLabel>
          <TextInput {...form.register("examResults")} />
        </>
      )}
      {show(1) && (
        <>
          <FieldLabel>科目</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.slice(0, 12).map((s) => {
              const active = subjects.some((x) => x.subject === s);
              return (
                <Chip key={s} active={active} onClick={() => {
                  if (active) form.setValue("subjects", subjects.filter((x) => x.subject !== s));
                  else form.setValue("subjects", [...subjects, { subject: s }]);
                }}>{s}</Chip>
              );
            })}
          </div>
          <FieldLabel>最低任教年級</FieldLabel>
          <SelectRow value={form.watch("teachGradeMin")} options={GRADES} onChange={(v) => form.setValue("teachGradeMin", v as never)} />
          <FieldLabel>最高任教年級</FieldLabel>
          <SelectRow value={form.watch("teachGradeMax")} options={GRADES} onChange={(v) => form.setValue("teachGradeMax", v as never)} />
          <div className="grid grid-cols-2 gap-3">
            <div><FieldLabel>最低時薪</FieldLabel><TextInput type="number" {...form.register("feeMin")} /></div>
            <div><FieldLabel>最高時薪</FieldLabel><TextInput type="number" {...form.register("feeMax")} /></div>
          </div>
        </>
      )}
      {show(2) && (
        <>
          <FieldLabel>模式</FieldLabel>
          <MultiChoice
            values={form.watch("modes") ?? []}
            options={MODES}
            onChange={(next) => form.setValue("modes", next as never)}
          />
          {err("modes") && <p className="text-sm text-danger">{err("modes")}</p>}
          <FieldLabel>地區</FieldLabel>
          <MultiChoice
            values={form.watch("areas") ?? []}
            options={AREAS}
            onChange={(next) => form.setValue("areas", next as never)}
          />
          {err("areas") && <p className="text-sm text-danger">{err("areas")}</p>}
          <FieldLabel>詳細地點</FieldLabel>
          <TextInput {...form.register("detailLocation")} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("freeTrial")} /> 免費試堂
          </label>
        </>
      )}
      {show(3) && (
        <>
          <FieldLabel>自我介紹</FieldLabel>
          <TextArea {...form.register("selfIntro")} rows={5} />
        </>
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
    languages: initial?.languages ?? ["粵語"],
    freeTrial: initial?.freeTrial ?? false,
    selfIntro: initial?.selfIntro ?? "",
    remarks: initial?.remarks,
  };
}

function toStudentRecord(data: StudentCaseFormValues, id = Date.now()): CaseRecord {
  return {
    id,
    kind: "student",
    status: "open",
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
    languages: data.languages ?? [],
    noVideo: data.noVideo,
    remarks: data.remarks,
    selfIntro: data.selfIntro,
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

function toTutorRecord(data: TutorCaseFormValues, id = Date.now()): CaseRecord {
  return {
    id,
    kind: "tutor",
    status: "open",
    gender: data.gender,
    tutorName: data.tutorName,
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
    languages: data.languages ?? [],
    freeTrial: data.freeTrial,
    remarks: data.remarks,
    selfIntro: data.selfIntro,
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

function Panel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={className}>{children}</div>;
}

function PreviewBox({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={className}>{children}</div>;
}

function ActionsRow({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={className}>{children}</div>;
}