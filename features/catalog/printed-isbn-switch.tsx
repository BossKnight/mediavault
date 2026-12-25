import { Button } from "@/components/ui/button";
import type { usePrintedIsbn } from "@/features/catalog/use-printed-isbn";

/** Offers to read the ISBN printed inside a book, for one without a barcode. */
export function PrintedIsbnSwitch({ printed }: { printed: ReturnType<typeof usePrintedIsbn> }) {
  const isOff = printed.state === "off" || printed.state === "failed";

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="secondary" onClick={isOff ? printed.turnOn : printed.turnOff}>
        {isOff ? "Read a printed ISBN" : "Back to barcodes"}
      </Button>
      <div role="status" className="text-sm text-muted-foreground">
        {printed.state === "loading" && "Getting ready. The first time downloads about 4 MB."}
        {printed.state === "on" &&
          "Find the line that says ISBN or SBN on the copyright page. Hold it level and close, inside the frame."}
        {printed.state === "failed" && (
          <span className="text-danger">Couldn&apos;t get ready. Check your connection and try again.</span>
        )}
      </div>
    </div>
  );
}
