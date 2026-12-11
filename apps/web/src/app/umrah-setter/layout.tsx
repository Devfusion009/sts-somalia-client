import type { Metadata } from "next";
import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getServerTrpc } from "@/lib/trpc/server";
import { getMyPartnerContexts } from "@/modules/identity/queries";
import { PortalShell, type PortalNavGroup } from "@/components/portal/portal-shell";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export const metadata: Metadata = {
  title: { default: "Umrah Setter", template: "%s | Umrah Setter" },
};

const NAV: PortalNavGroup[] = [
  {
    label: "Workspace",
    alwaysOpen: true,
    items: [{ href: "/umrah-setter", label: "Assigned bookings", icon: "applications" }],
  },
];

/** Staff who arrange direct Umrah bookings. Access is the active umrah_setter role, re-checked by every command. */
export default async function UmrahSetterLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireUser("/umrah-setter");
  const trpc = await getServerTrpc({ timeoutMs: 10000 });
  const me = await trpc.umrah.setter.me.query().catch(() => ({ umrahSetter: false }));
  if (!me.umrahSetter) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg items-center justify-center px-4">
        <Empty className="border border-border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShieldOff />
            </EmptyMedia>
            <EmptyTitle>No setter access</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button render={<Link href="/account" />}>My account</Button>
          </EmptyContent>
        </Empty>
      </main>
    );
  }
  return (
    <PortalShell
      portalName="Umrah Setter"
      roleLabel="Umrah setter"
      navGroups={NAV}
      profileName={profile.full_name}
      profileEmail={profile.email}
      contexts={getMyPartnerContexts(profile.id, profile.full_name).catch(() => [])}
      isPlatformAdmin={profile.is_platform_admin}
      accent="manager"
    >
      {children}
    </PortalShell>
  );
}
