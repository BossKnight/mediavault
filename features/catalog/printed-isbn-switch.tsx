import { Button } from "@/components/ui/button";
import type { usePrintedIsbn } from "@/features/catalog/use-printed-isbn";
import type { MediaType } from "@/types/media";

interface PrintedIsbnSwitchProps {
  mediaType: MediaType;
  printed: ReturnType<typeof usePrintedIsbn>;
}

/** Offers to read the ISBN printed on a book or manga, for a barcode that is missing or won't scan. */
export function PrintedIsbnSwitch({ mediaType, printed }: PrintedIsbnSwitchProps) {
  const isOff = printed.state === "off" || printed.state === "failed";

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="secondary" onClick={isOff ? printed.turnOn : printed.turnOff}>
        {isOff ? "Read a printed ISBN" : "Back to barcodes"}
      </Button>
      <div role="status" className="text-sm text-muted-foreground">
        {printed.state === "loading" && "Getting ready. The first time downloads about 4 MB."}
        {printed.state === "on" &&
          (mediaType === "MANGA"
            ? "Find the line that says ISBN, above the barcode or on the copyright page. Hold it level and close, inside the frame."
            : "Find the line that says ISBN or SBN on the copyright page. Hold it level and close, inside the frame.")}
        {printed.state === "failed" && (
          <span className="text-danger">Couldn&apos;t get ready. Check your connection and try again.</span>
        )}
      </div>
    </div>
  );
}
