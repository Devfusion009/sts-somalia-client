import { Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { Chips, DataTable, FormFields, LoadingShell, Section, StatTiles } from "@/components/dashboard/admin-skeletons";
import styles from "./finance.module.css";

export function EarningsSkeleton() {
  return <dl className={styles.earningsGrid}>{["Total earned", "In review by STS", "Available to withdraw", "Withdrawn or transferred"].map((label, i) => <div key={label} className={styles.earningMetric} data-tone={["muted", "review", "available", "paid"][i]}><dt><span className={styles.stageDot} aria-hidden="true" />{label}</dt><dd><Skeleton className="h-8 w-32 max-w-full" /></dd></div>)}</dl>;
}

export function WalletLoading() {
  return <LoadingShell label="wallet" className={styles.financePage}>
    <PageHeader title="Wallet & finance" actions={<Skeleton className="h-9 w-32 rounded-full" />} />
    <section className={styles.walletOverview} aria-label="Agency wallet">
      <div className={styles.balanceHero}>
        <div className={styles.heroHeading}><span><Wallet aria-hidden="true" />Agency wallet</span><span className={styles.currencyTag}>USD</span></div>
        <dl className={styles.spendable}><dt>Available to spend</dt><dd><Skeleton className="h-12 w-64 max-w-full" /></dd></dl>
        <div className={styles.heroActions}><Skeleton className="h-11 w-32" /><Skeleton className="h-8 w-36" /></div>
      </div>
      <div className={styles.walletBreakdown}><div className={styles.panelHeading}><h2>Wallet summary</h2></div><dl className={styles.walletFacts}>{["Wallet balance", "Credit limit"].map(label => <div key={label}><dt>{label}</dt><dd><Skeleton className="h-8 w-36 max-w-full" /></dd></div>)}</dl></div>
    </section>
    <section className={styles.earningsPanel}><div className={styles.panelHeading}><h2>Earnings overview</h2><Skeleton className="h-4 w-20" /></div><EarningsSkeleton /><div className={styles.earningsActions}><Skeleton className="h-9 w-48" /><Skeleton className="h-9 w-40" /></div></section>
    <section className={styles.settlements}><div className={styles.sectionHeading}><h2>Withdrawals & settlements</h2></div><div className={styles.settlementGrid}>{["Open withdrawal request", "Last earnings settlement"].map(label => <div key={label} className={styles.settlementItem}><div className={styles.settlementLabel}><h3>{label}</h3></div><Skeleton className="mt-4 h-7 w-32" /><Skeleton className="mt-2 h-3 w-40" /></div>)}</div></section>
  </LoadingShell>;
}

export function TransactionsLoading() {
  return <LoadingShell label="transactions"><PageHeader title="Transactions" actions={<Skeleton className="h-9 w-40" />} /><Section title="Transaction filters"><div className="space-y-4"><Chips labels={["All", "Earnings", "Withdrawals", "Wallet"]} /><Skeleton className="h-8 w-64 max-w-full" /></div></Section><StatTiles compact labels={["Money in", "Money out", "Net movement", "In flight"]} /><DataTable heading="Transaction history" headers={["Date", "Transaction", "Customer", "Status", "Amount", "Wallet balance"]} rows={6} /></LoadingShell>;
}

export function TopUpLoading() {
  return <LoadingShell label="wallet top-up"><Skeleton className="h-4 w-20" /><PageHeader title="Add money" />
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="bg-[linear-gradient(135deg,color-mix(in_oklch,var(--primary),black_40%),color-mix(in_oklch,var(--primary),black_10%))] p-5 text-primary-foreground sm:p-7">
          <div className="flex justify-between gap-3 text-sm"><span>Wallet balance</span><Skeleton className="h-5 w-28" /></div>
          <div className="mt-6 text-xs font-medium tracking-wide uppercase">Enter amount</div><Skeleton className="mt-2 h-16 w-full" />
          <div className="mt-4 flex flex-wrap gap-2">{[100, 250, 500, 1000, 2500].map(amount => <span key={amount} className="flex min-h-9 items-center rounded-full bg-primary-foreground/12 px-4 text-sm font-semibold">${amount.toLocaleString("en-US")}</span>)}</div>
        </div>
        <div className="space-y-5 p-5 sm:p-7"><Skeleton className="h-12 w-full rounded-xl" /><FormFields labels={["Payment method"]} button="Continue" /></div>
      </section>
      <Section title="Summary"><dl className="space-y-4">{["Amount", "Method", "Credited", "Current balance", "New balance", "Available to spend"].map(label => <div key={label} className="flex flex-wrap justify-between gap-3 text-sm"><dt>{label}</dt><dd><Skeleton className="h-5 w-28" /></dd></div>)}</dl></Section>
    </div>
    <DataTable heading="Top-up history" headers={["Date", "Method", "Reference", "Amount", "Status", "Note"]} rows={4} />
  </LoadingShell>;
}

export function BillingLoading() {
  return <LoadingShell label="billing"><PageHeader title="Billing" /><Chips labels={["Invoices", "Credit notes", "Debit notes", "Statement"]} /><DataTable headers={["Invoice", "Order", "Issued", "Total", "Status", "Actions"]} rows={6} /></LoadingShell>;
}

export function WithdrawalsLoading() {
  return <LoadingShell label="withdrawals"><PageHeader title="Withdraw earnings" /><section className="rounded-2xl bg-[linear-gradient(120deg,color-mix(in_oklch,var(--primary),black_35%),var(--primary))] p-5 text-primary-foreground sm:p-7"><h2 className="text-sm font-medium">Available to withdraw</h2><Skeleton className="mt-2 h-12 w-56 max-w-full" /><div className="mt-5 flex flex-wrap gap-6">{[0, 1, 2].map(i => <Skeleton key={i} className="h-10 w-24" />)}</div></section><div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]"><div className="space-y-3"><h2 className="font-heading text-base font-semibold">Withdrawal history</h2>{[0, 1, 2].map(i => <div key={i} className="space-y-3 rounded-2xl border border-border bg-card p-5"><Skeleton className="h-6 w-32" /><Skeleton className="h-4 w-48 max-w-full" /></div>)}</div><Section title="New withdrawal"><FormFields labels={["Amount", "Payout account"]} button="Request withdrawal" /></Section></div></LoadingShell>;
}

export function PaymentsLoading() {
  return <LoadingShell label="payments"><PageHeader title="Payments" /><StatTiles compact labels={["Payment in", "Payment out"]} /><Section title="Record bank or mobile-money transfer"><FormFields labels={["Amount", "Method", "Reference"]} cols={2} button="Record transfer" /></Section><Section title="Agency payment gateways"><Skeleton className="h-24 w-full" /></Section></LoadingShell>;
}

export function EarningsLoading() {
  return <LoadingShell label="commissions and earnings"><PageHeader title="Commissions & earnings" actions={<Skeleton className="h-9 w-48" />} /><Chips labels={["All products", "Flights", "Hotels", "Visas", "Umrah", "Events & halls"]} /><section className={styles.earningsPanel}><EarningsSkeleton /></section><DataTable heading="All entries" headers={["Date", "Service", "Booking", "Amount", "Status"]} rows={6} /><DataTable heading="Payout history" headers={["Paid", "Method", "Reference", "Period", "Amount"]} rows={3} /></LoadingShell>;
}
