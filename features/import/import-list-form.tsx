import { type ChangeEvent, type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MAX_IMPORT_ROWS, parseImportList, type ImportRow, type ParsedList } from "@/lib/import/parse-list";
import { MEDIA_TYPES, MEDIA_TYPE_SECTION_LABELS, type MediaType } from "@/types/media";

const EXAMPLE = `Title, Type, Format, Year
Alien, Movie, 4K UHD, 1979
Halo 3, Game, Xbox 360, 2007`;

// Long enough for any list the import takes.
const MAX_FILE_BYTES = 1024 * 1024;

function listError({ rows, problems }: ParsedList): string | null {
  if (rows.length > MAX_IMPORT_ROWS) {
    return `This list has ${rows.length} titles. Import up to ${MAX_IMPORT_ROWS} at a time.`;
  }
  if (rows.length === 0 && problems.length === 0) return "Add at least one title.";
  return null;
}

interface ImportListFormProps {
  onStart: (rows: ImportRow[]) => void;
}

/** Takes a list as a file or pasted text, and shows any lines it can't use. */
export function ImportListForm({ onStart }: ImportListFormProps) {
  const [text, setText] = useState("");
  const [defaultType, setDefaultType] = useState<MediaType>("MOVIE");
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<ParsedList["problems"]>([]);
  const textId = useId();
  const hintId = useId();
  const typeId = useId();
  const fileId = useId();

  function changeText(value: string) {
    setText(value);
    setError(null);
    setProblems([]);
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) setError("That file is too big for a list of titles. Choose a CSV or text file.");
    else changeText(await file.text());
    // Lets the same file be chosen again after it's corrected.
    input.value = "";
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseImportList(text, defaultType);
    const problem = listError(parsed);
    setError(problem);
    setProblems(parsed.problems);
    if (!problem && parsed.problems.length === 0) onStart(parsed.rows);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fileId} className="text-sm font-medium text-foreground">
          CSV or text file
        </label>
        <input
          id={fileId}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          onChange={(event) => void handleFile(event)}
          className="focus-ring w-full rounded-lg border border-border bg-surface p-1.5 text-sm text-muted-foreground file:mr-3 file:h-8 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface-raised file:px-3 file:text-sm file:font-medium file:text-surface-foreground hover:border-muted-foreground"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={textId} className="text-sm font-medium text-foreground">
          Or paste your list
        </label>
        <Textarea
          id={textId}
          aria-describedby={hintId}
          value={text}
          onChange={(event) => changeText(event.target.value)}
          placeholder={EXAMPLE}
          rows={10}
          spellCheck={false}
          className="font-mono"
        />
        <p id={hintId} className="text-sm text-muted-foreground">
          Put one title on each line. To include more, start with a heading line. It can name these columns: Title, Type,
          Format (or Platform), Year, Edition, Seasons and Check.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={typeId} className="text-sm font-medium text-foreground">
          Titles without a type are
        </label>
        <Select value={defaultType} onValueChange={(value) => setDefaultType(value as MediaType)}>
          <SelectTrigger id={typeId} className="sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MEDIA_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {MEDIA_TYPE_SECTION_LABELS[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && <ErrorMessage message={error} />}
      {problems.length > 0 && (
        <div role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          <p className="font-medium">Correct these lines, then try again.</p>
          <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto">
            {problems.map(({ line, message }) => (
              <li key={line}>
                Line {line}: {message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button type="submit" className="sm:self-start" disabled={!text.trim()}>
        Find these titles
      </Button>
    </form>
  );
}
