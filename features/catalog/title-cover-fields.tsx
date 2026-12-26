import { useState } from "react";
import { Input } from "@/components/ui/input";
import { isPhotoUrl } from "@/lib/photo-url";
import type { CatalogEntry } from "@/types/media";

interface TitleCoverFieldsProps {
  entry: CatalogEntry;
  title: string;
  coverUrl: string;
  onTitleChange: (value: string) => void;
  onCoverUrlChange: (value: string) => void;
}

// A photo is chosen elsewhere, and its address means nothing to the user.
const isLink = (url: string | null) => Boolean(url) && !isPhotoUrl(url!) && !url!.startsWith("blob:");

/** The user's own title and cover, for when the provider's are wrong. */
export function TitleCoverFields({ entry, title, coverUrl, onTitleChange, onCoverUrlChange }: TitleCoverFieldsProps) {
  const { mediaItem } = entry;
  // Most items' details are already right, so the fields start open only when
  // there's a correction to manage.
  const [open, setOpen] = useState(
    () => Boolean(entry.titleOverride || isLink(entry.coverUrlOverride)),
  );

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="focus-ring self-start rounded text-xs font-medium text-accent hover:text-accent-hover"
      >
        {open ? "Hide title/cover editing" : "Title or cover not right? Fix it"}
      </button>

      {open && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <OverrideField
            label="Title"
            value={title}
            placeholder={mediaItem.title}
            resetLabel={entry.titleOverride ? `Reset to “${mediaItem.title}”` : null}
            onChange={onTitleChange}
          />
          <CoverLinkField entry={entry} coverUrl={coverUrl} onChange={onCoverUrlChange} />
        </div>
      )}
    </div>
  );
}

interface CoverLinkFieldProps {
  entry: CatalogEntry;
  coverUrl: string;
  onChange: (coverUrl: string) => void;
}

/** A link to use as the cover. */
export function CoverLinkField({ entry, coverUrl, onChange }: CoverLinkFieldProps) {
  return (
    <OverrideField
      label="Cover image URL"
      value={isLink(coverUrl) ? coverUrl : ""}
      placeholder={entry.mediaItem.coverUrl ?? "https://..."}
      resetLabel={isLink(entry.coverUrlOverride) ? "Reset to original cover" : null}
      onChange={onChange}
    />
  );
}

interface OverrideFieldProps {
  label: string;
  value: string;
  placeholder: string;
  // null when there's no saved correction to reset.
  resetLabel: string | null;
  onChange: (value: string) => void;
}

function OverrideField({ label, value, placeholder, resetLabel, onChange }: OverrideFieldProps) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">{label}</span>
        <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
      </label>
      {resetLabel && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="focus-ring self-start rounded text-left text-xs text-muted-foreground hover:text-foreground"
        >
          {resetLabel}
        </button>
      )}
    </div>
  );
}
