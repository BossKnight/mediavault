/** The copies in the vault that carry a scanned barcode. */
export function OwnedCopiesNote({ copies }: { copies: string[] }) {
  return (
    <div className="text-sm text-muted-foreground">
      <ul>
        {copies.map((copy) => (
          <li key={copy} className="break-words">
            {copy}
          </li>
        ))}
      </ul>
      <p>Matched by barcode.</p>
    </div>
  );
}
