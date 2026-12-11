"use client";

import { Check, Landmark, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { ActionButton, ActionDialog, Hidden } from "@/modules/umrah/components/v2/action-forms";
import { decidePayable, settlePayable } from "@/modules/umrah/v2-admin-actions";

export function PayableDecision({ payableId }: { payableId: string }) {
  return (
    <div className="flex justify-end gap-1">
      <ActionButton action={decidePayable} values={{ payableId, decision: "approve" }} label="Approve payable" icon={<Check />} size="icon-sm" confirm="Approve this payable?" />
      <ActionButton action={decidePayable} values={{ payableId, decision: "reject" }} label="Reject payable" icon={<X />} size="icon-sm" confirm="Reject this payable?" destructive />
    </div>
  );
}

export function PayableSettlement({ payableId }: { payableId: string }) {
  return (
    <ActionDialog title="Record payment" action={settlePayable} triggerLabel="Record payment" triggerIcon={<Landmark />} iconOnly submitLabel="Record">
      <Hidden values={{ payableId }} />
      <Field>
        <FieldLabel>Payment reference</FieldLabel>
        <Input name="reference" minLength={3} maxLength={120} required />
      </Field>
    </ActionDialog>
  );
}
