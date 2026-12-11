"use client";

import { useActionState, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { V2ActionState } from "@/modules/umrah/v2-admin-actions";

export type ServerAction = (prev: V2ActionState, form: FormData) => Promise<V2ActionState>;

export function ActionResult({ state }: { state: V2ActionState }) {
  if (!state) return null;
  if (state.error) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>
          {state.error}
          {state.blockers?.length ? (
            <ul className="mt-2 list-disc space-y-0.5 pl-4">
              {state.blockers.map((b, i) => (
                <li key={i}>{b.message}</li>
              ))}
            </ul>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }
  return state.ok ? (
    <p role="status" className="flex items-center gap-1.5 text-sm text-primary">
      <CheckCircle2 className="size-4" />
      {state.ok}
    </p>
  ) : null;
}

/** Hidden inputs from a plain record. */
export function Hidden({ values }: { values: Record<string, string | number | undefined | null> }) {
  return (
    <>
      {Object.entries(values).map(([k, v]) => (v === undefined || v === null ? null : <input key={k} type="hidden" name={k} value={String(v)} />))}
    </>
  );
}

/** A trigger button that opens a form in a dialog; closes when the action succeeds. */
export function ActionDialog({
  title,
  action,
  triggerLabel,
  triggerIcon,
  iconOnly = false,
  triggerVariant = "outline",
  submitLabel = "Save",
  children,
  wide = false,
}: {
  title: string;
  action: ServerAction;
  triggerLabel: string;
  triggerIcon?: ReactNode;
  iconOnly?: boolean;
  triggerVariant?: "outline" | "ghost" | "default";
  submitLabel?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(async (prev: V2ActionState, form: FormData) => {
    const result = await action(prev, form);
    if (result && !result.error) setOpen(false);
    return result;
  }, null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size={iconOnly ? "icon-sm" : "sm"} variant={triggerVariant} aria-label={triggerLabel} title={iconOnly ? triggerLabel : undefined} />}>
        {triggerIcon}
        {iconOnly ? null : triggerLabel}
      </DialogTrigger>
      <DialogContent className={wide ? "max-h-[90vh] overflow-y-auto sm:max-w-2xl" : "max-h-[90vh] overflow-y-auto"}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          {children}
          <ActionResult state={state} />
          <div className="flex justify-end">
            <SubmitButton>{submitLabel}</SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One-button form (optionally confirmed), with its result below. */
export function ActionButton({
  action,
  values,
  label,
  icon,
  variant = "outline",
  size = "sm",
  confirm,
  destructive = false,
}: {
  action: ServerAction;
  values: Record<string, string | number | undefined | null>;
  label: string;
  icon?: ReactNode;
  variant?: "outline" | "default" | "ghost" | "destructive" | "secondary";
  size?: "sm" | "default" | "icon" | "icon-sm";
  confirm?: string;
  destructive?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const iconOnly = size === "icon" || size === "icon-sm";
  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1.5">
      <Hidden values={values} />
      {confirm ? (
        <ConfirmButton title={confirm} confirmLabel={label} destructive={destructive} icon={destructive ? "trash" : "check"} variant={variant} size={size} aria-label={label}>
          {icon}
          {iconOnly ? null : label}
        </ConfirmButton>
      ) : (
        <SubmitButton variant={variant} size={size} aria-label={label} title={iconOnly ? label : undefined}>
          {icon}
          {iconOnly ? null : label}
        </SubmitButton>
      )}
      {state?.error ? <ActionResult state={state} /> : null}
    </form>
  );
}
