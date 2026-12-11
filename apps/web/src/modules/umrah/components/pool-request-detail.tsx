import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getServerTrpc, TRPCClientError } from "@/lib/trpc/server";
import { POOL_REQUEST_LABELS, umrahTimelineKey } from "@sts/shared-types";
import { UmrahTimeline } from "./v2/umrah-timeline";
import { AmendmentResponse } from "./v2/amendment-response";
import { PublicTravelPlan } from "./v2/public-travel-plan";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WithdrawPoolRequest } from "./withdraw-pool-request";
import { dateSpan, money } from "@/lib/money";
export async function PoolRequestDetail({ id, agent = false }: { id: string; agent?: boolean }) {
  await requireUser();
  let r;
  try {
    r=await (await getServerTrpc({timeoutMs:15000})).umrah.poolRequests.get.query({requestId:id});
  } catch (error) {
    if (error instanceof TRPCClientError && error.data?.code === "NOT_FOUND") notFound();
    throw error;
  }
  if (agent !== !!r.agency_id) notFound();
  const due=r.canPay;
  const offer = r.package_version_id ? await (await getServerTrpc({timeoutMs:15000})).umrah.poolRequests.offer.query({requestId:id}).catch(()=>null) : null;
  const closed = ["withdrawn","rejected","expired","cancelled","failed"].includes(r.status);
  const timeline = umrahTimelineKey({ requestStatus: r.status, formationStatus: offer?.formationStatus, fulfillmentStage: offer?.fulfillmentStage });
  const openAmendment = offer?.amendments.find(a => a.status === "proposed" && !a.response);
  const plan = offer?.current ?? offer?.accepted ?? null;
  return <div className="space-y-6"><PageHeader title={r.quote_snapshot.packageName} back={{href:agent?'/agent/bookings':'/account/bookings',label:'Bookings'}} />
    {offer ? <Card><CardContent><UmrahTimeline current={timeline} closed={closed} /></CardContent></Card> : null}
    {openAmendment ? <Card><CardHeader><CardTitle>Proposed change</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
      {(openAmendment.new_schedule as {departureDate?:string;returnDate?:string}|null)?.departureDate ? <div className="font-medium tabular-nums">{(openAmendment.old_schedule as {departureDate?:string}).departureDate} → {(openAmendment.new_schedule as {departureDate:string;returnDate?:string}).departureDate}</div> : null}
      <div className="whitespace-pre-wrap">{openAmendment.reason as string}</div>
      <div className="text-muted-foreground">Reply by <time dateTime={openAmendment.acceptance_deadline as string}>{new Date(openAmendment.acceptance_deadline as string).toLocaleString('en-GB',{timeZone:'Africa/Mogadishu'})} EAT</time></div>
      <AmendmentResponse amendmentId={openAmendment.id as string} requestId={r.id} />
    </CardContent></Card> : null}
    <Card><CardHeader><CardTitle>{r.reference}</CardTitle></CardHeader><CardContent className="space-y-5"><Badge variant={r.status==='paid'?'success':r.status==='payment_due'?'warning':'info'}>{r.paymentReview ? "Payment under review" : r.paymentProcessing ? "Payment processing" : POOL_REQUEST_LABELS[r.status]}</Badge><dl className="grid gap-5 sm:grid-cols-3">{[['Travel dates',dateSpan(r.quote_snapshot.departureDate, r.quote_snapshot.returnDate)],['Pilgrims',r.num_pilgrims],['Quoted total',money(r.total, r.currency)]].map(([k,v])=><div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
    {r.payment_due_at && r.status==='payment_due' ? <div>Payment deadline: <time dateTime={r.payment_due_at}>{new Date(r.payment_due_at).toLocaleString('en-GB',{timeZone:'Africa/Mogadishu'})} EAT</time></div>:null}
    <div className="flex flex-wrap gap-3">{r.status==='requested'?<WithdrawPoolRequest id={r.id}/>:null}{r.order_id?<Button render={<Link href={agent?`/agent/bookings/${r.order_id}`:due?`/checkout/${r.order_id}`:`/account/bookings/${r.order_id}`}/>}>{due?(r.paymentInstructions?'Continue payment':'Pay now'):'View booking'}</Button>:null}{r.order_id && r.status==='paid' ? <Button variant="outline" render={<a href={`/api/invoices/${r.order_id}`} target="_blank" rel="noopener noreferrer" />}>Invoice</Button> : null}</div>
    {r.closed_reason?<div>{r.closed_reason}</div>:null}</CardContent></Card>
    <Card><CardHeader><CardTitle>Travelers</CardTitle></CardHeader><CardContent><ul className="divide-y">{r.travelers.map(t=><li key={t.id} className="py-3">{t.full_name}</li>)}</ul></CardContent></Card>
    {plan ? <Card><CardHeader><CardTitle>{offer?.current && offer.accepted && offer.current.id !== offer.accepted.id ? `Travel plan · version ${plan.versionNo}` : "Travel plan"}</CardTitle></CardHeader><CardContent><PublicTravelPlan snapshot={plan.snapshot} /></CardContent></Card> : null}
    <Card><CardHeader><CardTitle>Accepted terms</CardTitle></CardHeader><CardContent className="whitespace-pre-wrap">{r.quote_snapshot.terms}</CardContent></Card>
  </div>;
}
