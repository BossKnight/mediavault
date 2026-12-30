interface RecentBarcodesListProps {
  codes: string[];
  disabled: boolean;
  onPick: (code: string) => void;
}

/** The last few barcodes looked up on this device, one tap from looking them up again. */
export function RecentBarcodesList({ codes, disabled, onPick }: RecentBarcodesListProps) {
  if (codes.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">Recent:</span>
      {codes.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onPick(code)}
          disabled={disabled}
          className="focus-ring rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          {code}
        </button>
      ))}
    </div>
  );
}
