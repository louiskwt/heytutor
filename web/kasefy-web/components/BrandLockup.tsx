import Image from "next/image";
import { COPY } from "@/lib/texts";
import { cn } from "./ui";

export function BrandLockup({
  className,
  markSize = 36,
}: {
  className?: string;
  markSize?: number;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src="/brand/kasefy-mark.png"
        alt=""
        width={markSize}
        height={markSize}
        className="shrink-0"
        priority
      />
      <span className="font-[family-name:var(--font-brand)] text-[1.35rem] leading-none font-extrabold tracking-tight text-ink">
        {COPY.brand}
      </span>
    </span>
  );
}
