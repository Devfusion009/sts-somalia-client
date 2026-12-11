import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Headset, Languages, Phone, UsersRound } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { GeometricPattern, OrnamentRule } from "@/components/marketing/signature/geometric-pattern";
import { DepartureBoard, byNextDeparture } from "@/components/marketing/umrah/departure-board";
import { countryName } from "@/lib/countries";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL } from "@/lib/marketing-nav";
import { fmtMoney, processingText } from "@/modules/visa/components/visa-shared";
import { cn } from "@/lib/utils";
import { DISPLAY_H2, Eyebrow, SERIF_ACCENT } from "@/components/marketing/signature/typography";
import { loadFeaturedUmrah, loadVisaCatalog } from "./home-data";

/* ── Services bento ──────────────────────────────────────────────────────── */

function TileArrow() {
  return (
    <span
      className="absolute top-5 right-5 grid size-11 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md transition-all duration-300 group-hover:rotate-45 group-hover:bg-white group-hover:text-ink"
      aria-hidden="true"
    >
      <ArrowUpRight className="size-4" />
    </span>
  );
}

const TILE = "group relative isolate flex overflow-hidden rounded-[1.75rem] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary";
const TILE_IMAGE = "object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05] motion-reduce:transition-none";

export function HomeServices() {
  return (
    <section aria-labelledby="home-services-title" className="bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Eyebrow>What we do</Eyebrow>
            <h2 id="home-services-title" className={cn(DISPLAY_H2, "mt-5 max-w-3xl")}>
              One team. <span className={cn(SERIF_ACCENT, "text-primary")}>Every part of the trip.</span>
            </h2>
          </div>
          <Link
            href="/about"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-auto"
          >
            About STS <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Reveal>

        <Reveal className="mt-12 grid auto-rows-[17rem] gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:grid-rows-[16.5rem_16.5rem_12.5rem]">
          <Link href="/umrah" className={cn(TILE, "bg-pine text-white sm:col-span-2 sm:row-span-2 lg:col-span-5")}>
            <Image src="/marketing/umrah-tiers/standard-v1.webp" alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className={TILE_IMAGE} />
            <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/35 to-transparent" aria-hidden="true" />
            <div className="relative mt-auto p-7 sm:p-9">
              <p className="text-xs font-semibold tracking-[0.22em] text-gold-soft uppercase">Umrah</p>
              <h3 className="mt-3 max-w-sm font-heading text-[1.75rem] leading-[1.1] font-semibold tracking-tight sm:text-[2.1rem]">
                Group departures and private journeys to the <span className={SERIF_ACCENT}>Haramain.</span>
              </h3>
              <p className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-white/80">
                {["Visa", "Flights", "Hotels near the Haram", "Ground transport"].map((item) => (
                  <span key={item} className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15 backdrop-blur-sm">{item}</span>
                ))}
              </p>
            </div>
            <TileArrow />
          </Link>

          <Link href="/flights" className={cn(TILE, "bg-ink text-white sm:col-span-2 lg:col-span-7")}>
            <Image src="/marketing/sts-flight-campaign-v1.webp" alt="" fill sizes="(min-width: 1024px) 58vw, 100vw" className={cn(TILE_IMAGE, "object-[center_40%]")} />
            <div className="absolute inset-0 bg-linear-to-r from-ink/90 via-ink/40 to-transparent" aria-hidden="true" />
            <div className="relative mt-auto max-w-md p-7 sm:p-9">
              <p className="text-xs font-semibold tracking-[0.22em] text-gold-soft uppercase">Flights</p>
              <h3 className="mt-3 font-heading text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
                Domestic Somali routes and international tickets
              </h3>
              <p className="mt-4 text-[0.8125rem] text-white/70">Turkish · Emirates · Qatar · Ethiopian · flydubai</p>
            </div>
            <TileArrow />
          </Link>

          <Link href="/visa" className={cn(TILE, "bg-sand text-foreground ring-1 ring-border lg:col-span-4")}>
            <div className="pointer-events-none absolute -top-6 -right-6 grid size-40 rotate-12 place-items-center rounded-full border-2 border-dashed border-primary/25 transition-transform duration-700 group-hover:rotate-[30deg] motion-reduce:transition-none" aria-hidden="true">
              <span className="grid size-28 place-items-center rounded-full border border-primary/20 text-center font-heading text-[0.625rem] leading-relaxed font-bold tracking-[0.2em] text-primary/60 uppercase">
                STS<br />Checked
              </span>
            </div>
            <div className="pointer-events-none absolute right-24 bottom-24 grid size-20 -rotate-12 place-items-center rounded-full border border-dashed border-brand-accent/40 font-heading text-sm font-bold tracking-widest text-brand-accent/60" aria-hidden="true">
              IST
            </div>
            <div className="relative mt-auto p-7">
              <p className="text-xs font-semibold tracking-[0.22em] text-primary uppercase">Visa</p>
              <h3 className="mt-3 font-heading text-2xl leading-tight font-semibold tracking-tight">Applications checked before submission</h3>
            </div>
            <span className="absolute top-5 left-7 grid size-11 place-items-center rounded-full bg-card text-foreground ring-1 ring-border transition-all duration-300 group-hover:rotate-45 group-hover:bg-primary group-hover:text-primary-foreground" aria-hidden="true">
              <ArrowUpRight className="size-4" />
            </span>
          </Link>

          <Link href="/hotels" className={cn(TILE, "bg-ink text-white lg:col-span-3")}>
            <Image src="/marketing/hotels-panorama.webp" alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className={TILE_IMAGE} />
            <div className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/25 to-transparent" aria-hidden="true" />
            <div className="relative mt-auto p-7">
              <p className="text-xs font-semibold tracking-[0.22em] text-gold-soft uppercase">Hotels</p>
              <h3 className="mt-3 font-heading text-2xl leading-tight font-semibold tracking-tight">Partner rates, home and abroad</h3>
            </div>
            <TileArrow />
          </Link>

          <Link href="/events" className={cn(TILE, "bg-ink text-white sm:col-span-2 lg:col-span-12")}>
            <Image src="/marketing/events-hero.webp" alt="" fill sizes="100vw" className={cn(TILE_IMAGE, "object-[center_45%]")} />
            <div className="absolute inset-0 bg-linear-to-r from-ink/90 via-ink/55 to-ink/10" aria-hidden="true" />
            <div className="relative flex w-full flex-col justify-end gap-4 p-7 sm:flex-row sm:items-end sm:justify-between sm:p-9">
              <div>
                <p className="text-xs font-semibold tracking-[0.22em] text-gold-soft uppercase">Events &amp; Halls</p>
                <h3 className="mt-3 font-heading text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
                  Wedding halls and conference venues in Mogadishu
                </h3>
              </div>
              <span className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full bg-white px-5 text-sm font-semibold text-ink sm:self-auto">
                Browse venues <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Umrah spotlight ─────────────────────────────────────────────────────── */

export async function HomeUmrahSpotlight() {
  const packages = await loadFeaturedUmrah();
  const upcoming = byNextDeparture(packages ?? []).slice(0, 3);

  return (
    <section aria-labelledby="home-umrah-title" className="relative isolate overflow-hidden bg-pine py-20 text-white sm:py-28">
      <GeometricPattern id="home-umrah-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.06]" />
      <div className="absolute -top-40 -left-40 -z-10 size-[42rem] rounded-full bg-[radial-gradient(circle,rgba(232,204,145,0.14),transparent_65%)]" aria-hidden="true" />
      <div className="absolute -right-56 -bottom-56 -z-10 size-[40rem] rounded-full border border-gold-soft/10" aria-hidden="true" />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-8">
        <Reveal>
          <p lang="ar" dir="rtl" className="text-left font-islamic text-[1.75rem] leading-[1.6] text-gold-soft sm:text-[2rem]">
            لَبَّيْكَ اللَّهُمَّ عُمْرَةً
          </p>
          <OrnamentRule className="mt-3" />
          <h2 id="home-umrah-title" className={cn(DISPLAY_H2, "mt-7")}>
            Umrah from Somalia, <span className={cn(SERIF_ACCENT, "block text-gold-soft")}>to the Haramain.</span>
          </h2>
          <ul className="mt-9 grid gap-4 text-sm text-white/80 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {[
              { icon: UsersRound, label: "Group departures" },
              { icon: Languages, label: "Somali-speaking guide" },
              { icon: Headset, label: "Desk in Mogadishu" },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-gold-soft/30">
                  <Icon className="size-4 text-gold-soft" aria-hidden="true" />
                </span>
                {label}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/umrah"
              className="inline-flex min-h-13 items-center gap-3 rounded-full bg-gold-soft px-7 text-sm font-semibold text-ink transition-colors hover:bg-[#f1dbb0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-soft"
            >
              Explore Umrah <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/umrah/private"
              className="inline-flex min-h-13 items-center gap-3 rounded-full px-7 text-sm font-semibold text-white ring-1 ring-white/30 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Plan a private Umrah
            </Link>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="rounded-[2rem] bg-white/[0.035] p-2 ring-1 ring-white/10 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 sm:px-6">
              <p className="text-xs font-semibold tracking-[0.22em] text-white/60 uppercase">{upcoming.length > 0 ? "Upcoming departures" : "Package standards"}</p>
              <Link href="/umrah/group" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-gold-soft hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-soft">
                All packages <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            {packages === null ? (
              <p role="status" className="px-6 pb-8 text-sm text-white/70">Umrah packages are temporarily unavailable.</p>
            ) : upcoming.length > 0 ? (
              <div className="overflow-hidden rounded-[1.6rem] bg-ink/40 ring-1 ring-white/5">
                <DepartureBoard packages={upcoming} tone="dark" />
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { name: "Basic", image: "/marketing/umrah-tiers/economy-v1.webp" },
                  { name: "Standard", image: "/marketing/umrah-tiers/standard-v1.webp" },
                  { name: "Premium", image: "/marketing/umrah-tiers/vip-v1.webp" },
                ].map((tier) => (
                  <Link key={tier.name} href="/umrah/private" className="group relative isolate flex aspect-[4/5] overflow-hidden rounded-[1.5rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-soft">
                    <Image src={tier.image} alt="" fill sizes="(min-width: 1024px) 18vw, 33vw" className={TILE_IMAGE} />
                    <div className="absolute inset-0 bg-linear-to-t from-ink/90 to-transparent" aria-hidden="true" />
                    <span className="relative mt-auto p-5 font-heading text-lg font-semibold">{tier.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Visa band ───────────────────────────────────────────────────────────── */

type VisaRow = NonNullable<Awaited<ReturnType<typeof loadVisaCatalog>>>[number];

/** One card per destination: its featured visa, else its cheapest. */
function destinationLeads(visas: VisaRow[]) {
  const byCountry = new Map<string, VisaRow>();
  for (const visa of visas) {
    const code = visa.destination_country_code.toUpperCase();
    const current = byCountry.get(code);
    if (!current || (visa.is_featured && !current.is_featured) || (visa.is_featured === current.is_featured && Number(visa.price) < Number(current.price))) {
      byCountry.set(code, visa);
    }
  }
  return [...byCountry.values()].sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || countryName(a.destination_country_code).localeCompare(countryName(b.destination_country_code)));
}

export async function HomeVisaBand() {
  const visas = await loadVisaCatalog();
  if (!visas || visas.length === 0) return null;
  const leads = destinationLeads(visas);
  const shown = leads.slice(0, 6);
  const lowest = visas.reduce((min, v) => (Number(v.price) < Number(min.price) ? v : min), visas[0]);

  return (
    <section aria-labelledby="home-visa-title" className="relative isolate overflow-hidden bg-sand py-20 sm:py-28">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(var(--color-primary)_0.7px,transparent_0.7px)] bg-size-[22px_22px] opacity-[0.08]" aria-hidden="true" />
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:px-8">
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <Eyebrow>Visa desk</Eyebrow>
          <h2 id="home-visa-title" className={cn(DISPLAY_H2, "mt-5")}>
            Visas, <span className={cn(SERIF_ACCENT, "text-primary")}>checked before submission.</span>
          </h2>
          <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-border ring-1 ring-border">
            <div className="bg-card p-5">
              <dt className="text-xs font-medium text-muted-foreground">Destinations</dt>
              <dd className="mt-1 font-editorial text-5xl leading-none tabular-nums">{leads.length}</dd>
            </div>
            <div className="bg-card p-5">
              <dt className="text-xs font-medium text-muted-foreground">Fees from</dt>
              <dd className="mt-2 font-heading text-2xl font-bold tracking-tight tabular-nums">{fmtMoney(lowest.price, lowest.currency)}</dd>
            </div>
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/visa"
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Find your visa <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
          {shown.map((visa, i) => {
            const code = visa.destination_country_code.toLowerCase();
            return (
              <li key={visa.id}>
                <Reveal delay={i * 60} className="h-full">
                  <Link
                    href={`/visa/${visa.id}`}
                    className="group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] bg-card p-4 ring-1 sm:p-6 ring-border transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(8,26,23,0.45)] hover:ring-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <span
                      className="pointer-events-none absolute -top-7 -right-7 grid size-28 rotate-12 place-items-center rounded-full border-2 border-dashed border-primary/20 font-heading text-lg font-bold tracking-[0.18em] text-primary/35 transition-transform duration-700 group-hover:rotate-[32deg] motion-reduce:transition-none"
                      aria-hidden="true"
                    >
                      {visa.destination_country_code.toUpperCase()}
                    </span>
                    <span className={`fi fi-${code} rounded-[3px] text-[1.6rem] shadow-sm ring-1 ring-black/5`} aria-hidden="true" />
                    <h3 className="mt-6 font-heading text-lg font-semibold tracking-tight group-hover:text-primary">{countryName(visa.destination_country_code)}</h3>
                    <p className="mt-1 truncate text-sm text-muted-foreground">{visa.name}</p>
                    <div className="mt-auto flex items-end justify-between gap-3 border-t border-dashed border-border pt-4">
                      <span>
                        <span className="block text-xs text-muted-foreground">{processingText(visa)}</span>
                        <span className="mt-0.5 block font-heading text-xl font-bold tracking-tight tabular-nums">{fmtMoney(visa.price, visa.currency)}</span>
                      </span>
                      <span className="grid size-9 place-items-center rounded-full bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground" aria-hidden="true">
                        <ArrowUpRight className="size-4" />
                      </span>
                    </div>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ── Why STS ─────────────────────────────────────────────────────────────── */

const PROOF = [
  { value: "ISO 9001:2015", label: "Certified quality management" },
  { value: "IATA TIDS", label: "Accredited travel intermediary" },
  { value: "2 offices", label: "Mogadishu and Nairobi" },
  { value: "3 languages", label: "Somali, English and Arabic" },
];

export function HomeWhySts() {
  return (
    <section aria-labelledby="home-why-title" className="bg-background py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <Reveal className="relative">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-secondary">
            <Image
              src="/about/reception.webp"
              alt="Reception of the STS head office in Mogadishu"
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="absolute -bottom-6 left-6 flex items-center gap-3 rounded-2xl bg-card p-4 pr-6 shadow-[0_24px_50px_-28px_rgba(8,26,23,0.5)] ring-1 ring-border sm:left-10">
            <span className="grid size-11 place-items-center rounded-xl bg-pine text-gold-soft">
              <Headset className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-xs text-muted-foreground">Head office</span>
              <span className="block text-sm font-semibold">Sultan Business Park, Mogadishu</span>
            </span>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <Eyebrow>Why STS</Eyebrow>
          <h2 id="home-why-title" className={cn(DISPLAY_H2, "mt-5")}>
            A real office. <span className={cn(SERIF_ACCENT, "block text-primary")}>A team that answers.</span>
          </h2>
          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-8 border-t border-border pt-8">
            {PROOF.map((item) => (
              <div key={item.value}>
                <dt className="font-heading text-xl font-bold tracking-tight sm:text-2xl">{item.value}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{item.label}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href={SUPPORT_PHONE_TEL}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-pine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:bg-primary dark:text-primary-foreground"
            >
              <Phone className="size-4" aria-hidden="true" /> {SUPPORT_PHONE_DISPLAY}
            </a>
            <Link
              href="/about"
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border px-6 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Our credentials <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** Painted while the Umrah catalog loads; same band, same height. */
export function HomeUmrahSpotlightSkeleton() {
  return <section aria-hidden="true" className="h-[40rem] bg-pine" />;
}
