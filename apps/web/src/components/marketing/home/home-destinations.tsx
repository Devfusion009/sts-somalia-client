"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { cn } from "@/lib/utils";

type Destination = { title: string; image: string; price: string; href: string };

/* Placeholder "from" prices — replace with live fare/rate data at launch. */
const COLLECTIONS: Record<"international" | "regional", { label: string; items: Destination[] }> = {
  international: {
    label: "International",
    items: [
      { title: "Dubai", image: "/marketing/dubai.webp", price: "$620", href: "/hotels?city=Dubai" },
      { title: "Istanbul", image: "/marketing/istanbul.webp", price: "$840", href: "/hotels?city=Istanbul" },
      { title: "Jeddah & the Red Sea", image: "/marketing/dest-jeddah.webp", price: "$720", href: "/hotels?city=Jeddah" },
      { title: "Kuala Lumpur", image: "/marketing/dest-kuala-lumpur.webp", price: "$1,140", href: "/hotels?city=Kuala%20Lumpur" },
      { title: "Cairo & the Nile", image: "/marketing/dest-cairo.webp", price: "$690", href: "/hotels?city=Cairo" },
    ],
  },
  regional: {
    label: "Somalia & region",
    items: [
      { title: "Mogadishu seafront", image: "/marketing/slide-coast.webp", price: "$180", href: "/hotels?city=Mogadishu" },
      { title: "Hargeisa", image: "/marketing/dest-hargeisa.webp", price: "$210", href: "/hotels?city=Hargeisa" },
      { title: "Nairobi", image: "/marketing/kenya.webp", price: "$410", href: "/hotels?city=Nairobi" },
      { title: "Addis Ababa", image: "/marketing/dest-addis.webp", price: "$390", href: "/hotels?city=Addis%20Ababa" },
      { title: "Kismayo coast", image: "/marketing/beach.webp", price: "$160", href: "/hotels?city=Kismayo" },
    ],
  },
};

type Key = keyof typeof COLLECTIONS;

/** Editorial mosaic: one lead destination, four supporting, switchable between collections. */
export function HomeDestinations() {
  const [active, setActive] = useState<Key>("international");
  const items = COLLECTIONS[active].items;

  return (
    <section aria-labelledby="home-destinations-title" className="bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-3 text-xs font-semibold tracking-[0.22em] text-primary uppercase">
              <span className="h-px w-8 bg-primary/60" aria-hidden="true" />
              Destinations
            </p>
            <h2
              id="home-destinations-title"
              className="mt-5 font-heading text-[clamp(2.1rem,4.2vw,3.6rem)] leading-[1.02] font-semibold tracking-[-0.04em]"
            >
              Trending <span className="font-editorial font-normal tracking-[-0.015em] text-primary italic">from Somalia.</span>
            </h2>
          </div>
          <div className="flex gap-1 self-start rounded-full bg-muted p-1 ring-1 ring-border lg:self-auto" role="group" aria-label="Destination collection">
            {(Object.keys(COLLECTIONS) as Key[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={active === key}
                onClick={() => setActive(key)}
                className={cn(
                  "min-h-10 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  active === key ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {COLLECTIONS[key].label}
              </button>
            ))}
          </div>
        </Reveal>

        <ul key={active} className="mt-12 grid auto-rows-[15rem] gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[16rem]">
          {items.map((item, i) => (
            <li key={item.title} className={cn("sig-rise", i === 0 && "sm:col-span-2 sm:row-span-2")} style={{ animationDelay: `${i * 70}ms` }}>
              <Link
                href={item.href}
                className="group relative isolate flex h-full overflow-hidden rounded-[1.75rem] bg-ink text-white focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary"
              >
                <Image
                  src={item.image}
                  alt=""
                  fill
                  sizes={i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"}
                  className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
                />
                <div className="absolute inset-0 bg-linear-to-t from-ink/85 via-ink/10 to-transparent" aria-hidden="true" />
                <div className="relative mt-auto flex w-full items-end justify-between gap-4 p-6 sm:p-7">
                  <h3 className={cn("font-heading font-semibold tracking-tight", i === 0 ? "text-[1.75rem] leading-tight sm:text-4xl" : "text-xl")}>
                    {item.title}
                  </h3>
                  <span className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/25 backdrop-blur-md">
                    From {item.price}
                  </span>
                </div>
                <span
                  className="absolute top-5 right-5 grid size-10 place-items-center rounded-full bg-white text-ink opacity-0 transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden="true"
                >
                  <ArrowUpRight className="size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
