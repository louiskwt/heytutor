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
    primary: "bg-blue text-white hover:bg-[var(--blue-hover)]",
    secondary: "border border-border bg-surface text-ink hover:bg-bg",
    ghost: "text-ink hover:bg-track",
    match: "bg-blue text-white hover:bg-[var(--blue-hover)] font-semibold",
    danger: "border border-danger bg-surface text-danger hover:bg-red-50",
  } as const;
  return <button className={cn(base, styles[variant], className)} {...props} />;
}

export function FieldLabel({
  children,
  htmlFor,
  optional,
  required,
}: {
  children: ReactNode;
  htmlFor?: string;
  optional?: boolean;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {children}
      {optional ? (
        <span className="ml-1 font-normal text-ink-muted">（選填）</span>
      ) : required ? (
        <span className="ml-0.5 text-danger" aria-hidden>
          *
        </span>
      ) : null}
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
        "w-full min-h-11 rounded-lg border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus-visible:border-[var(--focus)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-track disabled:text-ink-muted",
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
        "w-full min-h-24 rounded-lg border border-border bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus-visible:border-[var(--focus)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-track disabled:text-ink-muted",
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
        "inline-flex min-h-11 items-center rounded-full border px-3 py-1 text-sm whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
        active
          ? "border-blue bg-blue text-white"
          : "border-border bg-surface text-ink hover:border-blue/40",
      )}
    >
      {children}
    </Comp>
  );
}
