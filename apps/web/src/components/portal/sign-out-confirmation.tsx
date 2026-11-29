"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { LogOut, LoaderCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";

type Request = { action: () => Promise<void>; everywhere: boolean };
const ConfirmationContext = createContext<(request: Request) => void>(() => {});

/** Lives outside menus so closing a dropdown cannot dismiss its confirmation. */
export function SignOutConfirmationProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const [pending, startTransition] = useTransition();
  return <ConfirmationContext.Provider value={setRequest}>
    {children}
    <Dialog open={request !== null} onOpenChange={open => { if (!open && !pending) setRequest(null); }}>
      <DialogContent className="sm:max-w-sm" aria-describedby={undefined} showCloseButton={!pending}>
        <DialogHeader>
          <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive"><LogOut className="size-5" aria-hidden="true" /></span>
          <DialogTitle>{request?.everywhere ? "Sign out of all devices?" : "Sign out of your account?"}</DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => setRequest(null)}>Cancel</Button>
          <Button variant="destructive" disabled={pending} onClick={() => {
            if (!request || pending) return;
            startTransition(async () => {
              try { await request.action(); }
              catch (error) {
                unstable_rethrow(error);
                toast.error("Sign out failed. Try again.");
              }
            });
          }}>{pending ? <><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />Signing out…</> : request?.everywhere ? "Sign out of all devices" : "Sign out"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </ConfirmationContext.Provider>;
}

export function SignOutForm({ action, everywhere = false, children }: Request & { children: React.ReactNode }) {
  const confirm = useContext(ConfirmationContext);
  return <form action={action} onSubmit={event => { event.preventDefault(); confirm({ action, everywhere }); }}>{children}</form>;
}
