import { useState } from "react";
import { Button } from "@/components/ui/button";

const MAIN_CHARACTERS = 5;

/** The main characters of a comic or manga, with the rest a press away. */
export function CharacterList({ characters }: { characters: string[] }) {
  const [showAll, setShowAll] = useState(false);
  if (characters.length === 0) return null;

  return (
    <section aria-label="Characters" className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium text-surface-foreground">Characters</h3>
      <ul className="divide-y divide-border/50 border-y border-border/50">
        {(showAll ? characters : characters.slice(0, MAIN_CHARACTERS)).map((name) => (
          <li key={name} className="break-words px-2 py-2.5 font-semibold even:bg-surface-raised/50">
            {name}
          </li>
        ))}
      </ul>
      {characters.length > MAIN_CHARACTERS && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={showAll}
          onClick={() => setShowAll((current) => !current)}
          className="self-start"
        >
          {showAll ? "Show fewer" : `Show all ${characters.length}`}
        </Button>
      )}
    </section>
  );
}
