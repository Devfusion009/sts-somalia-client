import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function ProfileRow({ title, children }: { title: string; children: ReactNode }) {
  return <section className="grid gap-5 px-5 py-6 sm:px-7 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10"><h2 className="font-heading text-base font-semibold">{title}</h2><div className="min-w-0">{children}</div></section>;
}

export function ProfileFields({ labels }: { labels: string[] }) {
  return <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">{labels.map(label => <div key={label} className="flex min-w-0 flex-col gap-2"><div className="text-sm font-medium">{label}{["Agency name", "Contact email"].includes(label) ? <span className="ml-1 text-destructive" aria-hidden="true">*</span> : null}</div>{label === "Contact phone" ? <div className="flex gap-2"><Skeleton className="h-11 w-28 shrink-0 rounded-xl" /><Skeleton className="h-11 min-w-0 flex-1 rounded-xl" /></div> : <Skeleton className="h-11 w-full rounded-xl" />}</div>)}</div>;
}

