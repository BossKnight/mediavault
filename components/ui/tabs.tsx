"use client";

import { type ComponentType, type KeyboardEvent, type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

export interface Tab<Id extends string> {
  id: Id;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  content: ReactNode;
  // Set when the content has nothing to focus, so the keyboard can still scroll it.
  readOnly?: boolean;
}

interface TabsProps<Id extends string> {
  // Names the row of tabs for screen readers.
  label: string;
  tabs: readonly Tab<Id>[];
  value: Id;
  onChange: (id: Id) => void;
}

/** A row of tabs over a scrolling panel. Every panel stays mounted, so switching never loses what was typed. */
export function Tabs<Id extends string>({ label, tabs, value, onChange }: TabsProps<Id>) {
  const baseId = useId();
  const tabId = (id: Id) => `${baseId}-tab-${id}`;
  const panelId = (id: Id) => `${baseId}-panel-${id}`;

  function handleKeyDown(event: KeyboardEvent) {
    const current = tabs.findIndex(({ id }) => id === value);
    const targets: Record<string, number> = {
      ArrowRight: (current + 1) % tabs.length,
      ArrowLeft: (current - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const target = tabs[targets[event.key] ?? -1];
    if (!target) return;
    event.preventDefault();
    onChange(target.id);
    document.getElementById(tabId(target.id))?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="flex shrink-0 gap-1 border-b border-border"
      >
        {tabs.map(({ id, label: tabLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={tabId(id)}
            aria-controls={panelId(id)}
            aria-selected={id === value}
            tabIndex={id === value ? 0 : -1}
            onClick={() => onChange(id)}
            className={cn(
              "focus-ring -mb-px flex min-h-11 flex-1 items-center justify-center gap-2 rounded-t-lg border px-2 text-sm sm:flex-none sm:px-4",
              id === value
                ? "border-border border-b-surface bg-surface font-semibold text-surface-foreground"
                : "border-transparent border-b-border bg-surface-raised font-medium text-muted-foreground hover:text-surface-foreground",
            )}
          >
            <Icon className="hidden h-4 w-4 sm:block" aria-hidden />
            {tabLabel}
          </button>
        ))}
      </div>
      {tabs.map(({ id, content, readOnly }) => (
        <div
          key={id}
          role="tabpanel"
          id={panelId(id)}
          aria-labelledby={tabId(id)}
          hidden={id !== value}
          tabIndex={readOnly ? 0 : undefined}
          // The side padding leaves room for focus rings, which scrolling would cut off.
          className={cn("focus-ring -mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-5", id !== value && "hidden")}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
