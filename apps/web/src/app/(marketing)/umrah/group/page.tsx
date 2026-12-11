import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarCheck, Landmark, Tag, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { MarketingBreadcrumb } from "@/components/marketing/marketing-breadcrumb";
import { PackageCard } from "@/modules/umrah/components/package-card";
import { getAllPackages } from "@/modules/umrah/queries";
import { UMRAH_TIERS } from "@/modules/umrah/services";
import { GeometricPattern } from "@/components/marketing/signature/geometric-pattern";
import { Eyebrow, SERIF_ACCENT } from "@/components/marketing/signature/typography";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Group Umrah Packages",
  description:
    "Ready-made Umrah packages at a fixed price per person — visa, flights, hotels, transport and guide all included.",
};

const PROMISES = [
  { icon: Tag, title: "One fixed price per person" },
  { icon: CalendarCheck, title: "Scheduled departure dates" },
  { icon: Users, title: "Somali-speaking guide with the group" },
];

/**
 * The GROUP flow: pre-designed packages, fixed price, nothing to assemble.
 *
 * Packages are shown grouped by standard (Basic / Standard / Premium) rather
 * than as one flat price-sorted grid, because the standard IS the decision a
 * customer makes here — the client's brief describes the group product as
 * "Basic / Standard / Premium package, $X per person, here is what's in it".
 * A flat grid buries that choice inside a badge on each card.
 */
export default async function GroupUmrahPage() {
  const packages = await getAllPackages();

  const tierOrder = ["basic", "economy", "standard", "premium", "vip"];
  const groups = tierOrder
    .map((tier) => ({
      tier,
      label: UMRAH_TIERS.find((t) => t.value === tier)?.label ?? tier.charAt(0).toUpperCase() + tier.slice(1),
      blurb: UMRAH_TIERS.find((t) => t.value === tier)?.blurb ?? null,
      items: packages.filter((p) => (p.tier ?? "").toLowerCase() === tier),
    }))
    .filter((g) => g.items.length > 0);

  // Legacy rows may carry a tier outside the ladder above, or none at all.
  // They still have to appear somewhere — a published package that renders
  // nowhere is worse than one in a catch-all section.
  const grouped = new Set(groups.flatMap((g) => g.items.map((i) => i.id)));
  const ungrouped = packages.filter((p) => !grouped.has(p.id));

  return (
    <div>
      <section aria-labelledby="group-umrah-title" className="relative isolate overflow-hidden bg-ink text-white">
        <Image src="/marketing/umrah-hero.webp" alt="" fill preload sizes="100vw" className="-z-20 object-cover object-center opacity-50 lg:object-right" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-ink via-ink/85 to-ink/30" aria-hidden />
        <GeometricPattern id="group-umrah-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.05]" />
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
          <MarketingBreadcrumb tone="dark" items={[{ label: "Umrah", href: "/umrah" }, { label: "Group Umrah" }]} />
          <div className="mt-12 max-w-3xl">
            <Eyebrow tone="dark">Group Umrah</Eyebrow>
            <h1
              id="group-umrah-title"
              className="mt-6 font-heading text-[clamp(2.6rem,5.4vw,4.8rem)] leading-[1] font-semibold tracking-[-0.045em]"
            >
              Travel together,
              <span className={cn(SERIF_ACCENT, "mt-1 block text-[1.04em] text-gold-soft")}>at one fixed price.</span>
            </h1>
            <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-6">
              {PROMISES.map((p) => (
                <li key={p.title} className="flex items-center gap-2.5 text-sm text-white/80">
                  <span className="grid size-8 place-items-center rounded-full ring-1 ring-gold-soft/30">
                    <p.icon className="size-3.5 text-gold-soft" aria-hidden />
                  </span>
                  {p.title}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {packages.length === 0 ? (
          <Empty className="border border-border bg-card">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Landmark />
              </EmptyMedia>
              <EmptyTitle className="text-base">No group packages published yet</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button render={<Link href="/umrah/private" />} size="lg" className="gap-2">
                Contact STS for private Umrah <ArrowRight className="size-4" aria-hidden />
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="space-y-14">
            {groups.map((group) => (
              <section key={group.tier} aria-labelledby={`tier-${group.tier}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2
                    id={`tier-${group.tier}`}
                    className="scroll-mt-28 font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl"
                  >
                    {group.label} packages
                  </h2>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {group.items.length} package{group.items.length > 1 ? "s" : ""}
                  </p>
                </div>
                {group.blurb ? (
                  <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{group.blurb}</p>
                ) : null}
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((pkg) => (
                    <PackageCard key={pkg.id} pkg={pkg} />
                  ))}
                </div>
              </section>
            ))}

            {ungrouped.length > 0 ? (
              <section aria-labelledby="tier-more">
                <h2 id="tier-more" className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
                  More packages
                </h2>
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {ungrouped.map((pkg) => (
                    <PackageCard key={pkg.id} pkg={pkg} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}

        {packages.length > 0 ? (
          <div className="relative isolate mt-16 flex flex-col gap-6 overflow-hidden rounded-[2rem] bg-pine p-8 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <GeometricPattern id="group-umrah-cta-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.06]" />
            <h2 className="font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
              None of these dates work? <span className={cn(SERIF_ACCENT, "text-gold-soft")}>Go private.</span>
            </h2>
            <Link
              href="/umrah/private"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-gold-soft px-6 text-sm font-semibold text-ink transition-colors hover:bg-[#f1dbb0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-soft"
            >
              Plan a private Umrah <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
