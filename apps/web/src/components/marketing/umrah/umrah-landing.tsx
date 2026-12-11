import Image from "next/image";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  BusFront,
  CalendarDays,
  Check,
  Phone,
  Plane,
  Tag,
  UsersRound,
} from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { GeometricPattern, OrnamentRule } from "@/components/marketing/signature/geometric-pattern";
import { DepartureBoard, byNextDeparture } from "@/components/marketing/umrah/departure-board";
import { DISPLAY_H2, Eyebrow, SERIF_ACCENT } from "@/components/marketing/signature/typography";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL } from "@/lib/marketing-nav";
import type { PackageCardData } from "@/modules/umrah/components/package-card";
import { UMRAH_TIERS } from "@/modules/umrah/services";
import { cn } from "@/lib/utils";

type Catalog = PackageCardData[] | null;

function whole(amount: number) {
  return amount.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function cheapest(packages: PackageCardData[]) {
  return packages.reduce<PackageCardData | null>((min, p) => (!min || p.base_price < min.base_price ? p : min), null);
}

/* ── Hero ────────────────────────────────────────────────────────────────── */

export function UmrahHero({ packages }: { packages: Catalog }) {
  const list = packages ?? [];
  const next = byNextDeparture(list).find((p) => p.nextDeparture) ?? null;
  const from = cheapest(list);
  const scheduled = list.filter((p) => p.nextDeparture).length;
  const nextDate = next?.nextDeparture ? parseISO(next.nextDeparture.departure_date) : null;
  const seats = next?.nextDeparture
    ? Math.max(0, next.nextDeparture.total_seats - next.nextDeparture.booked_seats - next.nextDeparture.offline_seats)
    : null;

  const facts = [
    from ? { label: "From, per pilgrim", value: `${from.currency} ${whole(from.base_price)}` } : { label: "Travel", value: "Group or private" },
    nextDate ? { label: "Next departure", value: format(nextDate, "d MMM yyyy") } : { label: "Hotels", value: "Makkah & Madinah" },
    scheduled > 0 ? { label: "Scheduled", value: `${scheduled} departure${scheduled === 1 ? "" : "s"}` } : { label: "Support", value: "Somali-speaking" },
  ];

  return (
    <section aria-labelledby="umrah-hero-title" className="relative isolate overflow-hidden bg-ink text-white">
      <Image src="/marketing/umrah-hero.webp" alt="" fill preload sizes="100vw" className="-z-20 object-cover opacity-45" />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-ink via-ink/85 to-ink/50" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-linear-to-t from-ink to-transparent" aria-hidden="true" />
      <GeometricPattern id="umrah-hero-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.05]" />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 sm:py-20 lg:min-h-[46rem] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:px-8 lg:py-24">
        <div>
          <p lang="ar" dir="rtl" className="sig-rise text-left font-islamic text-[1.75rem] leading-[1.6] text-gold-soft sm:text-[2.1rem]">
            لَبَّيْكَ اللَّهُمَّ عُمْرَةً
          </p>
          <OrnamentRule className="sig-rise mt-3 [animation-delay:80ms]" />
          <h1
            id="umrah-hero-title"
            className="sig-rise mt-7 font-heading text-[clamp(2.75rem,6vw,5.4rem)] leading-[0.98] font-semibold tracking-[-0.045em] [animation-delay:140ms]"
          >
            From Somalia,
            <span className={cn(SERIF_ACCENT, "mt-1 block text-[1.06em] leading-[1] text-gold-soft")}>to the Haramain.</span>
          </h1>
          <div className="sig-rise mt-10 flex flex-wrap gap-3 [animation-delay:220ms]">
            <Link
              href="#umrah-departures"
              className="inline-flex min-h-13 items-center gap-3 rounded-full bg-gold-soft px-7 text-sm font-semibold text-ink transition-colors hover:bg-[#f1dbb0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-soft"
            >
              View departures <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/umrah/private"
              className="inline-flex min-h-13 items-center gap-3 rounded-full px-7 text-sm font-semibold ring-1 ring-white/30 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Plan a private Umrah
            </Link>
          </div>
          <dl className="sig-rise mt-12 grid max-w-xl grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-5 [animation-delay:300ms]">
            {facts.map((fact) => (
              <div key={fact.label} className="px-4 first:pl-0">
                <dt className="text-[0.6875rem] font-medium tracking-wide text-white/55 uppercase">{fact.label}</dt>
                <dd className="mt-1.5 font-heading text-base font-semibold tabular-nums sm:text-lg">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-[29rem] lg:mr-0">
          <div className="absolute -inset-4 rounded-t-full rounded-b-[2.5rem] border border-gold-soft/25" aria-hidden="true" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-t-full rounded-b-[2rem] bg-pine shadow-[0_50px_100px_-40px_rgba(0,0,0,0.8)] ring-1 ring-gold-soft/30">
            <Image
              src="/marketing/umrah-tiers/standard-v1.webp"
              alt="Masjid al-Haram in Makkah at twilight"
              fill
              sizes="(min-width: 1024px) 464px, 90vw"
              className="sig-kenburns object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-t from-ink/70 via-transparent to-transparent" aria-hidden="true" />
          </div>

          <div className="absolute -top-2 -left-3 size-28 overflow-hidden rounded-full shadow-2xl ring-4 ring-ink sm:-left-10 sm:size-36">
            <Image src="/marketing/madinah.webp" alt="Al-Masjid an-Nabawi in Madinah" fill sizes="144px" className="object-cover object-[62%_center]" />
          </div>

          {next && nextDate ? (
            <Link
              href={`/umrah/${next.slug}`}
              className="sig-float group absolute -bottom-8 left-1/2 flex w-[calc(100%-1rem)] max-w-[22rem] -translate-x-1/2 items-center gap-4 rounded-2xl bg-white/10 p-3 pr-5 ring-1 ring-white/20 backdrop-blur-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-soft sm:-left-12 sm:translate-x-0 lg:-left-16"
            >
              <span className="grid w-14 shrink-0 place-items-center rounded-xl bg-gold-soft py-2 text-ink">
                <span className="text-[0.625rem] font-bold tracking-[0.16em] uppercase">{format(nextDate, "MMM")}</span>
                <span className="font-editorial text-[1.75rem] leading-none">{format(nextDate, "d")}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.6875rem] font-medium tracking-wide text-white/60 uppercase">Next departure</span>
                <span className="block truncate font-heading text-sm font-semibold">{next.name}</span>
                {seats !== null ? (
                  <span className="block text-xs text-gold-soft">{seats === 0 ? "Sold out" : `${seats} seat${seats === 1 ? "" : "s"} left`}</span>
                ) : null}
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-white/70 transition-transform group-hover:rotate-45" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/* ── Two ways to travel ──────────────────────────────────────────────────── */

const PATHS = [
  {
    href: "/umrah/group",
    kicker: "Travel together",
    title: "Group Umrah",
    image: "/about/umrah-group-restored-v1.webp",
    alt: "An STS pilgrim group gathered in Makkah",
    features: [
      { icon: Tag, label: "One price per pilgrim" },
      { icon: CalendarDays, label: "Scheduled departures" },
      { icon: Building2, label: "Package hotels" },
      { icon: UsersRound, label: "Group guide" },
    ],
    cta: "See group packages",
  },
  {
    href: "/umrah/private",
    kicker: "Travel your way",
    title: "Private Umrah",
    image: "/marketing/umrah-private-restored-v1.webp",
    alt: "Two pilgrims walking through a mosque courtyard",
    features: [
      { icon: CalendarDays, label: "Your travel dates" },
      { icon: BedDouble, label: "Your hotel standard" },
      { icon: Plane, label: "Flights on request" },
      { icon: UsersRound, label: "Your own party" },
    ],
    cta: "Plan a private Umrah",
  },
];

export function UmrahPaths() {
  return (
    <section aria-labelledby="umrah-paths-title" className="bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <Eyebrow>Two ways to go</Eyebrow>
          <h2 id="umrah-paths-title" className={cn(DISPLAY_H2, "mt-5")}>
            Your Umrah. <span className={cn(SERIF_ACCENT, "text-primary")}>Your way.</span>
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {PATHS.map((path, i) => (
            <Reveal key={path.href} delay={i * 100}>
              <Link
                href={path.href}
                className="group flex h-full flex-col overflow-hidden rounded-[2rem] bg-card ring-1 ring-border transition-shadow duration-300 hover:shadow-[0_40px_80px_-50px_rgba(8,26,23,0.55)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
                  <Image
                    src={path.image}
                    alt={path.alt}
                    fill
                    sizes="(min-width: 768px) 46vw, 100vw"
                    className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05] motion-reduce:transition-none"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-ink/60 via-transparent to-transparent" aria-hidden="true" />
                  <span className="absolute bottom-5 left-6 font-editorial text-6xl leading-none text-white/90">0{i + 1}</span>
                </div>
                <div className="flex flex-1 flex-col p-7 sm:p-9">
                  <p className="text-xs font-semibold tracking-[0.22em] text-primary uppercase">{path.kicker}</p>
                  <h3 className="mt-2 font-heading text-3xl font-semibold tracking-tight">{path.title}</h3>
                  <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-3.5">
                    {path.features.map((feature) => (
                      <li key={feature.label} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                        <feature.icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        {feature.label}
                      </li>
                    ))}
                  </ul>
                  <span className="mt-8 flex items-center justify-between border-t border-border pt-5 text-sm font-semibold text-primary">
                    {path.cta}
                    <span className="grid size-10 place-items-center rounded-full bg-secondary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Departures board ────────────────────────────────────────────────────── */

export function UmrahDepartures({ packages }: { packages: Catalog }) {
  const upcoming = byNextDeparture(packages ?? []).slice(0, 6);
  return (
    <section id="umrah-departures" aria-labelledby="umrah-departures-title" className="scroll-mt-28 bg-sand py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Eyebrow>Group departures</Eyebrow>
            <h2 id="umrah-departures-title" className={cn(DISPLAY_H2, "mt-5")}>
              Upcoming <span className={cn(SERIF_ACCENT, "text-primary")}>departures.</span>
            </h2>
          </div>
          <Link
            href="/umrah/group"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-auto"
          >
            All group packages <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Reveal>

        <Reveal className="mt-10">
          {packages === null ? (
            <p role="status" className="rounded-[1.75rem] bg-card p-8 text-sm text-muted-foreground ring-1 ring-border">
              Umrah packages are temporarily unavailable.
            </p>
          ) : upcoming.length > 0 ? (
            <div className="overflow-hidden rounded-[1.75rem] bg-card shadow-[0_30px_70px_-50px_rgba(8,26,23,0.45)] ring-1 ring-border">
              <DepartureBoard packages={upcoming} tone="light" />
            </div>
          ) : (
            <div className="flex flex-col items-start gap-5 rounded-[1.75rem] bg-card p-8 ring-1 ring-border sm:flex-row sm:items-center sm:justify-between">
              <p className="font-heading text-xl font-semibold">No group departures are scheduled.</p>
              <Link
                href="/umrah/private"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Plan a private Umrah <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}

/* ── Standards ───────────────────────────────────────────────────────────── */

const TIER_IMAGES: Record<string, { image: string; alt: string }> = {
  basic: { image: "/marketing/umrah-tiers/economy-v1.webp", alt: "Illustration of the Prophet’s Mosque courtyard in Madinah" },
  standard: { image: "/marketing/umrah-tiers/standard-v1.webp", alt: "Illustration of the Grand Mosque in Makkah at twilight" },
  premium: { image: "/marketing/umrah-tiers/vip-v1.webp", alt: "Illustrative lounge overlooking Makkah at sunset" },
};

export function UmrahTiers({ packages }: { packages: Catalog }) {
  return (
    <section aria-labelledby="umrah-tiers-title" className="bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <Eyebrow>Package standards</Eyebrow>
          <h2 id="umrah-tiers-title" className={cn(DISPLAY_H2, "mt-5")}>
            Choose your <span className={cn(SERIF_ACCENT, "text-primary")}>standard.</span>
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {UMRAH_TIERS.map((tier, i) => {
            const art = TIER_IMAGES[tier.value];
            const inTier = (packages ?? []).filter((p) => (p.tier ?? "").toLowerCase() === tier.value);
            const from = cheapest(inTier);
            return (
              <Reveal key={tier.value} delay={i * 90}>
                <Link
                  href={inTier.length > 0 ? `/umrah/group#tier-${tier.value}` : "/umrah/private"}
                  className="group relative isolate flex aspect-[3/4] overflow-hidden rounded-[2rem] bg-ink text-white focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary md:aspect-[3/4.4]"
                >
                  {art ? (
                    <Image
                      src={art.image}
                      alt={art.alt}
                      fill
                      sizes="(min-width: 768px) 31vw, 100vw"
                      className="-z-10 object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05] motion-reduce:transition-none"
                    />
                  ) : null}
                  <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/45 to-transparent" aria-hidden="true" />
                  <span className="absolute top-6 left-6 font-editorial text-2xl text-gold-soft">0{i + 1}</span>
                  <div className="mt-auto p-7 sm:p-8">
                    <h3 className="font-heading text-3xl font-semibold tracking-tight">{tier.label}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-white/75">{tier.blurb}</p>
                    <div className="mt-6 flex items-center justify-between border-t border-white/15 pt-5">
                      <span className="text-sm">
                        {from ? (
                          <>
                            <span className="text-white/60">From </span>
                            <span className="font-heading text-lg font-bold tabular-nums">
                              {from.currency} {whole(from.base_price)}
                            </span>
                          </>
                        ) : (
                          <span className="font-semibold text-gold-soft">On request</span>
                        )}
                      </span>
                      <span className="grid size-10 place-items-center rounded-full bg-white/15 ring-1 ring-white/25 backdrop-blur-md transition-all group-hover:rotate-45 group-hover:bg-gold-soft group-hover:text-ink" aria-hidden="true">
                        <ArrowUpRight className="size-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── The rites ───────────────────────────────────────────────────────────── */

const RITES = [
  { arabic: "الإحرام", name: "Ihram", detail: "Intention and the talbiyah at the Miqat, in the garments of ihram." },
  { arabic: "الطواف", name: "Tawaf", detail: "Seven circuits of the Kaaba, beginning at the Black Stone." },
  { arabic: "السعي", name: "Sa‘i", detail: "Seven passes between the hills of Safa and Marwah." },
  { arabic: "الحلق أو التقصير", name: "Halq or Taqsir", detail: "Shaving or trimming the hair, which completes the Umrah." },
];

export function UmrahRites() {
  return (
    <section aria-labelledby="umrah-rites-title" className="relative isolate overflow-hidden bg-pine py-20 text-white sm:py-28">
      <GeometricPattern id="umrah-rites-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.05]" size={80} />
      <div className="absolute top-1/2 left-1/2 -z-10 size-[56rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(232,204,145,0.10),transparent_60%)]" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow tone="dark" className="justify-center">The rites of Umrah</Eyebrow>
          <h2 id="umrah-rites-title" className={cn(DISPLAY_H2, "mt-5")}>
            Four rites. <span className={cn(SERIF_ACCENT, "text-gold-soft")}>One Umrah.</span>
          </h2>
        </Reveal>
        <ol className="mt-16 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {RITES.map((rite, i) => (
            <li key={rite.name} className="relative flex flex-col bg-pine p-8 sm:p-9">
              <Reveal delay={i * 90} className="flex h-full flex-col">
                <span className="font-editorial text-lg text-gold-soft/70 tabular-nums">0{i + 1}</span>
                <p lang="ar" dir="rtl" className="mt-6 min-h-[4.5rem] text-left font-islamic text-[2.5rem] leading-[1.4] text-gold-soft">
                  {rite.arabic}
                </p>
                <h3 className="mt-4 font-heading text-xl font-semibold tracking-tight">{rite.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{rite.detail}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Hotels and transport ────────────────────────────────────────────────── */

const STAYS = [
  {
    id: "umrah-hotels",
    kicker: "Where you stay",
    title: "Hotels in Makkah & Madinah",
    icon: Building2,
    features: ["Twin, triple & quad rooms", "Air-conditioned", "24-hour reception"],
    photos: [
      { image: "hotel-view-v1.webp", title: "Rooms with a view", detail: "Selected rooms, subject to availability", alt: "Three-bed room with turquoise furnishings and a window facing the Makkah clock tower" },
      { image: "triple-room-v1.webp", title: "Triple rooms", detail: "Three single beds", alt: "Three single beds with turquoise runners beside a curtained window" },
      { image: "quad-room-v1.webp", title: "Quadruple rooms", detail: "Shared accommodation for four", alt: "Hotel room with single beds, bedside lamps and a city-facing window" },
      { image: "hotel-lobby-v1.webp", title: "Reception & lounge", detail: "Open around the clock", alt: "Hotel lobby with marble floors, upholstered sofas and ceiling lights" },
    ],
  },
  {
    id: "umrah-transport",
    kicker: "How you move",
    title: "Transport between the holy cities",
    icon: BusFront,
    features: ["Airport ↔ hotel", "Makkah ↔ Madinah", "Ziyarah trips"],
    photos: [
      { image: "intercity-coach-v1.webp", title: "Makkah ↔ Madinah", detail: "Intercity coach transfers", alt: "Bronze intercity coach with luggage compartments and tinted windows" },
      { image: "modern-coach-v1.webp", title: "Modern coaches", detail: "Air-conditioned group transport", alt: "Green and black touring coach parked outside a transport depot" },
      { image: "airport-pickup-v1.webp", title: "Airport pick-up", detail: "Airport-to-hotel transfers", alt: "Pilgrims with luggage boarding a white coach at the airport" },
      { image: "private-car-v1.webp", title: "Private car", detail: "On request, additional charge", alt: "White Toyota sedan parked beside a sandstone-colored wall" },
    ],
  },
];

export function UmrahStays() {
  return (
    <section aria-label="Umrah hotels and transport" className="bg-background py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-20 px-4 sm:px-6 lg:px-8">
        {STAYS.map((block, b) => (
          <div key={block.id} className="grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-14">
            <Reveal className={cn("lg:self-center", b % 2 === 1 && "lg:order-2")}>
              <Eyebrow>{block.kicker}</Eyebrow>
              <h2 id={block.id} className="mt-5 font-heading text-[clamp(1.9rem,3.2vw,2.75rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
                {block.title}
              </h2>
              <ul className="mt-8 grid gap-3.5">
                {block.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="grid size-6 place-items-center rounded-full bg-secondary text-primary">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={100} className="grid auto-rows-[10rem] grid-cols-2 gap-3 sm:auto-rows-[11.5rem] sm:grid-cols-3 sm:gap-4">
              {block.photos.map((photo, i) => (
                <figure
                  key={photo.image}
                  className={cn(
                    "group relative isolate overflow-hidden rounded-[1.5rem] bg-secondary",
                    i === 0 && "col-span-2 row-span-2 sm:col-span-3",
                    i === block.photos.length - 1 && "col-span-2 sm:col-span-1"
                  )}
                >
                  <Image
                    src={`/marketing/umrah-services/${photo.image}`}
                    alt={photo.alt}
                    fill
                    sizes={i === 0 ? "(min-width: 1024px) 55vw, 100vw" : "(min-width: 1024px) 18vw, 50vw"}
                    className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05] motion-reduce:transition-none"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-ink/80 via-transparent to-transparent" aria-hidden="true" />
                  <figcaption className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                    <span className="block font-heading text-sm font-semibold sm:text-base">{photo.title}</span>
                    <span className="mt-0.5 block text-xs text-white/70">{photo.detail}</span>
                  </figcaption>
                </figure>
              ))}
            </Reveal>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Booking journey + closing call ──────────────────────────────────────── */

const STEPS = ["Choose your package", "Add pilgrim details", "Deposit or full payment", "Visa & travel confirmation", "Travel with the group"];

export function UmrahJourney() {
  return (
    <section aria-labelledby="umrah-journey-title" className="bg-sand py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <Eyebrow>Booking</Eyebrow>
          <h2 id="umrah-journey-title" className={cn(DISPLAY_H2, "mt-5")}>
            From booking <span className={cn(SERIF_ACCENT, "text-primary")}>to the Haram.</span>
          </h2>
        </Reveal>
        <ol className="relative mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
          <span className="absolute top-6 right-[10%] left-[10%] hidden h-px bg-linear-to-r from-transparent via-primary/40 to-transparent lg:block" aria-hidden="true" />
          {STEPS.map((step, i) => (
            <li key={step} className="relative">
              <Reveal delay={i * 80} className="flex items-start gap-4 lg:flex-col lg:items-center lg:text-center">
                <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-card font-editorial text-xl text-primary shadow-sm ring-1 ring-border">
                  {i + 1}
                </span>
                <span className="pt-2.5 font-heading text-base leading-snug font-semibold lg:pt-0">{step}</span>
              </Reveal>
            </li>
          ))}
        </ol>

        <Reveal className="mt-20">
          <div className="relative isolate grid overflow-hidden rounded-[2rem] bg-pine text-white lg:grid-cols-[1.1fr_0.9fr]">
            <GeometricPattern id="umrah-cta-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.06]" />
            <div className="p-8 sm:p-12 lg:p-14">
              <OrnamentRule />
              <h2 className="mt-6 font-heading text-[clamp(2rem,3.6vw,3rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
                Prefer your own dates? <span className={cn(SERIF_ACCENT, "block text-gold-soft")}>Plan a private Umrah.</span>
              </h2>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link
                  href="/umrah/private"
                  className="inline-flex min-h-13 items-center gap-3 rounded-full bg-gold-soft px-7 text-sm font-semibold text-ink transition-colors hover:bg-[#f1dbb0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-soft"
                >
                  Start planning <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <a
                  href={SUPPORT_PHONE_TEL}
                  className="inline-flex min-h-13 items-center gap-2.5 rounded-full px-7 text-sm font-semibold ring-1 ring-white/30 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <Phone className="size-4" aria-hidden="true" /> {SUPPORT_PHONE_DISPLAY}
                </a>
              </div>
            </div>
            <div className="relative min-h-64 lg:min-h-full">
              <Image src="/about/ziyarah-guide.webp" alt="An STS guide leading pilgrims on a ziyarah" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
              <div className="absolute inset-0 bg-linear-to-r from-pine via-pine/20 to-transparent max-lg:bg-linear-to-b" aria-hidden="true" />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
