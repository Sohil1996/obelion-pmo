"use client";

import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { X } from "lucide-react";
import type { Tone } from "@/lib/types";
import { initials } from "@/lib/selectors";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* Tailwind needs whole class names, so tones are spelled out. */
export const TONE: Record<Tone, string> = {
  gray: "bg-tone-gray-bg text-tone-gray",
  red: "bg-tone-red-bg text-tone-red",
  orange: "bg-tone-orange-bg text-tone-orange",
  yellow: "bg-tone-yellow-bg text-tone-yellow",
  green: "bg-tone-green-bg text-tone-green",
  blue: "bg-tone-blue-bg text-tone-blue",
  purple: "bg-tone-purple-bg text-tone-purple",
  pink: "bg-tone-pink-bg text-tone-pink",
};
/** Mid-strength fills for bars and dots (text tones are darker for contrast). */
export const TONE_FILL: Record<Tone, string> = {
  gray: "bg-faint",
  red: "bg-fill-red",
  orange: "bg-fill-orange",
  yellow: "bg-fill-yellow",
  green: "bg-fill-green",
  blue: "bg-fill-blue",
  purple: "bg-fill-purple",
  pink: "bg-fill-pink",
};

/** Which colour each status word gets — used by every table and card. */
export const STATUS_TONE: Record<string, Tone> = {
  Todo: "gray",
  Pending: "gray",
  "In progress": "blue",
  Blocked: "red",
  Done: "green",
  Overdue: "orange",
  Approval: "purple",
  Missed: "red",
  "Due soon": "yellow",
  "On track": "green",
  Active: "green",
  "On hold": "yellow",
  Completed: "gray",
  Open: "orange",
  Closed: "gray",
  Critical: "red",
  High: "orange",
  Medium: "yellow",
  Low: "gray",
  Healthy: "green",
  Degraded: "yellow",
  Down: "red",
  Risk: "orange",
  Issue: "red",
  Assumption: "blue",
  Dependency: "purple",
};

/** Obelion PMO wordmark. Swaps to the dark-background version in dark mode. */
export function Logo({ height = 30, className }: { height?: number; className?: string }) {
  const width = Math.round((height * 450) / 96);
  return (
    <span className={cx("inline-flex shrink-0", className)} style={{ height, width }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-light.svg" alt="Obelion PMO" width={width} height={height} className="block dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-dark.svg" alt="Obelion PMO" width={width} height={height} className="hidden dark:block" />
    </span>
  );
}

export function Tag({ tone = "gray", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex h-[22px] items-center whitespace-nowrap rounded px-2 text-xs font-medium", TONE[tone], className)}>
      {children}
    </span>
  );
}

export function StatusTag({ status }: { status: string }) {
  return <Tag tone={STATUS_TONE[status] ?? "gray"}>{status}</Tag>;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" };
export function Button({ variant = "secondary", size = "md", className, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]",
        variant === "primary" && "bg-accent text-on-accent hover:bg-accent-hover",
        variant === "secondary" && "border border-line bg-bg text-text hover:bg-hover",
        variant === "ghost" && "text-muted hover:bg-hover hover:text-text",
        variant === "danger" && "border border-line bg-bg text-tone-red hover:bg-tone-red-bg",
        className,
      )}
    />
  );
}

export function Avatar({ name, tone = "gray", size = 24 }: { name: string; tone?: Tone; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", TONE[tone])}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initials(name)}
    </span>
  );
}

export function ProjectIcon({ letter, tone, size = 18 }: { letter: string; tone: Tone; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-flex shrink-0 items-center justify-center font-semibold", TONE[tone])}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.55), borderRadius: Math.max(4, size * 0.2) }}
    >
      {letter}
    </span>
  );
}

export function PageHeader({ eyebrow, title, lead, icon, actions }: { eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {icon}
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          {eyebrow && <div className="mb-1.5 text-[13px] text-muted">{eyebrow}</div>}
          <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{title}</h1>
          {lead && <p className="mt-2 text-base text-muted">{lead}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line pb-2.5">
      <h2 className="flex-1 text-xl font-semibold">{children}</h2>
      {right}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cx("no-scrollbar flex gap-0.5 overflow-x-auto border-b border-line", className)}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cx(
              "-mb-px shrink-0 border-b-2 px-2.5 pb-2.5 pt-1.5 text-sm",
              on ? "border-text font-medium text-text" : "border-transparent text-muted hover:text-text",
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 text-faint">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "h-7 shrink-0 rounded-full border px-2.5 text-[13px]",
        on ? "border-text bg-text text-bg" : "border-line text-muted hover:bg-hover hover:text-text",
      )}
    >
      {children}
    </button>
  );
}

export function Callout({ tone = "orange", icon, children, action }: { tone?: Tone; icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div role="note" className="flex flex-wrap items-start gap-3 rounded-md bg-callout px-4 py-3.5">
      {icon && <span className={cx("mt-0.5 shrink-0", tone === "orange" ? "text-tone-orange" : tone === "red" ? "text-tone-red" : "text-tone-blue")}>{icon}</span>}
      <div className="min-w-[220px] flex-1 text-sm leading-relaxed">{children}</div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, unit, caption, tone }: { label: string; value: ReactNode; unit?: string; caption?: ReactNode; tone?: "red" }) {
  return (
    <div className="rounded-lg border border-line px-4 py-3.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={cx("mt-1 text-2xl font-semibold", tone === "red" && "text-tone-red")}>
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}
      </div>
      {caption && <div className="mt-0.5 text-xs text-muted">{caption}</div>}
    </div>
  );
}

export function Progress({ value, tone = "blue", label }: { value: number; tone?: Tone; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="h-1.5 overflow-hidden rounded-full bg-tone-gray-bg"
    >
      <div className={cx("h-full rounded-full", TONE_FILL[tone])} style={{ width: `${Math.max(2, value * 100)}%` }} />
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-6 py-10 text-center">
      <div className="text-sm font-medium">{title}</div>
      {body && <p className="max-w-md text-[13px] text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function PropertyList({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-y-1 text-sm sm:grid-cols-[160px_minmax(0,1fr)]">
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <dt className="py-1.5 text-muted">{r.label}</dt>
          <dd className="flex min-h-8 items-center py-1">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ── Forms ──────────────────────────────────────── */

const fieldCls =
  "h-8 rounded-md border border-line bg-bg px-2.5 text-sm text-text placeholder:text-faint hover:border-faint focus:border-accent focus:outline-none";

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Full width unless the caller sets a width. */
const widthOf = (c?: string) => (c && /(^|\s)w-/.test(c) ? "" : "w-full");

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(fieldCls, widthOf(props.className), props.className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cx(fieldCls, widthOf(className), "cursor-pointer pr-7", className)}>
      {children}
    </select>
  );
}

/** Compact select that looks like text until hovered — for inline table edits. */
export function InlineSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cx("h-7 cursor-pointer rounded border border-transparent bg-transparent px-1 text-sm text-text hover:border-line hover:bg-bg focus:border-accent focus:outline-none", className)}
    >
      {children}
    </select>
  );
}

/* ── Modal (native <dialog>: focus trap and Esc for free) ── */

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(520px,calc(100vw-32px))] rounded-xl border border-line bg-bg p-0 text-text shadow-pop backdrop:bg-overlay"
    >
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <h2 className="flex-1 text-base font-semibold">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded p-1 text-muted hover:bg-hover hover:text-text">
          <X size={16} />
        </button>
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
    </dialog>
  );
}
