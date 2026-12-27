import { useIsbnMatches } from "@/features/catalog/use-isbn-matches";

interface IsbnMatchWarningProps {
  entryId: string;
  isbn: string;
}

const listFormat = new Intl.ListFormat("en", { type: "conjunction" });

function describeMatches(titles: string[]) {
  const names = listFormat.format(titles.map((title) => `“${title}”`));
  return `${names} already ${titles.length === 1 ? "has" : "have"} this ISBN. You can still save it.`;
}

/** Says when another book in the vault has the ISBN being typed. */
export function IsbnMatchWarning({ entryId, isbn }: IsbnMatchWarningProps) {
  const answer = useIsbnMatches(entryId, isbn);

  return (
    <div role="status">
      {answer?.titles === null && (
        <p className="text-xs text-muted-foreground">
          Couldn’t check whether another book has this ISBN. You can still save it.
        </p>
      )}
      {answer?.titles && answer.titles.length > 0 && (
        <p className="break-words rounded-lg bg-warning-muted px-3 py-2 text-sm text-warning-muted-foreground">
          {describeMatches(answer.titles)}
        </p>
      )}
    </div>
  );
}
