"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, ExternalLink, FileUp, Flag, Pencil, Plus, Receipt, Trash2, Undo2 } from "lucide-react";
import { EVIDENCE_DOC_LABELS, EVIDENCE_DOC_TYPES, ITEM_STATUSES, ITEM_STATUS_LABELS, PAYEE_KINDS, type ItemKind } from "@sts/shared-types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { NATIVE_SELECT_CLASS } from "@/components/ui/native-select";
import { SubmitButton } from "@/components/submit-button";
import {
  acceptCase,
  agencyReviewCase,
  deleteCaseItem,
  openCaseDocument,
  removeCaseEvidence,
  reportCaseException,
  resolveCaseException,
  saveCaseItem,
  submitCase,
  submitCasePayable,
  uploadCaseEvidence,
  withdrawCasePayable,
} from "@/modules/umrah/fulfillment-v2-actions";
import { adminReviewCase, assignSetter } from "@/modules/umrah/v2-admin-actions";
import { ActionButton, ActionDialog, ActionResult, Hidden } from "./action-forms";

export type CasePilgrim = { id: string; full_name: string };
export type CaseItem = {
  id: string;
  kind: ItemKind;
  title: string;
  status: string;
  required: boolean;
  revision: number;
  supplier_name: string | null;
  property_name: string | null;
  confirmation_ref: string | null;
  service_date: string | null;
  end_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  origin: string | null;
  destination: string | null;
  origin_tz: string | null;
  destination_tz: string | null;
  carrier: string | null;
  flight_number: string | null;
  vehicle_type: string | null;
  vehicle_count: number | null;
  seat_capacity: number | null;
  luggage_capacity: number | null;
  room_count: number | null;
  cost_amount: number | null;
  cost_currency: string | null;
  notes: string | null;
  coverage: { pilgrimId: string; ticketNumber: string | null; roomLabel: string | null }[];
};

const v = (x: unknown) => (x === null || x === undefined ? "" : String(x));

/** UTC instant as "YYYY-MM-DDTHH:MM" wall time in a zone. */
function zonedLocal(iso: string | null, timeZone: string | null) {
  if (!iso) return "";
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "Asia/Riyadh", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
        .formatToParts(new Date(iso))
        .map((x) => [x.type, x.value])
    );
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  } catch {
    return "";
  }
}

function F({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <Field className={wide ? "sm:col-span-2" : undefined}>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </Field>
  );
}

// ---------------------------------------------------------------------------
// Service item editor
// ---------------------------------------------------------------------------

export function ItemDialog({ caseId, caseRevision, item, pilgrims }: { caseId: string; caseRevision: number; item?: CaseItem; pilgrims: CasePilgrim[] }) {
  const kind = item?.kind;
  const flight = kind === "outbound_flight" || kind === "return_flight";
  const hotel = kind === "hotel_stay";
  const transfer = kind === "transfer";
  const covered = new Map((item?.coverage ?? []).map((c) => [c.pilgrimId, c]));
  const fresh = !item;
  const [selected, setSelected] = useState<Set<string>>(() => new Set(item ? item.coverage.map((c) => c.pilgrimId) : pilgrims.map((p) => p.id)));

  return (
    <ActionDialog
      title={item ? item.title : "Add service"}
      action={saveCaseItem}
      triggerLabel={item ? "Edit service" : "Add service"}
      triggerIcon={item ? <Pencil /> : <Plus />}
      iconOnly={!!item}
      triggerVariant={item ? "ghost" : "outline"}
      wide
    >
      <Hidden values={{ caseId, expectedRevision: caseRevision, itemId: item?.id, itemRevision: item?.revision, coverageSubmitted: "1" }} />
      <Hidden values={{ startsTz: item?.origin_tz ?? item?.destination_tz ?? "Asia/Riyadh", endsTz: item?.destination_tz ?? item?.origin_tz ?? "Asia/Riyadh" }} />
      <div className="grid gap-4 sm:grid-cols-2">
        {fresh ? (
          <>
            <F label="Type">
              <select name="kind" defaultValue="other" className={NATIVE_SELECT_CLASS}>
                <option value="other">Other</option>
                <option value="insurance">Insurance</option>
              </select>
            </F>
            <F label="Title">
              <Input name="title" minLength={2} maxLength={200} required />
            </F>
          </>
        ) : null}
        <F label="Status">
          <select name="status" defaultValue={item?.status ?? "pending"} className={NATIVE_SELECT_CLASS}>
            {ITEM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ITEM_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </F>
        <F label={flight ? "PNR / booking ref" : "Confirmation"}>
          <Input name="confirmationRef" maxLength={120} defaultValue={v(item?.confirmation_ref)} />
        </F>
        {flight ? (
          <>
            <F label="Airline">
              <Input name="carrier" maxLength={80} defaultValue={v(item?.carrier)} />
            </F>
            <F label="Flight number">
              <Input name="flightNumber" maxLength={20} defaultValue={v(item?.flight_number)} />
            </F>
            <F label="From">
              <Input name="origin" maxLength={80} defaultValue={v(item?.origin)} />
            </F>
            <F label="To">
              <Input name="destination" maxLength={80} defaultValue={v(item?.destination)} />
            </F>
            <F label={`Departs (${item?.origin_tz ?? "local"})`}>
              <Input name="startsAt" type="datetime-local" defaultValue={zonedLocal(item?.starts_at ?? null, item?.origin_tz ?? null)} />
            </F>
            <F label={`Arrives (${item?.destination_tz ?? "local"})`}>
              <Input name="endsAt" type="datetime-local" defaultValue={zonedLocal(item?.ends_at ?? null, item?.destination_tz ?? null)} />
            </F>
          </>
        ) : null}
        {hotel ? (
          <>
            <F label="Property">
              <Input name="propertyName" maxLength={200} defaultValue={v(item?.property_name)} />
            </F>
            <F label="Rooms">
              <Input name="roomCount" type="number" min={1} max={60} defaultValue={v(item?.room_count)} />
            </F>
            <F label="Check-in">
              <Input name="serviceDate" type="date" defaultValue={v(item?.service_date)} />
            </F>
            <F label="Check-out">
              <Input name="endDate" type="date" defaultValue={v(item?.end_date)} />
            </F>
          </>
        ) : null}
        {transfer ? (
          <>
            <F label="Pickup (local)">
              <Input name="startsAt" type="datetime-local" defaultValue={zonedLocal(item?.starts_at ?? null, item?.origin_tz ?? null)} />
            </F>
            <F label="Vehicle">
              <Input name="vehicleType" maxLength={40} defaultValue={v(item?.vehicle_type)} />
            </F>
            <F label="Vehicles">
              <Input name="vehicleCount" type="number" min={1} max={50} defaultValue={v(item?.vehicle_count)} />
            </F>
            <F label="Seats per vehicle">
              <Input name="seatCapacity" type="number" min={1} max={120} defaultValue={v(item?.seat_capacity)} />
            </F>
            <F label="Luggage pieces">
              <Input name="luggageCapacity" type="number" min={0} max={400} defaultValue={v(item?.luggage_capacity)} />
            </F>
          </>
        ) : null}
        {!flight && !hotel && !transfer ? (
          <F label="Date">
            <Input name="serviceDate" type="date" defaultValue={v(item?.service_date)} />
          </F>
        ) : null}
        <F label={transfer ? "Operator" : "Supplier"}>
          <Input name="supplierName" maxLength={160} defaultValue={v(item?.supplier_name)} />
        </F>
        <F label="Cost">
          <div className="flex gap-2">
            <Input name="costAmount" type="number" min={0} step="0.01" defaultValue={v(item?.cost_amount)} />
            <Input name="costCurrency" maxLength={3} defaultValue={item?.cost_currency ?? "USD"} className="w-20 uppercase" aria-label="Currency" />
          </div>
        </F>
        <F label="Notes" wide>
          <Textarea name="notes" maxLength={2000} rows={2} defaultValue={v(item?.notes)} />
        </F>
      </div>
      {pilgrims.length ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Pilgrims covered</legend>
          <ul className="divide-y rounded-lg border">
            {pilgrims.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <label className="flex min-w-40 flex-1 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="coverage"
                    value={p.id}
                    checked={selected.has(p.id)}
                    onChange={(e) =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.add(p.id);
                        else next.delete(p.id);
                        return next;
                      })
                    }
                    className="size-4 accent-primary"
                  />
                  {p.full_name}
                </label>
                {flight ? <Input name={`ticket_${p.id}`} placeholder="Ticket number" aria-label={`Ticket for ${p.full_name}`} defaultValue={v(covered.get(p.id)?.ticketNumber)} className="max-w-44" /> : null}
                {hotel ? <Input name={`room_${p.id}`} placeholder="Room" aria-label={`Room for ${p.full_name}`} defaultValue={v(covered.get(p.id)?.roomLabel)} className="max-w-32" /> : null}
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}
    </ActionDialog>
  );
}

export function DeleteItemButton({ caseId, caseRevision, itemId }: { caseId: string; caseRevision: number; itemId: string }) {
  return (
    <ActionButton action={deleteCaseItem} values={{ caseId, expectedRevision: caseRevision, itemId }} label="Remove service" icon={<Trash2 />} variant="ghost" size="icon-sm" confirm="Remove this service?" destructive />
  );
}

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

export function EvidenceDialog({ itemId, pilgrims }: { itemId: string; pilgrims: CasePilgrim[] }) {
  return (
    <ActionDialog title="Add file" action={uploadCaseEvidence} triggerLabel="Add file" triggerIcon={<FileUp />} submitLabel="Upload">
      <Hidden values={{ itemId }} />
      <F label="File">
        <Input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
      </F>
      <F label="Type">
        <select name="docType" defaultValue="other" className={NATIVE_SELECT_CLASS}>
          {EVIDENCE_DOC_TYPES.map((t) => (
            <option key={t} value={t}>
              {EVIDENCE_DOC_LABELS[t]}
            </option>
          ))}
        </select>
      </F>
      <F label="Title">
        <Input name="title" minLength={2} maxLength={200} required />
      </F>
      <F label="Visible to">
        <select name="visibility" defaultValue="customer" className={NATIVE_SELECT_CLASS}>
          <option value="customer">Traveller, after approval</option>
          <option value="internal">Staff only</option>
        </select>
      </F>
      {pilgrims.length > 1 ? (
        <F label="Pilgrim">
          <select name="pilgrimId" defaultValue="" className={NATIVE_SELECT_CLASS}>
            <option value="">Whole booking</option>
            {pilgrims.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </F>
      ) : null}
    </ActionDialog>
  );
}

export function OpenDocumentButton({ documentId, label }: { documentId: string; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={`Open ${label}`}
        title="Open"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await openCaseDocument(documentId);
            if (res.url) window.open(res.url, "_blank", "noopener,noreferrer");
            setError(res.error);
          })
        }
      >
        <ExternalLink />
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </span>
  );
}

export function RemoveEvidenceButton({ documentId }: { documentId: string }) {
  return <ActionButton action={removeCaseEvidence} values={{ documentId }} label="Remove file" icon={<Trash2 />} variant="ghost" size="icon-sm" confirm="Remove this file?" destructive />;
}

// ---------------------------------------------------------------------------
// Payables
// ---------------------------------------------------------------------------

export function PayableDialog({ itemId, currency, invoices }: { itemId: string; currency: string; invoices: { id: string; title: string }[] }) {
  const [key] = useState(() => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "00000000-0000-4000-8000-000000000000"));
  return (
    <ActionDialog title="Submit payable" action={submitCasePayable} triggerLabel="Submit payable" triggerIcon={<Receipt />} iconOnly triggerVariant="ghost" submitLabel="Submit">
      <Hidden values={{ itemId, idempotencyKey: key }} />
      <F label="Payee">
        <select name="payeeKind" defaultValue="supplier" className={NATIVE_SELECT_CLASS}>
          {PAYEE_KINDS.map((k) => (
            <option key={k} value={k}>
              {k === "supplier" ? "Supplier" : "Agency reimbursement"}
            </option>
          ))}
        </select>
      </F>
      <F label="Paid to">
        <Input name="payeeName" minLength={2} maxLength={160} required />
      </F>
      <F label="Amount">
        <div className="flex gap-2">
          <Input name="amount" type="number" min={0.01} step="0.01" required />
          <Input name="currency" maxLength={3} defaultValue={currency} className="w-20 uppercase" aria-label="Currency" required />
        </div>
      </F>
      <F label="Supplier reference">
        <Input name="supplierReference" minLength={2} maxLength={120} required />
      </F>
      {invoices.length ? (
        <F label="Invoice">
          <select name="invoiceDocumentId" defaultValue="" className={NATIVE_SELECT_CLASS}>
            <option value="">None</option>
            {invoices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </F>
      ) : null}
    </ActionDialog>
  );
}

export function WithdrawPayableButton({ payableId }: { payableId: string }) {
  return <ActionButton action={withdrawCasePayable} values={{ payableId }} label="Withdraw payable" icon={<Undo2 />} variant="ghost" size="icon-sm" confirm="Withdraw this payable?" />;
}

// ---------------------------------------------------------------------------
// Case commands
// ---------------------------------------------------------------------------

export function AcceptCaseButton({ caseId, revision }: { caseId: string; revision: number }) {
  return <ActionButton action={acceptCase} values={{ caseId, expectedRevision: revision }} label="Accept assignment" icon={<Check />} variant="default" />;
}

export function SubmitCaseForm({ caseId, revision }: { caseId: string; revision: number }) {
  const [state, action] = useActionState(submitCase, null);
  return (
    <form action={action} className="space-y-2">
      <Hidden values={{ caseId, expectedRevision: revision }} />
      <SubmitButton size="sm">Submit for review</SubmitButton>
      <ActionResult state={state} />
    </form>
  );
}

export function ReviewForm({ caseId, revision, scope }: { caseId: string; revision: number; scope: "admin" | "agency" }) {
  const action = scope === "admin" ? adminReviewCase : agencyReviewCase;
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <Hidden values={{ caseId, expectedRevision: revision }} />
      <Field>
        <FieldLabel>Changes needed</FieldLabel>
        <Textarea name="note" maxLength={2000} rows={2} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton size="sm" name="decision" value="approve">
          <Check />
          Approve & confirm travel
        </SubmitButton>
        <SubmitButton size="sm" variant="outline" name="decision" value="changes">
          <Undo2 />
          Request changes
        </SubmitButton>
      </div>
      <ActionResult state={state} />
    </form>
  );
}

export function ExceptionForm({ caseId, open }: { caseId: string; open: boolean }) {
  if (open) return <ActionButton action={resolveCaseException} values={{ caseId }} label="Resolve issue" icon={<Check />} />;
  return (
    <ActionDialog title="Report an issue" action={reportCaseException} triggerLabel="Report issue" triggerIcon={<Flag />} submitLabel="Report">
      <Hidden values={{ caseId }} />
      <Field>
        <FieldLabel>Issue</FieldLabel>
        <Textarea name="summary" minLength={3} maxLength={1000} rows={3} required />
      </Field>
    </ActionDialog>
  );
}

// ---------------------------------------------------------------------------
// Admin assignment
// ---------------------------------------------------------------------------

export function AssignForm({ caseIds, setters, compact = false }: { caseIds: string[]; setters: { profileId: string; name: string; openCases: number }[]; compact?: boolean }) {
  const [state, action] = useActionState(assignSetter, null);
  if (!setters.length) return <span className="text-sm text-muted-foreground">No active setters</span>;
  return (
    <form action={action} className={compact ? "flex flex-wrap items-center gap-2" : "space-y-2"}>
      {caseIds.map((id) => (
        <input key={id} type="hidden" name="caseIds" value={id} />
      ))}
      <select name="setterId" aria-label="Setter" required defaultValue="" className={`${NATIVE_SELECT_CLASS} w-auto min-w-44`}>
        <option value="" disabled>
          Setter
        </option>
        {setters.map((s) => (
          <option key={s.profileId} value={s.profileId}>
            {s.name} ({s.openCases})
          </option>
        ))}
      </select>
      <SubmitButton size="sm" variant="outline">
        Assign
      </SubmitButton>
      <ActionResult state={state} />
    </form>
  );
}
