import { useState } from "react";
import { ChevronDown, Search } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MEDIA_TYPE_NOUNS, formatLabel, type MediaType, type PlatformCount } from "@/types/media";

// A shorter list is quicker to read than to search.
const SEARCHABLE_FROM = 9;

interface PlatformFilterProps {
  mediaType: MediaType;
  platforms: PlatformCount[];
  // Every title in the section.
  total: number;
  // null for all of them.
  value: string | null;
  onChange: (platform: string | null) => void;
}

/** Narrows a section to one game platform or disc format, or books to fiction or non-fiction: a menu on small screens, a list in the filters pane. */
export function PlatformFilter({ mediaType, platforms, total, value, onChange }: PlatformFilterProps) {
  const label = mediaType === "BOOK" ? "Category" : formatLabel(mediaType);
  const allLabel = `All ${MEDIA_TYPE_NOUNS[mediaType].many}`;
  // Its last copy may have just been edited away.
  const isMissing = value !== null && !platforms.some(({ platform }) => platform === value);
  const options = isMissing ? [...platforms, { platform: value, count: 0 }] : platforms;

  return (
    <>
      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground xl:hidden">
        <span aria-hidden="true">{label}</span>
        <span className="relative">
          <select
            aria-label={label}
            value={value ?? ""}
            onChange={(event) => onChange(event.target.value || null)}
            className="focus-ring h-10 max-w-48 appearance-none rounded-full border border-border bg-transparent py-0 pl-2.5 pr-6 text-xs font-medium text-foreground sm:h-7"
          >
            <option value="">{`${allLabel} (${total})`}</option>
            {options.map(({ platform, count }) => (
              <option key={platform} value={platform}>{`${platform} (${count})`}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
        </span>
      </label>
      <PlatformList
        key={mediaType}
        label={label}
        allLabel={allLabel}
        options={options}
        total={total}
        value={value}
        onChange={onChange}
      />
    </>
  );
}

interface PlatformListProps extends Pick<PlatformFilterProps, "total" | "value" | "onChange"> {
  label: string;
  allLabel: string;
  options: PlatformCount[];
}

function PlatformList({ label, allLabel, options, total, value, onChange }: PlatformListProps) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = options.filter(({ platform }) => platform.toLowerCase().includes(query));

  return (
    <div role="group" aria-label={label} className="hidden flex-col gap-1 xl:flex">
      <p aria-hidden="true" className="px-3 text-xs font-medium text-muted-foreground">
        {label}
      </p>
      {options.length >= SEARCHABLE_FROM && (
        <div className="relative my-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Find a ${label.toLowerCase()}`}
            aria-label={`Find a ${label.toLowerCase()}`}
            className="h-8 pl-8 text-xs"
          />
        </div>
      )}
      <PlatformRow name={allLabel} count={total} selected={value === null} onClick={() => onChange(null)} />
      {shown.map(({ platform, count }) => (
        <PlatformRow
          key={platform}
          name={platform}
          count={count}
          selected={platform === value}
          onClick={() => onChange(platform)}
        />
      ))}
      {shown.length === 0 && <p className="px-3 py-1.5 text-xs text-muted-foreground">No match</p>}
    </div>
  );
}

interface PlatformRowProps {
  name: string;
  count: number;
  selected: boolean;
  onClick: () => void;
}

function PlatformRow({ name, count, selected, onClick }: PlatformRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "focus-ring flex min-h-8 items-center justify-between gap-2 rounded-lg px-3 py-1 text-left text-sm transition-colors",
        selected
          ? "bg-accent-muted font-medium text-accent-muted-foreground"
          : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
      )}
    >
      <span className="min-w-0 break-words">{name}</span>
      <span className="text-xs font-normal">{count}</span>
    </button>
  );
}
