"use client";

import { WEEKDAYS, type Weekday } from "@/lib/choices";
import type { DayWindow, WeeklyAvailability } from "@/lib/types";
import { Chip, FieldLabel, TextInput } from "./ui";

const EMPTY: WeeklyAvailability = { flexible: false, days: [] };

export function AvailabilityPicker({
  value,
  onChange,
  error,
}: {
  value?: WeeklyAvailability;
  onChange: (next: WeeklyAvailability | undefined) => void;
  error?: string | null;
}) {
  const current = value ?? EMPTY;

  function setFlexible() {
    if (current.flexible) {
      onChange(undefined);
      return;
    }
    onChange({ flexible: true, days: [] });
  }

  function toggleDay(day: Weekday) {
    const exists = current.days.some((slot) => slot.day === day);
    const days = exists
      ? current.days.filter((slot) => slot.day !== day)
      : [...current.days, { day }];
    onChange(days.length === 0 ? undefined : { flexible: false, days });
  }

  function updateSlot(day: Weekday, patch: Partial<DayWindow>) {
    onChange({
      flexible: false,
      days: current.days.map((slot) =>
        slot.day === day ? { ...slot, ...patch } : slot,
      ),
    });
  }

  return (
    <div className="space-y-3">
      <FieldLabel optional>可上課時間</FieldLabel>
      <p className="text-sm text-ink-muted">
        選擇每星期可以上課的日子。時間以香港時間填寫，可以不填。
      </p>
      <div className="flex flex-wrap gap-2">
        <Chip active={current.flexible} onClick={setFlexible}>
          彈性安排
        </Chip>
        {WEEKDAYS.map((day) => (
          <Chip
            key={day}
            active={current.days.some((slot) => slot.day === day)}
            onClick={() => toggleDay(day)}
          >
            {day}
          </Chip>
        ))}
      </div>
      {current.days.length > 0 && (
        <div className="space-y-3">
          {WEEKDAYS.filter((day) => current.days.some((slot) => slot.day === day)).map(
            (day) => {
              const slot = current.days.find((item) => item.day === day)!;
              return (
                <div key={day} className="grid gap-3 sm:grid-cols-[6rem_1fr_1fr] sm:items-end">
                  <p className="text-sm font-medium text-ink">{day}</p>
                  <div>
                    <FieldLabel htmlFor={`${day}-start`} optional>
                      開始
                    </FieldLabel>
                    <TextInput
                      id={`${day}-start`}
                      type="time"
                      value={slot.start ?? ""}
                      onChange={(e) => updateSlot(day, { start: e.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor={`${day}-end`} optional>
                      結束
                    </FieldLabel>
                    <TextInput
                      id={`${day}-end`}
                      type="time"
                      value={slot.end ?? ""}
                      onChange={(e) => updateSlot(day, { end: e.target.value })}
                    />
                  </div>
                </div>
              );
            },
          )}
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
