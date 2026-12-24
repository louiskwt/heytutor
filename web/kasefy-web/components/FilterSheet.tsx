"use client";

import type { ReactNode } from "react";
import { AREAS, MODES, SUBJECTS } from "@/lib/choices";
import type { LandingFilters } from "@/lib/types";
import { Button, Chip } from "./ui";

export function FilterBar({
  filters,
  onChange,
  onOpenSheet,
}: {
  filters: LandingFilters;
  onChange: (next: LandingFilters) => void;
  onOpenSheet: () => void;
}) {
  const activeCount =
    filters.subjects.length + filters.areas.length + filters.modes.length;

  return (
    <MotionWrapper className="flex items-center gap-2">
      <Button variant="secondary" type="button" onClick={onOpenSheet} className="min-h-11 rounded-full px-4 md:hidden">
        篩選{activeCount > 0 ? ` (${activeCount})` : ""}
      </Button>
      <MotionWrapper className="hidden md:block">
        <FilterGroups filters={filters} onChange={onChange} compact />
      </MotionWrapper>
    </MotionWrapper>
  );
}

export function FilterSheet({
  open,
  filters,
  onChange,
  onClose,
}: {
  open: boolean;
  filters: LandingFilters;
  onChange: (next: LandingFilters) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <MotionWrapper className="fixed inset-0 z-50 md:hidden">
      <button
        type="button"
        className="absolute inset-0 bg-ink/40"
        aria-label="關閉篩選"
        onClick={onClose}
      />
      <MotionWrapper className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-auto rounded-t-2xl border border-border bg-surface p-4 pb-8 shadow-[0_-12px_32px_-20px_rgba(30,41,59,0.45)]">
        <MotionWrapper className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">篩選</h2>
          <Button variant="ghost" type="button" onClick={onClose}>
            完成
          </Button>
        </MotionWrapper>
        <FilterGroups filters={filters} onChange={onChange} />
        <Button
          variant="secondary"
          type="button"
          className="mt-4 w-full"
          onClick={() => onChange({ subjects: [], areas: [], modes: [] })}
        >
          清除全部
        </Button>
      </MotionWrapper>
    </MotionWrapper>
  );
}

function MotionWrapper({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={className}>{children}</div>;
}

function FilterGroups({
  filters,
  onChange,
  compact,
}: {
  filters: LandingFilters;
  onChange: (f: LandingFilters) => void;
  compact?: boolean;
}) {
  function toggle<K extends keyof LandingFilters>(key: K, value: string) {
    const set = new Set(filters[key]);
    if (set.has(value)) set.delete(value);
    else set.add(value);
    onChange({ ...filters, [key]: [...set] });
  }

  const subjectList = compact ? SUBJECTS.slice(0, 8) : SUBJECTS;
  const areaList = compact ? AREAS.slice(0, 6) : AREAS;

  return (
    <MotionWrapper className={compact ? "flex flex-wrap gap-2" : "space-y-4"}>
      <FilterSection title="科目">
        <ChipRow>
          {subjectList.map((s) => (
            <Chip
              key={s}
              active={filters.subjects.includes(s)}
              onClick={() => toggle("subjects", s)}
            >
              {s}
            </Chip>
          ))}
        </ChipRow>
      </FilterSection>
      <FilterSection title="地區">
        <ChipRow>
          {areaList.map((a) => (
            <Chip key={a} active={filters.areas.includes(a)} onClick={() => toggle("areas", a)}>
              {a}
            </Chip>
          ))}
        </ChipRow>
      </FilterSection>
      <FilterSection title="模式">
        <ChipRow>
          {MODES.map((m) => (
            <Chip key={m} active={filters.modes.includes(m)} onClick={() => toggle("modes", m)}>
              {m}
            </Chip>
          ))}
        </ChipRow>
      </FilterSection>
    </MotionWrapper>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-medium text-ink">{title}</h3>
      {children}
    </section>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  return <MotionWrapper className="flex flex-wrap gap-2">{children}</MotionWrapper>;
}