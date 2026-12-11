import type { Metadata } from "next";
import Link from "next/link";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { getVisaTypes } from "@/modules/visa/queries";
import { countryName } from "@/lib/countries";
import { destinationOptions, matchesDestination } from "@/modules/visa/search";
import { VisaDestinationSearch } from "@/components/marketing/visa-destination-search";
import { VisaExpertCard } from "@/components/marketing/visa-expert-card";
import { ReviewsRail } from "@/components/marketing/reviews-rail";
import { HomeFaq } from "@/components/marketing/home-faq";
import { VisaBenefits, VisaDocuments, VisaProcess } from "@/components/marketing/visa-visual-sections";
import { VisaCatalog, VisaHero, VisaPopular } from "@/components/marketing/visa/visa-landing";

export const metadata: Metadata = {
  title: "Visa Services",
  description:
    "Tourist, business and family-visit visas from Somalia. Compare processing times and fees, apply online, and have every document checked by the STS visa desk before submission.",
};

const VISA_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "What documents do I need?",
    answer:
      "It depends on your destination and nationality. Once you pick a visa on this page, the exact document checklist for your case is shown before you start the application.",
  },
  {
    question: "How long does processing take?",
    answer:
      "Processing time is set per destination and shown on that visa's page before you apply. Our desk reviews your documents before they are submitted.",
  },
  {
    question: "Can I apply for my family or a group in one application?",
    answer:
      "Yes — an application can cover a single traveller, a family, or a group, with each person's details entered once and tracked together.",
  },
  {
    question: "What happens if a document I upload gets rejected?",
    answer:
      "Our desk flags exactly which document and why. You upload a replacement and review continues from there — the rest of your application stays as submitted.",
  },
  {
    question: "Can I track my application after I submit it?",
    answer: "Yes, from your account — status updates as our desk and the consulate move your case forward.",
  },
  {
    question: "Are visa fees refundable?",
    answer: "No. All visa fees are non-refundable once submitted, regardless of the consulate's decision.",
  },
];

export default async function VisaListPage({
  searchParams,
}: {
  searchParams: Promise<{ country?: string; from?: string }>;
}) {
  const { country, from } = await searchParams;
  // The traveller's passport country, picked in the hero search. Unknown codes are ignored.
  const passport = from && /^[A-Za-z]{2}$/.test(from) && countryName(from.toUpperCase()) !== from.toUpperCase() ? from.toUpperCase() : null;
  const visaHref = (id: string) => (passport ? `/visa/${id}?nationality=${passport}` : `/visa/${id}`);
  const allVisaTypes = await getVisaTypes();
  const destinations = destinationOptions(allVisaTypes);
  const visaTypes = country
    ? allVisaTypes.filter((v) => matchesDestination(v.destination_country_code, country))
    : allVisaTypes;
  const featured = !country ? visaTypes.filter((v) => v.is_featured) : [];

  return (
    <div>
      <VisaHero
        visas={allVisaTypes}
        search={<VisaDestinationSearch key={`${country ?? ""}-${passport ?? ""}`} destinations={destinations} defaultValue={country} defaultPassport={passport} />}
      />

      <div className="mx-auto max-w-7xl space-y-20 px-4 py-20 sm:px-6 sm:py-28 lg:space-y-28 lg:px-8">
        <VisaPopular visas={featured} visaHref={visaHref} />
        <VisaCatalog
          visas={visaTypes}
          country={country}
          passport={passport}
          visaHref={visaHref}
          empty={
            <Empty className="border border-border bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Globe />
                </EmptyMedia>
                <EmptyTitle className="text-base">
                  No visa services{country ? ` for “${country}”` : ""}
                </EmptyTitle>
              </EmptyHeader>
              {country ? (
                <EmptyContent>
                  <Button variant="outline" render={<Link href="/visa" />}>
                    View all visa services
                  </Button>
                </EmptyContent>
              ) : null}
            </Empty>
          }
        />
      </div>

      <VisaProcess />
      <VisaDocuments />
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <VisaExpertCard wide />
      </div>

      <VisaBenefits />

      <ReviewsRail />
      <HomeFaq faqs={VISA_FAQS} title="Visa questions" />
    </div>
  );
}
