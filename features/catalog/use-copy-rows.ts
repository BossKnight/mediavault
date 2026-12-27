import { useRef, useState } from "react";
import type { CopyFields } from "@/lib/copies";

export const BLANK_COPY: CopyFields = { format: null, edition: null, seasons: [], completeSeries: false };

export interface CopyRow {
  key: number;
  copy: CopyFields;
}

export type CopyRows = ReturnType<typeof useCopyRows>;

/**
 * The copies being edited, each with a key that lasts as others come and go. A copy left
 * blank isn't saved, so an empty list starts with a blank one ready to fill in. `initialCopies`
 * is read once; edits are reported through `onChange`.
 */
export function useCopyRows(initialCopies: CopyFields[], onChange: (copies: CopyFields[]) => void) {
  const [rows, setRows] = useState<CopyRow[]>(() =>
    (initialCopies.length > 0 ? initialCopies : [BLANK_COPY]).map((copy, index) => ({ key: index, copy })),
  );
  const nextKey = useRef(rows.length);

  function update(next: CopyRow[]) {
    setRows(next);
    onChange(next.map(({ copy }) => copy));
  }

  return {
    rows,
    changeCopy: (key: number, copy: CopyFields) => update(rows.map((row) => (row.key === key ? { key, copy } : row))),
    removeCopy: (key: number) => update(rows.filter((row) => row.key !== key)),
    addCopy: () => update([...rows, { key: nextKey.current++, copy: BLANK_COPY }]),
  };
}
