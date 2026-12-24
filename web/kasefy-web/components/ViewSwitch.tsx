"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMockStore } from "@/lib/mock-store";
import { COPY } from "@/lib/texts";
import { cn } from "./ui";

export function ViewSwitch() {
  const pathname = usePathname();
  const { setLastHomeView } = useMockStore();
  const tutor = pathname.startsWith("/tutors");

  return (
    <div
      className="relative grid w-full grid-cols-2 rounded-xl bg-track p-1"
      role="tablist"
      aria-label="個案類型"
    >
      <span
        className={cn(
          "absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-blue transition-transform duration-200 ease-out",
          tutor ? "translate-x-full" : "translate-x-0",
        )}
        aria-hidden
      />
      <Link
        href="/"
        role="tab"
        aria-selected={!tutor}
        className={cn(
          "relative z-10 min-h-12 px-4 py-3 text-center text-base font-semibold transition-colors",
          !tutor ? "text-white" : "text-ink-muted hover:text-ink",
        )}
        onClick={() => setLastHomeView("student")}
      >
        {COPY.viewStudent}
      </Link>
      <Link
        href="/tutors"
        role="tab"
        aria-selected={tutor}
        className={cn(
          "relative z-10 min-h-12 px-4 py-3 text-center text-base font-semibold transition-colors",
          tutor ? "text-white" : "text-ink-muted hover:text-ink",
        )}
        onClick={() => setLastHomeView("tutor")}
      >
        {COPY.viewTutor}
      </Link>
    </div>
  );
}
