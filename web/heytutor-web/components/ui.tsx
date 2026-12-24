import type { ButtonHTMLAttributes, ReactNode } from "react";

export function cn(...parts: Array<string | false | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "match" | "danger";
}) {
  const base =
    "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-50";
  const styles = {
    primary: "bg-ink text-white hover:bg-[#0f1724]",
    secondary: "border border-border bg-surface text-ink hover:bg-bg",
    ghost: "text-ink hover:bg-white/70",
    match: "bg-match text-match-ink hover:brightness-95 font-semibold",
    danger: "border border-danger text-danger bg-surface hover:bg-red-50",
  } as const;
  return <button className={cn(base, styles[variant], className)} {...props} />;
}

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {children}
    </label>
  );
}

export function TextInput({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full min-h-11 rounded-lg border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus-visible:border-[var(--focus)] focus-visible:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function TextArea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full min-h-24 rounded-lg border border-border bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus-visible:border-[var(--focus)] focus-visible:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Chip({
  active,
  children,
  onClick,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-sm whitespace-nowrap",
        active
          ? "border-ink bg-ink text-white"
          : "border-border bg-surface text-ink hover:border-ink/40",
      )}
    >
      {children}
    </Comp>
  );
}