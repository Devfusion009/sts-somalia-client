import type { Metadata } from "next";
import Image from "next/image";
import { MessageCircle, Phone } from "lucide-react";
import { MarketingBreadcrumb } from "@/components/marketing/marketing-breadcrumb";
import { GeometricPattern } from "@/components/marketing/signature/geometric-pattern";
import { Eyebrow, SERIF_ACCENT } from "@/components/marketing/signature/typography";
import { PrivateUmrahPlanner } from "@/components/marketing/umrah/private-umrah-planner";
import { UmrahStays } from "@/components/marketing/umrah/umrah-landing";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL } from "@/lib/marketing-nav";
import { whatsappLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Private Umrah",
  description: "Plan a private Umrah from Somalia around your dates, hotel standard, room and flights, with the STS Umrah desk.",
};

const STEPS = ["Send your request", "Receive an itinerary and quote", "Confirm and travel"];

export default function PrivateUmrahPage() {
  return (
    <div>
      <section aria-labelledby="private-umrah-title" className="relative isolate overflow-hidden bg-pine text-white">
        <GeometricPattern id="private-umrah-pattern" className="absolute inset-0 -z-10 h-full w-full text-gold-soft opacity-[0.05]" />
        <div className="absolute -top-48 -left-48 -z-10 size-[44rem] rounded-full bg-[radial-gradient(circle,rgba(232,204,145,0.12),transparent_65%)]" aria-hidden="true" />

        <div className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pb-24 lg:px-8">
          <MarketingBreadcrumb tone="dark" items={[{ label: "Umrah", href: "/umrah" }, { label: "Private Umrah" }]} />

          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-16">
            <div>
              <Eyebrow tone="dark">Private Umrah</Eyebrow>
              <h1
                id="private-umrah-title"
                className="mt-6 font-heading text-[clamp(2.6rem,5.2vw,4.6rem)] leading-[1] font-semibold tracking-[-0.045em]"
              >
                Your dates.
                <span className={cn(SERIF_ACCENT, "mt-1 block text-[1.04em] text-gold-soft")}>Your hotels. Your party.</span>
              </h1>

              <div className="relative mt-10 aspect-[4/3] overflow-hidden rounded-[2rem] ring-1 ring-gold-soft/25">
                <Image
                  src="/marketing/umrah-private-restored-v1.webp"
                  alt="Two pilgrims walking through a mosque courtyard"
                  fill
                  preload
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-ink/70 via-transparent to-transparent" aria-hidden="true" />
              </div>

              <ol className="mt-10 grid gap-5 sm:grid-cols-3">
                {STEPS.map((step, i) => (
                  <li key={step} className="border-t border-white/15 pt-4">
                    <span className="font-editorial text-2xl text-gold-soft">0{i + 1}</span>
                    <span className="mt-1 block text-sm leading-snug font-medium text-white/85">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/75">
                <a href={SUPPORT_PHONE_TEL} className="inline-flex min-h-10 items-center gap-2 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  <Phone className="size-4 text-gold-soft" aria-hidden="true" /> {SUPPORT_PHONE_DISPLAY}
                </a>
                <a
                  href={whatsappLink("Hello STS Somalia. I would like to plan a private Umrah.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <MessageCircle className="size-4 text-gold-soft" aria-hidden="true" /> WhatsApp
                </a>
              </div>
            </div>

            <div className="lg:sticky lg:top-28 lg:self-start">
              <PrivateUmrahPlanner />
            </div>
          </div>
        </div>
      </section>

      <UmrahStays />
    </div>
  );
}
