"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getServerTrpcForActions, trpcErrorMessage } from "@/lib/trpc/server";
import { getActiveAgencyId } from "@/modules/orders/helpers";
import { getBookingCustomers } from "@/modules/agencies/booking-context";
import type { ActionState } from "@/lib/auth/actions";
import { parsePoolRequestForm } from "./pool-request-form";
export async function submitPoolRequestForm(_previous: ActionState, form: FormData): Promise<ActionState> {
  const profile = await requireUser();
  const client = await createClient();
  const agencyId = await getActiveAgencyId(client, profile.id);
  try {
    const customers = agencyId ? await getBookingCustomers(client, agencyId) : [];
    if (agencyId && !customers.length) return { error: "Select an agency customer." };
    const input = parsePoolRequestForm(form, customers.map(c => c.id));
    // The booking context is explicit: the active agency, or the customer personally.
    const versionId = String(form.get("version_id") ?? "") || undefined;
    const results = await (await getServerTrpcForActions()).umrah.poolRequests.submitV2.mutate({
      ...input, versionId, context: agencyId ? "agency" : "direct", agencyId: agencyId ?? undefined, termsAccepted: true,
    });
    revalidatePath("/admin/umrah/pool", "layout"); revalidatePath("/umrah", "layout");
    return { error: null, destination: `${agencyId ? "/agent" : "/account"}/umrah/requests/${results[0].id}` };
  } catch (error) { return { error: trpcErrorMessage(error, "Places could not be requested.") }; }
}
