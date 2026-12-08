import type { Metadata } from "next";
import { getAllPackages } from "@/modules/umrah/queries";
import {
  UmrahDepartures,
  UmrahHero,
  UmrahJourney,
  UmrahPaths,
  UmrahRites,
  UmrahStays,
  UmrahTiers,
} from "@/components/marketing/umrah/umrah-landing";

export const metadata: Metadata = {
  title: "Umrah Packages",
  description:
    "Group Umrah departures at one price per pilgrim, or a private Umrah planned around your dates — visa, flights, hotels in Makkah and Madinah, and transport, from Somalia with STS.",
};

export default async function UmrahPage() {
  // A failed read renders as "temporarily unavailable", never as an empty catalog.
  const packages = await getAllPackages().catch((error: unknown) => {
    console.error("Umrah catalog unavailable", error instanceof Error ? error.name : "unknown_error");
    return null;
  });

  return (
    <div>
      <UmrahHero packages={packages} />
      <UmrahPaths />
      <UmrahDepartures packages={packages} />
      <UmrahTiers packages={packages} />
      <UmrahRites />
      <UmrahStays />
      <UmrahJourney />
    </div>
  );
}
