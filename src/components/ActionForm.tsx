"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { SubmitButton } from "./SubmitButton";

export type ActionState = { ok: boolean; error?: string; message?: string };

type Action = (
  state: ActionState | undefined,
  formData: FormData,
) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  submitLabel,
  variant = "primary",
  className = "",
  resetOnSuccess = false,
  confirm,
  footer,
}: {
  action: Action;
  children?: ReactNode;
  submitLabel: string;
  variant?: "primary" | "ghost" | "danger" | "soft";
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
  footer?: ReactNode;
}) {
  const [state, formAction] = useActionState<ActionState | undefined, FormData>(
    action,
    undefined,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {state?.error && (
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-inset ring-rose-200">
          {state.error}
        </p>
      )}
      {state?.ok && state.message && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-inset ring-emerald-200">
          {state.message}
        </p>
      )}
      <div className="mt-4 flex items-center gap-3">
        <SubmitButton variant={variant} confirm={confirm}>
          {submitLabel}
        </SubmitButton>
        {footer}
      </div>
    </form>
  );
}
