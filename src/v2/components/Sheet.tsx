"use client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** From the bottom on a phone, in the middle on a computer. */
export const Sheet = ({ title, about, onClose, children }: { title: string; about: string; onClose: () => void; children: React.ReactNode }) => (
  <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="!bottom-0 !top-auto !w-full !translate-y-0 !rounded-b-none !rounded-t-2xl !p-5 !pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:!bottom-auto md:!top-1/2 md:!-translate-y-1/2 md:!rounded-2xl">
      <DialogTitle className="ask pr-8 !text-3xl">{title}</DialogTitle>
      <DialogDescription className="whitespace-pre-line text-base !text-text-primary">{about}</DialogDescription>
      {children}
    </DialogContent>
  </Dialog>
);
