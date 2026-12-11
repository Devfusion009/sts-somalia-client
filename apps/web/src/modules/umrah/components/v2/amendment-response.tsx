"use client";

import { useActionState } from "react";
import { Check, X } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { respondToAmendment } from "@/modules/umrah/pool-request-actions";

export function AmendmentResponse({ amendmentId, requestId }: { amendmentId: string; requestId: string }) {
  const [state, action] = useActionState(respondToAmendment, null);
  if (state && !state.error) return <p role="status" className="text-sm text-primary">Response saved.</p>;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="amendmentId" value={amendmentId} />
      <input type="hidden" name="requestId" value={requestId} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton size="sm" name="decision" value="accept">
          <Check />
          Accept change
        </SubmitButton>
        <SubmitButton size="sm" variant="outline" name="decision" value="decline">
          <X />
          Decline
        </SubmitButton>
      </div>
      {state?.error ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}
    </form>
  );
}
