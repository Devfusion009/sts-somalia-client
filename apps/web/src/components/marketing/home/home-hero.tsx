"use client";

import Image from "next/image";
import { useState } from "react";
import { MapPin, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Backdrop scenes. Captions name the kind of place, not a specific landmark:
 * the photography is illustrative, so it must not claim to be a real hotel or
 * a particular street.
 */
const SCENES = [
  { image: "/marketing/slide-gulf-city.webp", caption: "The Gulf at blue hour", position: "center 60%" },
  { image: "/marketing/slide-istanbul.webp", caption: "Bosphorus, Istanbul", position: "center 55%" },
  { image: "/marketing/slide-coast.webp", caption: "East African coast", position: "center" },
  { image: "/marketing/slide-dunes.webp", caption: "Arabian Peninsula", position: "center 70%" },
  { image: "/marketing/slide-nairobi.webp", caption: "East Africa at dusk", position: "center 65%" },
] as const;

const SCENE_MS = 8000;

const CREDENTIALS = ["ISO 9001:2015 certified", "IATA TIDS accredited", "SATTA & KATA member"];

/**
 * Home hero: a slow cross-fading backdrop behind one editorial headline and
 * the search console. Scenes advance when the active progress bar finishes,
 * so pausing the bar (hover, focus, the pause button) pauses the rotation, and
 * reduced-motion visitors — whose bars do not animate — keep the first scene.
 */
export function HomeHero({ children }: { children: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [stopped, setStopped] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const paused = stopped || engaged;

  function show(next: number) {
    setPrevious(index);
    setIndex((next + SCENES.length) % SCENES.length);
  }

  return (
    <section
      aria-labelledby="home-hero-title"
      className="relative isolate overflow-hidden bg-ink text-white"
    >
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {SCENES.map((scene, i) => (
          <div
            key={scene.image}
            className={cn(
              "absolute inset-0 transition-opacity duration-[1800ms] ease-out motion-reduce:transition-none",
              i === index ? "opacity-100" : "opacity-0"
            )}
          >
            <div className={cn("absolute inset-0", (i === index || i === previous) && "sig-kenburns")}>
              <Image
                src={scene.image}
                alt=""
                fill
                sizes="100vw"
                preload={i === 0}
                loading={i === 0 ? undefined : "lazy"}
                className="object-cover"
                style={{ objectPosition: scene.position }}
              />
            </div>
          </div>
        ))}
        <div className="absolute inset-0 bg-linear-to-r from-ink/95 via-ink/60 to-ink/15" />
        <div className="absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-ink via-ink/55 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-ink/50 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_15%,rgba(232,204,145,0.12),transparent_55%)]" />
      </div>

      <div
        className="mx-auto flex min-h-[calc(100svh-5rem)] max-w-7xl flex-col px-4 pt-12 pb-8 sm:px-6 sm:pt-16 lg:min-h-[44rem] lg:px-8 lg:pt-20"
        onFocusCapture={() => setEngaged(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEngaged(false);
        }}
      >
        <div className="max-w-6xl">
          <p className="sig-rise flex items-center gap-3 text-xs font-semibold tracking-[0.22em] text-white/70 uppercase">
            <span className="h-px w-10 bg-gold-soft/80" aria-hidden="true" />
            Scout Travel Solution
          </p>
          <h1
            id="home-hero-title"
            className="sig-rise mt-6 font-heading text-[clamp(2.5rem,5vw,4.4rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-balance [animation-delay:120ms]"
          >
            Flights, stays, visas &amp; Umrah
            <span className="mt-1 block font-editorial text-[1.06em] leading-[1] font-normal tracking-[-0.02em] text-gold-soft italic">
              from one desk in Mogadishu.
            </span>
          </h1>
        </div>

        <div className="sig-rise mt-10 [animation-delay:260ms] lg:mt-12">{children}</div>

        <div className="mt-auto flex flex-col gap-6 pt-10 sm:flex-row sm:items-end sm:justify-between">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[0.8125rem] font-medium text-white/70">
            {CREDENTIALS.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="size-1.5 rotate-45 bg-gold-soft" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <div
            className="flex items-center gap-4"
            onMouseEnter={() => setEngaged(true)}
            onMouseLeave={() => setEngaged(false)}
          >
            <p className="flex min-w-0 items-center gap-1.5 text-xs text-white/70" aria-live="polite">
              <MapPin className="size-3.5 shrink-0 text-gold-soft" aria-hidden="true" />
              <span className="truncate">{SCENES[index].caption}</span>
            </p>
            <div className="flex items-center gap-1.5" role="group" aria-label="Backdrop scenes">
              {SCENES.map((scene, i) => (
                <button
                  key={scene.image}
                  type="button"
                  onClick={() => show(i)}
                  aria-label={`Show scene ${i + 1}: ${scene.caption}`}
                  aria-current={i === index ? "true" : undefined}
                  className="group flex h-8 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span className="relative block h-[3px] w-7 overflow-hidden rounded-full bg-white/25 sm:w-9">
                    {i === index ? (
                      <span
                        key={index}
                        className="sig-progress absolute inset-0 rounded-full bg-white"
                        style={{ animationDuration: `${SCENE_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
                        onAnimationEnd={() => show(index + 1)}
                      />
                    ) : i < index ? (
                      <span className="absolute inset-0 rounded-full bg-white/60" />
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStopped((s) => !s)}
              aria-label={stopped ? "Play backdrop" : "Pause backdrop"}
              className="grid size-9 place-items-center rounded-full border border-white/25 text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {stopped ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
