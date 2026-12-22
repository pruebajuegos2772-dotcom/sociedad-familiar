"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  confirm,
}: {
  children: ReactNode;
  variant?: "primary" | "ghost" | "danger" | "soft";
  className?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  const styles: Record<string, string> = {
    primary:
      "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:outline-emerald-600",
    soft: "bg-slate-100 text-slate-700 hover:bg-slate-200",
    ghost:
      "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`}
    >
      {pending ? "Guardando…" : children}
    </button>
  );
}

export function IconButton({
  children,
  confirm,
  title,
  className = "",
}: {
  children: ReactNode;
  confirm?: string;
  title?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      title={title}
      disabled={pending}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
      className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}
