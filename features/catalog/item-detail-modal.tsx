"use client";

import { useId, useMemo, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ErrorMessage, SignInAgainLink } from "@/components/ui/error-message";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { PlatformField } from "@/features/catalog/platform-field";
import { StarRating } from "@/components/ui/star-rating";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { Loader, Refresh } from "@/components/ui/icons";
import { formatSeasonList, parseSeasonInput } from "@/lib/seasons";
import { SESSION_EXPIRED_MESSAGE, apiErrorMessage } from "@/lib/session-expired";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  OWNERSHIP_STATUS_LABELS,
  getDisplayCoverUrl,
  getDisplayTitle,
  getStatusLabel,
  getStatusOptions,
  type CatalogEntry,
  type OwnershipStatus,
  type WatchStatus,
} from "@/types/media";

const OWNERSHIP_OPTIONS: OwnershipStatus[] = ["OWNED", "WISHLIST"];

interface ItemDetailModalProps {
  entry: CatalogEntry | null;
  onClose: () => void;
  onUpdated: (entry: CatalogEntry) => void;
  onDeleted: (id: string) => void;
}

/**
 * Wrapper that only mounts the form while an entry is selected. Keying by
 * `entry.id` gives each selection a fresh component instance, so the form's
 * local state can initialize directly from `entry` instead of syncing to it
 * via an effect.
 */
export function ItemDetailModal({ entry, onClose, onUpdated, onDeleted }: ItemDetailModalProps) {
  if (!entry) return null;

  return (
    <ItemDetailForm
      key={entry.id}
      entry={entry}
      onClose={onClose}
      onUpdated={onUpdated}
      onDeleted={onDeleted}
    />
  );
}

interface ItemDetailFormProps {
  entry: CatalogEntry;
  onClose: () => void;
  onUpdated: (entry: CatalogEntry) => void;
  onDeleted: (id: string) => void;
}

function ItemDetailForm({ entry, onClose, onUpdated, onDeleted }: ItemDetailFormProps) {
  const { mediaItem } = entry;
  const entryId = entry.id;
  const displayTitle = getDisplayTitle(entry);
  const displayCoverUrl = getDisplayCoverUrl(entry);

  const [status, setStatus] = useState<WatchStatus>(entry.status);
  const [rating, setRating] = useState<number | null>(entry.rating);
  const [reviewNotes, setReviewNotes] = useState(entry.reviewNotes ?? "");
  const [completeSeries, setCompleteSeries] = useState(entry.completeSeries);
  const [ownedSeasonsText, setOwnedSeasonsText] = useState(formatSeasonList(entry.ownedSeasons));
  const [platforms, setPlatforms] = useState(entry.platforms);
  const [titleOverride, setTitleOverride] = useState(entry.titleOverride ?? "");
  const [coverUrlOverride, setCoverUrlOverride] = useState(entry.coverUrlOverride ?? "");
  // Expanded by default when there's already an override to manage, or
  // when the shared cover is missing outright — otherwise collapsed, so
  // most items (where the metadata is already right) don't show two more
  // fields for nothing.
  const [editingMetadata, setEditingMetadata] = useState(
    () => Boolean(entry.titleOverride || entry.coverUrlOverride || !mediaItem.coverUrl),
  );
  const [ownership, setOwnership] = useState<OwnershipStatus>(entry.ownership);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);

  const parsedSeasons = useMemo(() => parseSeasonInput(ownedSeasonsText), [ownedSeasonsText]);
  const hasInvalidSeasons = parsedSeasons.invalidTokens.length > 0;
  const ownershipChanged = ownership !== entry.ownership;
  let saveLabel = "Save changes";
  if (ownershipChanged) saveLabel = ownership === "OWNED" ? "Move to vault" : "Move to wishlist";

  const ownershipLabelId = useId();
  const seasonsInputId = useId();
  const seasonsHintId = useId();
  const seasonsErrorId = useId();

  // Re-fetches the title's details (cover, overview...) from its provider.
  // The rest of the form keeps any unsaved edits.
  async function handleRefresh() {
    setRefreshing(true);
    setRefreshMessage(null);
    try {
      const response = await fetch(`/api/catalog/${entryId}/refresh`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        setRefreshMessage(apiErrorMessage(response, data, "Couldn't refresh the details."));
        return;
      }
      onUpdated(data.entry as CatalogEntry);
      setRefreshMessage("Details updated.");
    } catch {
      setRefreshMessage("Couldn't refresh the details. Check your connection and try again.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    // Ownership is saved together with every other field, so switching lists
    // never discards edits. The owned-only fields are hidden while the item
    // is set to Wishlist but still sent, so they survive a later move back.
    const body: Record<string, unknown> = {
      ownership,
      status,
      rating,
      reviewNotes: reviewNotes.trim() || null,
      titleOverride: titleOverride.trim() || null,
      coverUrlOverride: coverUrlOverride.trim() || null,
    };
    if (mediaItem.mediaType === "TV") {
      body.completeSeries = completeSeries;
      body.ownedSeasons = completeSeries ? [] : parsedSeasons.seasons;
    }
    // Movies and TV store their physical formats (VHS/DVD/Blu-Ray/4K UHD),
    // books their formats (Hardcover, Paperback...), and games their
    // platforms (PS5, PC, Switch...) in the same `platforms` list.
    body.platforms = platforms;

    try {
      const response = await fetch(`/api/catalog/${entryId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(apiErrorMessage(response, data, "Couldn't save your changes."));
        return;
      }

      onUpdated(data.entry as CatalogEntry);
      onClose();
    } catch {
      setError("Couldn't save your changes. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/catalog/${entryId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(apiErrorMessage(response, data, "Couldn't remove this item."));
        return;
      }
      onDeleted(entryId);
      onClose();
    } catch {
      setError("Couldn't remove this item. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent title={displayTitle} className="max-w-xl">
        <div className="flex flex-col gap-5">
          <div className="flex gap-4">
            <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-raised">
              {displayCoverUrl && <EntryCoverImage entry={entry} sizes="96px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">
                {mediaItem.releaseDate?.slice(0, 4) ?? "Unknown year"}
                {mediaItem.creator ? ` · ${mediaItem.creator}` : ""}
              </p>
              {mediaItem.genres.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">{mediaItem.genres.join(", ")}</p>
              )}
              {mediaItem.overview && (
                <p className="mt-2 line-clamp-4 text-xs text-muted-foreground">{mediaItem.overview}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={refreshing || saving}
                  className="-ml-3"
                >
                  {refreshing ? (
                    <Loader className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Refresh className="h-4 w-4" aria-hidden="true" />
                  )}
                  {refreshing ? "Refreshing..." : "Refresh details"}
                </Button>
                {/* Always mounted so the result is announced when it appears. */}
                <p role="status" className="text-xs text-muted-foreground">
                  {refreshMessage}
                  {refreshMessage === SESSION_EXPIRED_MESSAGE && (
                    <>
                      {" "}
                      <SignInAgainLink />
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <span id={ownershipLabelId} className="font-medium text-surface-foreground">
              Ownership
            </span>
            <div
              role="group"
              aria-labelledby={ownershipLabelId}
              className="flex gap-1 rounded-lg border border-border bg-surface p-1"
            >
              {OWNERSHIP_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setOwnership(option)}
                  disabled={saving}
                  aria-pressed={ownership === option}
                  className={`focus-ring min-h-10 flex-1 rounded-md py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    ownership === option
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:text-surface-foreground"
                  }`}
                >
                  {OWNERSHIP_STATUS_LABELS[option]}
                </button>
              ))}
            </div>
            {ownershipChanged && (
              <p className="text-xs text-muted-foreground">
                {ownership === "OWNED"
                  ? "Saving moves this to your vault. Set its status and format below first if you like."
                  : "Saving moves this to your wishlist."}
              </p>
            )}
          </div>

          {ownership === "OWNED" && (
            <>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMetadata((current) => !current)}
                  className="focus-ring self-start text-xs font-medium text-accent hover:text-accent-hover"
                >
                  {editingMetadata ? "Hide title/cover editing" : "Title or cover not right? Fix it"}
                </button>

                {editingMetadata && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-medium text-surface-foreground">Title</span>
                      <Input
                        value={titleOverride}
                        onChange={(event) => setTitleOverride(event.target.value)}
                        placeholder={mediaItem.title}
                      />
                      {entry.titleOverride && (
                        <button
                          type="button"
                          onClick={() => setTitleOverride("")}
                          className="self-start text-xs text-muted-foreground hover:text-foreground"
                        >
                          Reset to &ldquo;{mediaItem.title}&rdquo;
                        </button>
                      )}
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-medium text-surface-foreground">Cover image URL</span>
                      <Input
                        value={coverUrlOverride}
                        onChange={(event) => setCoverUrlOverride(event.target.value)}
                        placeholder={mediaItem.coverUrl ?? "https://..."}
                      />
                      {entry.coverUrlOverride && (
                        <button
                          type="button"
                          onClick={() => setCoverUrlOverride("")}
                          className="self-start text-xs text-muted-foreground hover:text-foreground"
                        >
                          Reset to original cover
                        </button>
                      )}
                    </label>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-medium text-surface-foreground">Status</span>
                  <Select value={status} onValueChange={(value) => setStatus(value as WatchStatus)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {getStatusOptions(mediaItem.mediaType).map((option) => (
                        <SelectItem key={option} value={option}>
                          {getStatusLabel(option, mediaItem.mediaType)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>

                <div className="flex flex-col gap-1.5 text-sm">
                  <span className="font-medium text-surface-foreground">Your rating</span>
                  <StarRating value={rating} onChange={setRating} />
                </div>
              </div>

              {mediaItem.mediaType === "TV" && (
                <div className="flex flex-col gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={completeSeries}
                      onChange={(event) => setCompleteSeries(event.target.checked)}
                    />
                    <span className="font-medium text-surface-foreground">Complete series (own every season)</span>
                  </label>

                  {!completeSeries && (
                    <div className="flex flex-col gap-1.5 text-sm">
                      <label htmlFor={seasonsInputId} className="font-medium text-surface-foreground">
                        Seasons owned
                      </label>
                      <Input
                        id={seasonsInputId}
                        value={ownedSeasonsText}
                        onChange={(event) => setOwnedSeasonsText(event.target.value)}
                        placeholder="e.g. 1, 2, 6"
                        aria-describedby={
                          hasInvalidSeasons ? `${seasonsHintId} ${seasonsErrorId}` : seasonsHintId
                        }
                        aria-invalid={hasInvalidSeasons ? true : undefined}
                      />
                      <span id={seasonsHintId} className="text-xs text-muted-foreground">
                        List the season numbers you own, separated by commas.
                      </span>
                      {parsedSeasons.seasons.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {parsedSeasons.seasons.map((season) => (
                            <Badge key={season} tone="accent">
                              Season {season}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {hasInvalidSeasons && (
                        <p id={seasonsErrorId} role="alert" className="text-xs text-danger">
                          Not recognized as season numbers, so they won&rsquo;t be saved:{" "}
                          {parsedSeasons.invalidTokens.join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <PlatformField
                mediaType={mediaItem.mediaType}
                value={platforms}
                onChange={setPlatforms}
              />

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-surface-foreground">Notes</span>
                <Textarea rows={3} value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} />
              </label>
            </>
          )}

          {error && <ErrorMessage message={error} />}

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            {confirmingDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  Remove from your {entry.ownership === "OWNED" ? "vault" : "wishlist"}?
                </span>
                <Button variant="danger" size="sm" onClick={handleDelete} disabled={deleting}>
                  {deleting ? "Removing..." : "Confirm"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmingDelete(true)}
                className="self-start sm:self-auto"
              >
                Remove
              </Button>
            )}

            <Button onClick={handleSave} disabled={saving || deleting} className="w-full sm:w-auto">
              {saving ? "Saving..." : saveLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
