import type { ReactNode } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface EditDialogFrameProps {
  // What is being edited, such as "Halo".
  name: string;
  // Whether Previous or Next led here, which screen readers are told.
  hasStepped: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** The window everything is edited in: the whole screen on phones, one steady size elsewhere. */
export function EditDialogFrame({ name, hasStepped, onClose, children }: EditDialogFrameProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={`Edit ${name}`}
        aria-describedby={undefined}
        className="flex h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden rounded-none border-0 p-4 sm:h-[46rem] sm:max-h-[90vh] sm:w-[calc(100vw-2rem)] sm:max-w-4xl sm:rounded-card sm:border sm:p-6"
      >
        <p role="status" className="sr-only">
          {hasStepped && `Editing ${name}`}
        </p>
        {children}
      </DialogContent>
    </Dialog>
  );
}
