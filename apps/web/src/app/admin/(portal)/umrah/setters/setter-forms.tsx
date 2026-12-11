"use client";

import { Ban, UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { ActionButton, ActionDialog } from "@/modules/umrah/components/v2/action-forms";
import { grantSetter, revokeSetter } from "@/modules/umrah/v2-admin-actions";

export function GrantSetterDialog() {
  return (
    <ActionDialog title="Add setter" action={grantSetter} triggerLabel="Add setter" triggerIcon={<UserPlus />} triggerVariant="default" submitLabel="Add">
      <Field>
        <FieldLabel>Account email</FieldLabel>
        <Input name="email" type="email" required />
      </Field>
    </ActionDialog>
  );
}

export function RevokeSetterButton({ roleId }: { roleId: string }) {
  return <ActionButton action={revokeSetter} values={{ roleId }} label="Revoke access" icon={<Ban />} variant="ghost" size="icon-sm" confirm="Revoke setter access? Open bookings return to the queue." destructive />;
}
