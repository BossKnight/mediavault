"use client";

import { useRef, type ReactNode } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "@/components/ui/icons";

interface DetailsDrawerProps {
  onClose: () => void;
  children: ReactNode;
}

/** An item's details sliding over the right of the list, on windows too narrow for a third pane. */
export function DetailsDrawer({ onClose, children }: DetailsDrawerProps) {
  const openerRef = useRef<Element | null>(null);

  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <RadixDialog.Content
          aria-describedby={undefined}
          // Radix only returns focus to its own trigger, and titles in the list aren't one.
          onOpenAutoFocus={() => {
            openerRef.current = document.activeElement;
          }}
          onCloseAutoFocus={() => {
            if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
          }}
          className="fixed inset-y-0 right-0 z-50 w-full max-w-md lg:max-w-[44rem] overflow-y-auto border-l border-border bg-surface p-5 pt-14 shadow-2xl focus:outline-none motion-safe:animate-slide-in"
        >
          <RadixDialog.Title className="sr-only">Details</RadixDialog.Title>
          <RadixDialog.Close asChild>
            <button
              type="button"
              aria-label="Close"
              className="focus-ring absolute right-3 top-2 rounded-md p-2.5 text-muted-foreground hover:text-surface-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </RadixDialog.Close>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
