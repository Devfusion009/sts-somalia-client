import Link from "next/link";
import { Landmark, CalendarDays, Users, Clock3, ArrowUpRight, Plane, Building2, Check, MapPin } from "lucide-react";
import { format, parseISO } from "date-fns";
import { MediaPlaceholder } from "@/components/media-placeholder";
import { INCLUDE_LABELS } from "@/modules/umrah/includes";
import { cn } from "@/lib/utils";
import styles from "./package-card.module.css";

export { INCLUDE_LABELS };

export type PackageCardHotel = {
  city: string;
  name: string;
  star_rating: number | null;
  distance_to_haram_m: number | null;
};

export type PackageCardData = {
  package_type?: "group" | "private";
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  tier: string | null;
  isFeatured: boolean;
  originIata: string | null;
  destinationIata: string | null;
  duration_days: number;
  base_price: number;
  originalPrice: number | null;
  currency: string;
  includes: string[];
  images: string[];
  hotels: PackageCardHotel[];
  nextDeparture: { departure_date: string; total_seats: number; booked_seats: number; offline_seats: number; joinable?: boolean; stateLabel?: string | null } | null;
};

const TIER_STYLES: Record<string, string> = {
  vip: "bg-brand-gold/15 text-brand-gold",
  premium: "bg-chart-4/10 text-chart-4",
  standard: "bg-chart-2/10 text-chart-2",
  // 'basic' is the entry rung of the Basic/Standard/Premium ladder the group
  // product is sold on; 'economy' is the same rung under its older name and
  // is kept so packages created before the rename still render a styled badge.
  basic: "bg-chart-3/10 text-chart-3",
  economy: "bg-chart-3/10 text-chart-3",
};

/**
 * Tier is an admin-set field (umrah_packages.tier). It used to be guessed
 * at render time from substrings of the package name and price thresholds —
 * which meant admins had no way to control it and a renamed package silently
 * changed tier. The name/price fallback is kept only for packages created
 * before the field existed and not yet edited.
 */
/**
 * Display names for the stored tier values, which are lowercase slugs
 * (umrah_packages.tier). Rendering the slug straight into the badge printed
 * "vip" and "standard" in lowercase — the name-matching fallback below happened
 * to produce properly cased labels, so this only surfaced once real tiers were
 * set on the rows.
 */
const TIER_LABELS: Record<string, string> = {
  vip: "VIP",
  premium: "Premium",
  standard: "Standard",
  basic: "Basic",
  economy: "Economy",
};

export function packageTier(pkg: { name: string; base_price: number; tier?: string | null }) {
  const explicit = pkg.tier?.trim();
  if (explicit) {
    const key = explicit.toLowerCase();
    return {
      // Unknown tiers fall back to capitalising the slug rather than showing it
      // raw, so a value added by an admin later still reads as a label.
      label: TIER_LABELS[key] ?? explicit.charAt(0).toUpperCase() + explicit.slice(1),
      className: TIER_STYLES[key] ?? "bg-secondary text-secondary-foreground",
    };
  }
  const name = pkg.name.toLowerCase();
  if (name.includes("vip")) return { label: "VIP", className: TIER_STYLES.vip };
  if (name.includes("premium")) return { label: "Premium", className: TIER_STYLES.premium };
  if (name.includes("economy")) return { label: "Economy", className: TIER_STYLES.economy };
  if (pkg.base_price >= 2500) return { label: "VIP", className: TIER_STYLES.vip };
  if (pkg.base_price >= 1500) return { label: "Premium", className: TIER_STYLES.premium };
  return { label: "Economy", className: TIER_STYLES.economy };
}

export function discountPercent(base: number, original: number | null): number | null {
  if (!original || original <= base) return null;
  return Math.round(((original - base) / original) * 100);
}

/** Card "from" prices: thousands separator, no decimals (matches the hotel cards). */
function wholeAmount(n: number) {
  return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function hotelFor(hotels: PackageCardHotel[], city: string) {
  return hotels.find((h) => h.city === city) ?? null;
}

function HotelLine({ label, hotel }: { label: string; hotel: PackageCardHotel }) {
  return (
    <div className={styles.hotel}>
      <span className={styles.hotelIcon}><Building2 aria-hidden /></span>
      <div className={styles.hotelDetails}>
        <p className={styles.hotelCity}>{label}</p>
        <p className={styles.hotelName}>{hotel.name}</p>
        {hotel.star_rating || hotel.distance_to_haram_m != null ? (
          <p className={styles.hotelMeta}>
            {hotel.star_rating ? <span className={styles.stars}>{hotel.star_rating}★</span> : null}
            {hotel.distance_to_haram_m != null ? (
              <span><MapPin aria-hidden />{hotel.distance_to_haram_m.toLocaleString("en-US")} m from Haram</span>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function PackageCard({ pkg, spotlight = false }: { pkg: PackageCardData; spotlight?: boolean }) {
  const seatsLeft = pkg.nextDeparture
    ? Math.max(0, pkg.nextDeparture.total_seats - pkg.nextDeparture.booked_seats - pkg.nextDeparture.offline_seats)
    : null;
  const tier = packageTier(pkg);
  const cover = pkg.images[0] ?? null;
  const discount = discountPercent(pkg.base_price, pkg.originalPrice);
  const makkah = hotelFor(pkg.hotels, "makkah");
  const madinah = hotelFor(pkg.hotels, "madinah");

  return (
    <Link
      href={`/umrah/${pkg.slug}`}
      className={cn(styles.card, spotlight && styles.spotlight)}
    >
        <div className={styles.media}>
          {cover ? (
            // Supabase Storage URL, not a local asset — next/image would need the
            // remote host allow-listed in next.config.ts.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover}
              alt=""
              loading="lazy"
              className={styles.cover}
            />
          ) : (
            <MediaPlaceholder seed={pkg.id} icon={Landmark} className={styles.cover} />
          )}
          <div className={styles.imageShade} aria-hidden />
          <div className={styles.badges}>
            {pkg.isFeatured ? (
              <span className={styles.featuredBadge}>
                Featured
              </span>
            ) : null}
            <span className={styles.tierBadge}>{tier.label}</span>
          </div>
          {pkg.nextDeparture?.joinable === false ? (
            <span className={styles.seatsBadge}>
              <Users aria-hidden />
              {pkg.nextDeparture.stateLabel ?? "Group full"}
            </span>
          ) : seatsLeft !== null && seatsLeft <= 10 ? (
            <span className={styles.seatsBadge}>
              <Users aria-hidden />
              {seatsLeft === 0 ? "Sold out" : `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} left`}
            </span>
          ) : null}
          {pkg.originIata && pkg.destinationIata ? (
            <div className={styles.route}>
              <span>{pkg.originIata}</span>
              <span className={styles.routeLine}><Plane aria-hidden /></span>
              <span>{pkg.destinationIata}</span>
            </div>
          ) : null}
        </div>
        <div className={styles.content}>
          <div className={styles.tripMeta}>
            <span>
              <Clock3 aria-hidden /> {pkg.duration_days} days · {Math.max(0, pkg.duration_days - 1)} nights
            </span>
            {pkg.nextDeparture ? (
              <span>
                <CalendarDays aria-hidden />
                <time dateTime={pkg.nextDeparture.departure_date}>{format(parseISO(pkg.nextDeparture.departure_date), "d MMM yyyy")}</time>
              </span>
            ) : null}
          </div>
          <h3 className={styles.title}>{pkg.name}</h3>
          {makkah || madinah ? (
            <div className={styles.hotels}>
              {makkah ? <HotelLine label="Makkah" hotel={makkah} /> : null}
              {madinah ? <HotelLine label="Madinah" hotel={madinah} /> : null}
            </div>
          ) : null}
          {pkg.includes.length > 0 ? (
            <ul className={styles.includes} aria-label="Package inclusions">
              {pkg.includes.slice(0, spotlight ? undefined : 4).map((item) => (
                <li key={item}><Check aria-hidden />{INCLUDE_LABELS[item] ?? item}</li>
              ))}
              {!spotlight && pkg.includes.length > 4 ? (
                <li className={styles.more}>+{pkg.includes.length - 4} more</li>
              ) : null}
            </ul>
          ) : null}
          <div className={styles.footer}>
            <div className={styles.price}>
              <span className={styles.priceLabel}>Starting from</span>
              <p className={styles.amount}><span className={styles.currency}>{pkg.currency}</span> {wholeAmount(pkg.base_price)}</p>
              <span className={styles.priceLabel}>per pilgrim</span>
              {discount ? (
                <p className={styles.discount}><s>{pkg.currency} {wholeAmount(pkg.originalPrice ?? 0)}</s><span>{discount}% off</span></p>
              ) : null}
            </div>
            <span className={styles.cta}>
              View package <ArrowUpRight aria-hidden />
            </span>
          </div>
        </div>
    </Link>
  );
}
