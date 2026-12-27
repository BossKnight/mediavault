import { FileText, User } from "@/components/ui/icons";
import { StarRating } from "@/components/ui/star-rating";
import { type Tab, Tabs } from "@/components/ui/tabs";
import { EditFooter } from "@/features/catalog/edit-footer";
import type { PartFormProps, PartTab } from "@/features/catalog/part-edit-dialog";
import { CorrectedPlot } from "@/features/catalog/plot-field";
import type { usePartForm } from "@/features/catalog/use-part-form";

interface PartFields {
  rating: number | null;
  overview: string;
}

interface PartFormLayoutProps<Fields extends PartFields>
  extends Pick<PartFormProps<unknown>, "tab" | "onTabChange" | "steps" | "steppedBy" | "onCancel"> {
  form: ReturnType<typeof usePartForm<Fields>>;
  // Ratings belong to things the user owns.
  isRateable: boolean;
  automaticPlot: string;
  mainTab: Tab<PartTab>;
  coverTab?: Tab<PartTab>;
}

/** The tabs a season and an episode share, around the ones only that kind has. */
export function PartForm<Fields extends PartFields>({
  form,
  isRateable,
  automaticPlot,
  mainTab,
  coverTab,
  tab,
  onTabChange,
  ...footer
}: PartFormLayoutProps<Fields>) {
  const { fields, setField, pending, error, save } = form;
  const personalTab: Tab<PartTab> = {
    id: "personal",
    label: "Personal",
    icon: User,
    content: (
      <div className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-surface-foreground">Your rating</span>
        <StarRating value={fields.rating} onChange={(rating) => setField("rating", rating)} />
      </div>
    ),
  };
  const plotTab: Tab<PartTab> = {
    id: "plot",
    label: "Plot",
    icon: FileText,
    content: (
      <CorrectedPlot
        label="Plot"
        rows={14}
        value={fields.overview}
        automatic={automaticPlot}
        onChange={(overview) => setField("overview", overview)}
      />
    ),
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Tabs
        label="What to edit"
        tabs={[mainTab, ...(isRateable ? [personalTab] : []), ...(coverTab ? [coverTab] : []), plotTab]}
        value={tab}
        onChange={onTabChange}
      />
      <EditFooter {...footer} error={error} disabled={pending} saveLabel={pending ? "Saving..." : "Save"} onSave={save} />
    </div>
  );
}
