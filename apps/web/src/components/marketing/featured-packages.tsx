import Link from "next/link";
import Image from "next/image";
import { PackageCard } from "@/modules/umrah/components/package-card";
import { getFeaturedPackages } from "@/modules/umrah/queries";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./featured-packages.module.css";

/**
 * Empty-database fallback: static package teasers so the band never
 * disappears before real packages are published.
 */
const FALLBACK_TEASERS = [
  {
    name: "Economy Umrah",
    image: "/marketing/umrah-tiers/economy-v1.webp",
    imageAlt: "Illustration of the Prophet’s Mosque courtyard in Madinah",
    blurb: "Flights, shared rooms near the Haram, visa and ground transport.",
    badge: null,
  },
  {
    name: "Standard Umrah",
    image: "/marketing/umrah-tiers/standard-v1.webp",
    imageAlt: "Illustration of the Grand Mosque in Makkah at twilight",
    blurb: "Closer hotels, guided ziyarah in Makkah and Madinah, and meals arranged for the group.",
    badge: "Popular",
  },
  {
    name: "VIP Umrah",
    image: "/marketing/umrah-tiers/vip-v1.webp",
    imageAlt: "Illustrative lounge overlooking Makkah at sunset",
    blurb: "Five-star hotels steps from the Haram, private transfers and a dedicated guide throughout.",
    badge: null,
  },
];

function Heading() {
  return (
    <div className={styles.heading}>
      <h2 id="upcoming-umrah-heading">Upcoming <span>Umrah packages</span></h2>
      <Link href="/umrah/group" className={styles.viewAll}>View all packages</Link>
    </div>
  );
}

export async function FeaturedPackages() {
  const packages = await getFeaturedPackages().catch((error: unknown) => {
    console.error("Featured Umrah catalog unavailable", error instanceof Error ? error.name : "unknown_error");
    return null;
  });

  return (
    <section className={styles.section} aria-labelledby="upcoming-umrah-heading">
      <div className={styles.shell}>
        <Heading />
        {packages === null ? (
          <p role="status" className={styles.unavailable}>Umrah packages are temporarily unavailable.</p>
        ) : (
        <div
          className={styles.grid}
          data-count={packages.length || FALLBACK_TEASERS.length}
        >
          {packages.length > 0
            ? packages.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} spotlight={packages.length === 1} />)
            : FALLBACK_TEASERS.map((teaser) => (
                <Link
                  key={teaser.name}
                  href="/umrah/group"
                  className={styles.teaser}
                >
                  <div className={styles.teaserMedia}>
                    <Image
                      src={teaser.image}
                      alt={teaser.imageAlt}
                      fill
                      sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 380px"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" aria-hidden />
                    {teaser.badge ? (
                      <Badge className="absolute top-3 left-3 border-transparent bg-brand-accent font-semibold text-brand-accent-foreground">
                        {teaser.badge}
                      </Badge>
                    ) : null}
                  </div>
                  <div className={styles.teaserContent}>
                    <h3>
                      {teaser.name}
                    </h3>
                    <p>{teaser.blurb}</p>
                    <span>Ask about dates</span>
                  </div>
                </Link>
              ))}
        </div>
        )}
      </div>
    </section>
  );
}

export function FeaturedPackagesSkeleton() {
  return (
    <section className={styles.section} aria-labelledby="upcoming-umrah-heading" aria-busy="true">
      <div className={styles.shell}>
        <Heading />
        <div className={styles.loading} aria-label="Loading Umrah packages" role="status">
          <Skeleton className={styles.loadingMedia} />
          <div className={styles.loadingContent}>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-36 w-full" />
            <Skeleton className="mt-auto h-16 w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
