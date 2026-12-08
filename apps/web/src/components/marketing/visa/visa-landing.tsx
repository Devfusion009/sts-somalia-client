import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, FileCheck2, Globe2, Headphones, ShieldCheck, Wallet } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { DISPLAY_H2, Eyebrow, SERIF_ACCENT } from "@/components/marketing/signature/typography";
import { countryName } from "@/lib/countries";
import { fmtMoney, processingText } from "@/modules/visa/components/visa-shared";
import { VisaRequirementBadge } from "@/modules/visa/components/visa-requirement-badge";
import { visaCardImage } from "@/modules/visa/images";
import type { Database } from "@/lib/types/database.types";
import { cn } from "@/lib/utils";

type VisaType = Database["public"]["Tables"]["visa_types"]["Row"];

function Flag({ code, className }: { code: string; className?: string }) {
  return <span className={cn(`fi fi-${code.toLowerCase()} shrink-0 rounded-[3px] shadow-sm ring-1 ring-black/5`, className)} aria-hidden="true" />;
}

function entryLabel(visa: VisaType) {
  return visa.entry_type === "multiple" ? "Multiple" : "Single";
}

/* ── Hero ────────────────────────────────────────────────────────────────── */

const CARD_LAYOUT = [
  { className: "top-[30%] left-0 z-20", rotate: "-4deg", delay: "0s" },
  { className: "right-0 bottom-0 z-30", rotate: "3deg", delay: "-3.2s" },
];

function VisaPass({ visa, style, className }: { visa: VisaType; style?: React.CSSProperties; className?: string }) {
  return (
    <div
      className={cn(
        "sig-float absolute w-[16.5rem] rounded-[1.5rem] bg-card p-5 text-card-foreground shadow-[0_30px_60px_-30px_rgba(8,26,23,0.45)] ring-1 ring-border",
        className
      )}
      style={style}
    >
      <div className="flex items-center gap-3">
        <Flag code={visa.destination_country_code} className="text-[1.6rem]" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{countryName(visa.destination_country_code)}</p>
          <p className="truncate font-heading text-[0.9375rem] font-semibold">{visa.name}</p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-muted-foreground">Processing</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {visa.processing_days_min ? `${visa.processing_days_min}${visa.processing_days_max && visa.processing_days_max !== visa.processing_days_min ? `–${visa.processing_days_max}` : ""} days` : "Varies"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Stay</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{visa.stay_days ? `${visa.stay_days} days` : "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Entry</dt>
          <dd className="mt-0.5 font-semibold">{entryLabel(visa)}</dd>
        </div>
      </dl>
      <div className="mt-5 flex items-end justify-between border-t border-dashed border-border pt-4">
        <span>
          <span className="block text-[0.6875rem] text-muted-foreground">Fee from</span>
          <span className="font-heading text-lg font-bold tabular-nums">{fmtMoney(visa.price, visa.currency)}</span>
        </span>
        <span className="grid size-14 -rotate-12 place-items-center rounded-full border-2 border-dashed border-primary/45 text-center text-[0.5625rem] leading-tight font-bold tracking-[0.14em] text-primary uppercase">
          STS
          <br />
          checked
        </span>
      </div>
    </div>
  );
}

export function VisaHero({ visas, search }: { visas: VisaType[]; search: React.ReactNode }) {
  const destinations = new Set(visas.map((v) => v.destination_country_code.toUpperCase())).size;
  const lowest = visas.reduce<VisaType | null>((min, v) => (!min || Number(v.price) < Number(min.price) ? v : min), null);
  const featured = visas.filter((v) => v.is_featured);
  const showcase = (featured.length >= 2 ? featured : visas).slice(0, 2);

  return (
    <section aria-labelledby="visa-hero-title" className="relative isolate overflow-hidden border-b border-border bg-sand">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(var(--color-primary)_0.7px,transparent_0.7px)] bg-size-[22px_22px] opacity-[0.09]" aria-hidden="true" />
      <div className="absolute -top-64 -right-64 -z-10 size-[54rem] rounded-full border border-primary/10" aria-hidden="true" />
      <div className="absolute -top-40 -right-40 -z-10 size-[42rem] rounded-full border border-dashed border-primary/15" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 pt-12 pb-10 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
          <div>
            <Eyebrow className="sig-rise">STS visa desk</Eyebrow>
            <h1
              id="visa-hero-title"
              className="sig-rise mt-6 font-heading text-[clamp(2.5rem,4.7vw,4.2rem)] leading-[1] font-semibold tracking-[-0.045em] text-foreground [animation-delay:100ms]"
            >
              Visas from Somalia,
              <span className={cn(SERIF_ACCENT, "mt-1 block text-[1.05em] text-primary")}>checked before submission.</span>
            </h1>
            <dl className="sig-rise mt-10 grid max-w-lg grid-cols-3 divide-x divide-border border-y border-border py-5 [animation-delay:200ms]">
              <div className="pr-4">
                <dt className="text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">Destinations</dt>
                <dd className="mt-2 font-heading text-lg font-bold tabular-nums">{destinations}</dd>
              </div>
              <div className="px-4">
                <dt className="text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">Fees from</dt>
                <dd className="mt-2 font-heading text-lg font-bold tabular-nums">{lowest ? fmtMoney(lowest.price, lowest.currency) : "—"}</dd>
              </div>
              <div className="pl-4">
                <dt className="text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">Review</dt>
                <dd className="mt-2 font-heading text-lg font-bold">Every file</dd>
              </div>
            </dl>
          </div>

          {showcase.length > 0 ? (
            <div className="relative mx-auto hidden h-[28rem] w-full max-w-[27rem] sm:block lg:mr-0" aria-hidden="true">
              <div className="absolute top-0 right-6 size-[18rem] overflow-hidden rounded-full ring-8 ring-card">
                <Image src="/marketing/blue-mosque.webp" alt="" fill sizes="288px" className="object-cover object-[center_30%]" />
                <div className="absolute inset-0 bg-linear-to-t from-ink/25 to-transparent" />
              </div>
              <div className="sig-spin-slow absolute -top-8 right-[-0.5rem] size-[22rem] rounded-full border border-dashed border-primary/30" />
              {showcase.map((visa, i) => (
                <VisaPass
                  key={visa.id}
                  visa={visa}
                  className={CARD_LAYOUT[i].className}
                  style={{ "--sig-rotate": CARD_LAYOUT[i].rotate, animationDelay: CARD_LAYOUT[i].delay } as React.CSSProperties}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="relative z-10 mt-12 rounded-[2rem] bg-card p-5 shadow-[0_40px_80px_-50px_rgba(8,26,23,0.5)] ring-1 ring-border sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 font-heading text-lg font-semibold">
              <Globe2 className="size-5 text-primary" strokeWidth={1.6} aria-hidden="true" /> Where are you travelling?
            </h2>
            <a
              href="#visa-results"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              All destinations <ArrowDown className="size-3.5" aria-hidden="true" />
            </a>
          </div>
          {search}
        </div>

        <ul className="mt-8 flex flex-wrap justify-center gap-x-10 gap-y-3 text-[0.8125rem] font-medium text-muted-foreground">
          {[
            { icon: ShieldCheck, label: "ISO 9001:2015 certified" },
            { icon: FileCheck2, label: "Document review" },
            { icon: Headphones, label: "Support in Somali" },
            { icon: Wallet, label: "EVC Plus, bank & card" },
          ].map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-2">
              <Icon className="size-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Popular destinations ────────────────────────────────────────────────── */

export function VisaPopular({ visas, visaHref }: { visas: VisaType[]; visaHref: (id: string) => string }) {
  if (visas.length === 0) return null;
  return (
    <section aria-labelledby="visa-popular-title">
      <Reveal className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>Popular</Eyebrow>
          <h2 id="visa-popular-title" className={cn(DISPLAY_H2, "mt-5")}>
            Places worth <span className={cn(SERIF_ACCENT, "text-primary")}>the paperwork.</span>
          </h2>
        </div>
        <a
          href="#visa-results"
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-auto"
        >
          Compare all visas <ArrowDown className="size-4" aria-hidden="true" />
        </a>
      </Reveal>
      <ul className="scrollbar-none -mx-4 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 min-[480px]:mx-0 min-[480px]:grid min-[480px]:grid-cols-2 min-[480px]:gap-5 min-[480px]:overflow-visible min-[480px]:px-0 min-[480px]:pb-0 lg:grid-cols-4">
        {visas.map((visa, i) => {
          const photo = visaCardImage(visa);
          return (
            <li key={visa.id} className="w-[78%] shrink-0 snap-start min-[480px]:w-auto">
              <Reveal delay={(i % 4) * 70} className="h-full">
                <Link
                  href={visaHref(visa.id)}
                  className="group relative isolate flex aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-pine text-white transition-transform duration-500 hover:-translate-y-1.5 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  {photo ? (
                    <Image
                      src={photo}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 480px) 50vw, 100vw"
                      unoptimized={!photo.startsWith("/")}
                      className="-z-10 object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
                    />
                  ) : null}
                  <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink/90 via-ink/20 to-ink/10" aria-hidden="true" />
                  <span className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-white/15 py-1.5 pr-3 pl-1.5 text-xs font-semibold ring-1 ring-white/25 backdrop-blur-md">
                    <Flag code={visa.destination_country_code} className="text-base ring-0" />
                    {processingText(visa)}
                  </span>
                  <div className="mt-auto w-full p-6">
                    <h3 className="font-heading text-2xl font-semibold tracking-tight">{countryName(visa.destination_country_code)}</h3>
                    <p className="mt-1 truncate text-sm text-white/70">{visa.name}</p>
                    <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-4">
                      <span className="text-sm">
                        <span className="text-white/60">From </span>
                        <span className="font-heading text-lg font-bold tabular-nums">{fmtMoney(visa.price, visa.currency)}</span>
                      </span>
                      <span className="grid size-10 place-items-center rounded-full bg-white text-ink transition-transform duration-300 group-hover:rotate-45" aria-hidden="true">
                        <ArrowUpRight className="size-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ── Comparison catalog ──────────────────────────────────────────────────── */

export function VisaCatalog({
  visas,
  country,
  passport,
  visaHref,
  empty,
}: {
  visas: VisaType[];
  country?: string;
  passport: string | null;
  visaHref: (id: string) => string;
  empty: React.ReactNode;
}) {
  return (
    <section id="visa-results" aria-labelledby="visa-results-heading" className="scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="visa-results-heading" className="font-heading text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-semibold tracking-[-0.035em]">
          {country ? `Visas for “${country}”` : "Compare every visa"}
        </h2>
        {visas.length > 0 ? (
          <p className="text-sm text-muted-foreground tabular-nums">
            {visas.length} visa{visas.length === 1 ? "" : "s"}
          </p>
        ) : null}
      </div>

      {visas.length === 0 ? (
        <div className="mt-8">{empty}</div>
      ) : (
        <div className="mt-8 overflow-hidden rounded-[1.75rem] bg-card ring-1 ring-border">
          <table className="hidden w-full text-left text-sm lg:table">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                <th scope="col" className="py-4 pr-4 pl-7 font-semibold">Destination</th>
                <th scope="col" className="px-4 py-4 font-semibold">Visa</th>
                <th scope="col" className="px-4 py-4 font-semibold">Processing</th>
                <th scope="col" className="px-4 py-4 font-semibold">Stay</th>
                <th scope="col" className="px-4 py-4 font-semibold">Validity</th>
                <th scope="col" className="px-4 py-4 font-semibold">Entry</th>
                <th scope="col" className="px-4 py-4 text-right font-semibold">Fee from</th>
                <th scope="col" className="py-4 pr-7 pl-4"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visas.map((visa) => (
                <tr key={visa.id} className="group transition-colors hover:bg-secondary/40">
                  <td className="py-5 pr-4 pl-7">
                    <span className="flex items-center gap-3 font-medium">
                      <Flag code={visa.destination_country_code} className="text-xl" />
                      {countryName(visa.destination_country_code)}
                    </span>
                  </td>
                  <td className="px-4 py-5">
                    <Link
                      href={visaHref(visa.id)}
                      className="rounded-sm font-heading font-semibold hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {visa.name}
                    </Link>
                    {passport ? (
                      <div className="mt-1.5">
                        <VisaRequirementBadge destinationCountryName={countryName(visa.destination_country_code)} nationalityCode={passport} />
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-5 text-muted-foreground tabular-nums">{processingText(visa)}</td>
                  <td className="px-4 py-5 text-muted-foreground tabular-nums">{visa.stay_days ? `${visa.stay_days} days` : "—"}</td>
                  <td className="px-4 py-5 text-muted-foreground tabular-nums">{visa.validity_days ? `${visa.validity_days} days` : "—"}</td>
                  <td className="px-4 py-5 text-muted-foreground">{entryLabel(visa)}</td>
                  <td className="px-4 py-5 text-right font-heading text-base font-bold tabular-nums">{fmtMoney(visa.price, visa.currency)}</td>
                  <td className="py-5 pr-7 pl-4 text-right">
                    <Link
                      href={visaHref(visa.id)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-secondary px-4 text-[0.8125rem] font-semibold text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      View <ArrowRight className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">{visa.name}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-border lg:hidden">
            {visas.map((visa) => (
              <li key={visa.id}>
                <Link
                  href={visaHref(visa.id)}
                  className="flex items-center gap-4 p-5 transition-colors hover:bg-secondary/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                >
                  <Flag code={visa.destination_country_code} className="text-[1.75rem]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground">{countryName(visa.destination_country_code)}</span>
                    <span className="block truncate font-heading font-semibold">{visa.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground tabular-nums">
                      {processingText(visa)}
                      {visa.stay_days ? ` · ${visa.stay_days}-day stay` : ""} · {entryLabel(visa)} entry
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[0.6875rem] text-muted-foreground">From</span>
                    <span className="font-heading font-bold tabular-nums">{fmtMoney(visa.price, visa.currency)}</span>
                  </span>
                </Link>
                {passport ? (
                  <div className="px-5 pb-4 pl-[4.75rem]">
                    <VisaRequirementBadge destinationCountryName={countryName(visa.destination_country_code)} nationalityCode={passport} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
