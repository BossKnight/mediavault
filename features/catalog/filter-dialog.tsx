"use client";

import type { ReactNode, RefObject } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface FilterDialogProps {
  title: string;
  onClose: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** Holds a filter's list on screens with no room for it beside the titles. */
export function FilterDialog({ title, onClose, returnFocusTo, children }: FilterDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={title}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
        className="p-4 sm:p-6"
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
