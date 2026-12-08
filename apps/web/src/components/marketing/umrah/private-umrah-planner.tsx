"use client";

import { useId, useMemo, useState, useTransition, type FormEvent } from "react";
import { ArrowRight, Check, MessageCircle, Minus, Plus } from "lucide-react";
import { requestCallback } from "@/components/marketing/lead-actions";
import { whatsappLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

const NIGHTS = ["7", "10", "14", "21", "Flexible"] as const;
const STANDARDS = ["Basic", "Standard", "Premium"] as const;
const ROOMS = ["Single", "Double", "Triple", "Quad"] as const;
const FLIGHTS = ["From Mogadishu", "From Hargeisa", "Not needed"] as const;
const MAX_PILGRIMS = 60;

type Choices = {
  month: string;
  nights: (typeof NIGHTS)[number];
  pilgrims: number;
  standard: (typeof STANDARDS)[number];
  room: (typeof ROOMS)[number];
  flights: (typeof FLIGHTS)[number];
  notes: string;
};

const INITIAL: Choices = { month: "", nights: "14", pilgrims: 2, standard: "Standard", room: "Double", flights: "From Mogadishu", notes: "" };

function monthLabel(value: string) {
  if (!/^\d{4}-\d{2}$/.test(value)) return "Flexible";
  const [y, m] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

function summaryLines(c: Choices) {
  return [
    `Travel month: ${monthLabel(c.month)}`,
    `Length: ${c.nights === "Flexible" ? "Flexible" : `${c.nights} nights`}`,
    `Pilgrims: ${c.pilgrims}`,
    `Hotel standard: ${c.standard}`,
    `Room: ${c.room}`,
    `Flights: ${c.flights}`,
  ];
}

const LABEL = "text-[0.8125rem] font-semibold text-foreground";
const INPUT =
  "h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 aria-invalid:border-destructive sm:text-sm";

function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  columns,
}: {
  legend: string;
  name: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  columns: string;
}) {
  return (
    <fieldset>
      <legend className={LABEL}>{legend}</legend>
      <div className={cn("mt-2 grid gap-1.5 rounded-2xl bg-muted p-1.5", columns)}>
        {options.map((option) => (
          <label
            key={option}
            className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-2 text-center text-[0.8125rem] leading-tight font-medium text-muted-foreground transition-colors has-checked:bg-card has-checked:font-semibold has-checked:text-foreground has-checked:shadow-sm has-checked:ring-1 has-checked:ring-border has-focus-visible:outline-2 has-focus-visible:outline-primary hover:text-foreground"
          >
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} className="sr-only" />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SummaryList({ lines }: { lines: string[] }) {
  return (
    <ul className="grid gap-2 text-sm">
      {lines.map((line) => {
        const [label, value] = line.split(": ");
        return (
          <li key={line} className="flex items-baseline justify-between gap-4 border-b border-dashed border-border pb-2 last:border-0 last:pb-0">
            <span className="text-muted-foreground">{label}</span>
            <span className="text-right font-semibold">{value}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Private Umrah request. Stored as an Umrah callback request with the trip
 * choices in the message, so the sales desk sees it in the same queue as
 * every other callback. WhatsApp is offered as an alternative channel with the
 * same trip details pre-filled (never the name or phone number).
 */
export function PrivateUmrahPlanner() {
  const id = useId();
  const [choices, setChoices] = useState<Choices>(INITIAL);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();
  const thisMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);

  const lines = summaryLines(choices);
  const waText = ["Hello STS Somalia. I would like to plan a private Umrah.", ...lines, choices.notes.trim() ? `Notes: ${choices.notes.trim()}` : ""]
    .filter(Boolean)
    .join("\n");

  function set<K extends keyof Choices>(key: K, value: Choices[K]) {
    setChoices((c) => ({ ...c, [key]: value }));
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData();
    formData.set("name", name);
    formData.set("phone", phone);
    formData.set("service", "umrah");
    formData.set("message", ["Private Umrah request", ...lines, choices.notes.trim() ? `Notes: ${choices.notes.trim()}` : ""].filter(Boolean).join("\n"));
    startTransition(async () => {
      const result = await requestCallback(formData);
      if (result.ok) {
        setError(null);
        setSent(lines);
      } else {
        setError(result.error);
      }
    });
  }

  if (sent) {
    return (
      <div
        ref={(el) => el?.focus({ preventScroll: false })}
        tabIndex={-1}
        role="status"
        className="scroll-mt-28 rounded-[2rem] bg-card p-7 text-card-foreground shadow-[0_50px_100px_-50px_rgba(0,0,0,0.7)] ring-1 ring-border outline-none sm:p-9"
      >
        <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-6 font-heading text-2xl font-semibold tracking-tight">Request sent.</h2>
        <div className="mt-6 rounded-2xl bg-muted/60 p-5">
          <SummaryList lines={sent} />
        </div>
        <a
          href={whatsappLink(waText)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <MessageCircle className="size-4" aria-hidden="true" /> Continue on WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-labelledby={`${id}-title`}
      className="rounded-[2rem] bg-card p-6 text-card-foreground shadow-[0_50px_100px_-50px_rgba(0,0,0,0.7)] ring-1 ring-border sm:p-8"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id={`${id}-title`} className="font-heading text-2xl font-semibold tracking-tight">Plan your Umrah</h2>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">Private</span>
      </div>

      <div className="mt-7 grid gap-6">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <label htmlFor={`${id}-month`} className={LABEL}>Travel month</label>
            <input
              id={`${id}-month`}
              type="month"
              min={thisMonth}
              value={choices.month}
              onChange={(e) => set("month", e.target.value)}
              className={cn(INPUT, "mt-2")}
            />
          </div>
          <div>
            <span id={`${id}-pilgrims-label`} className={LABEL}>Pilgrims</span>
            <div className="mt-2 flex h-12 items-center rounded-xl border border-input bg-background" role="group" aria-labelledby={`${id}-pilgrims-label`}>
              <button
                type="button"
                onClick={() => set("pilgrims", Math.max(1, choices.pilgrims - 1))}
                disabled={choices.pilgrims <= 1}
                aria-label="Fewer pilgrims"
                className="grid size-12 place-items-center rounded-l-xl text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <output aria-live="polite" className="w-10 text-center font-heading text-lg font-semibold tabular-nums">{choices.pilgrims}</output>
              <button
                type="button"
                onClick={() => set("pilgrims", Math.min(MAX_PILGRIMS, choices.pilgrims + 1))}
                disabled={choices.pilgrims >= MAX_PILGRIMS}
                aria-label="More pilgrims"
                className="grid size-12 place-items-center rounded-r-xl text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <Segmented legend="Length of stay" name={`${id}-nights`} options={NIGHTS} value={choices.nights} onChange={(v) => set("nights", v)} columns="grid-cols-5" />
        <Segmented legend="Hotel standard" name={`${id}-standard`} options={STANDARDS} value={choices.standard} onChange={(v) => set("standard", v)} columns="grid-cols-3" />
        <Segmented legend="Room" name={`${id}-room`} options={ROOMS} value={choices.room} onChange={(v) => set("room", v)} columns="grid-cols-4" />
        <Segmented legend="Flights" name={`${id}-flights`} options={FLIGHTS} value={choices.flights} onChange={(v) => set("flights", v)} columns="grid-cols-3" />

        <div className="grid gap-5 border-t border-border pt-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-name`} className={LABEL}>Your name</label>
            <input
              id={`${id}-name`}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Amina Hassan"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className={cn(INPUT, "mt-2")}
            />
          </div>
          <div>
            <label htmlFor={`${id}-phone`} className={LABEL}>Phone / WhatsApp</label>
            <input
              id={`${id}-phone`}
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+252 61 1234567"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className={cn(INPUT, "mt-2")}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-notes`} className={LABEL}>
              Notes <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id={`${id}-notes`}
              rows={3}
              maxLength={600}
              value={choices.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Preferred hotels, wheelchair access, Ramadan dates…"
              className={cn(INPUT, "mt-2 h-auto min-h-24 resize-y py-3")}
            />
          </div>
        </div>
      </div>

      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-5 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-7 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-brand-accent px-6 font-heading text-base font-bold text-brand-accent-foreground shadow-md shadow-brand-accent/30 transition-colors hover:bg-brand-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-70"
      >
        {pending ? "Sending…" : "Request my itinerary"}
        {pending ? null : <ArrowRight className="size-4" aria-hidden="true" />}
      </button>
      <a
        href={whatsappLink(waText)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <MessageCircle className="size-4" aria-hidden="true" /> Send on WhatsApp instead
      </a>
    </form>
  );
}
