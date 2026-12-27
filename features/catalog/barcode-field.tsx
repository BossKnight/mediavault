import { FormField } from "@/components/ui/form-field";
import type { CopyFields } from "@/lib/copies";

interface BarcodeFieldProps {
  copy: CopyFields;
  onChange: (copy: CopyFields) => void;
}

/** The barcode on one copy's box. */
export function BarcodeField({ copy, onChange }: BarcodeFieldProps) {
  return (
    <FormField
      label="Barcode"
      inputMode="numeric"
      autoComplete="off"
      maxLength={20}
      value={copy.barcode ?? ""}
      onChange={(event) => onChange({ ...copy, barcode: event.target.value || null })}
    />
  );
}
