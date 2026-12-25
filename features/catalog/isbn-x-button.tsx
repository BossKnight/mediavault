import { Button } from "@/components/ui/button";
import { cleanBarcodeInput } from "@/lib/barcode-input";
import { isValidIsbn10, withSbnZero } from "@/lib/isbn";

interface IsbnXButtonProps {
  code: string;
  onAdd: (isbn: string) => void;
}

/** Finishes an ISBN that ends in X, which a phone's number keyboard can't type. */
export function IsbnXButton({ code, onAdd }: IsbnXButtonProps) {
  const isbn = withSbnZero(`${cleanBarcodeInput(code)}X`);
  if (!isValidIsbn10(isbn)) return null;
  return (
    <Button type="button" variant="secondary" aria-label="Add X to the end of the ISBN" onClick={() => onAdd(isbn)}>
      Add X
    </Button>
  );
}
