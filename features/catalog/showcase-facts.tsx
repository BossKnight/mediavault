import { Badge } from "@/components/ui/badge";
import { platformName } from "@/types/media";

export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="break-words text-base">{value}</dd>
    </div>
  );
}

/** The platforms or formats owned. Shows nothing when there are none. */
export function PlatformBadges({ label, platforms }: { label: string; platforms: string[] }) {
  if (platforms.length === 0) return null;
  return (
    <ul aria-label={label} className="flex flex-wrap gap-1.5">
      {platforms.map((platform) => (
        <li key={platform}>
          <Badge tone="accent" className="rounded-md text-sm font-semibold">
            {platformName(platform)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
