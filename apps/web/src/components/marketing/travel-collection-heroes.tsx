import type { ReactNode } from "react";
import Image from "next/image";
import { Headset, MapPin, ShieldCheck } from "lucide-react";
import styles from "./travel-collection.module.css";

export function HotelsCollectionHero({ city, children }: { city: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="hotel-collection-title">
      <div className={styles.hotelIntro}>
        <div className={styles.hotelCanvas}>
          <Image src="/marketing/hotels-panorama.webp" fill priority sizes="(min-width: 1280px) 1216px, 100vw" alt="" className="object-cover object-center" />
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>STS stays</span>
            <h1 id="hotel-collection-title" className={styles.hotelTitle}>{city ? <>Hotels in<br /><span className={styles.editorial}>{city}.</span></> : <>Find your stay.<br /><span className={styles.editorial}>Somalia & beyond.</span></>}</h1>
          </div>
          {city ? null : <span className={styles.photoCaption}><MapPin className="size-3.5" aria-hidden="true" />Dubai, United Arab Emirates</span>}
        </div>
        <div className={styles.searchDock}>{children}</div>
        <ul className={styles.trustRow}>
          <li className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" aria-hidden="true" />Card, mobile money & bank transfer</li>
          <li className="flex items-center gap-2"><Headset className="size-4 text-primary" aria-hidden="true" />Somali, English & Arabic support</li>
        </ul>
      </div>
    </section>
  );
}
