export interface TableLine {
  line: number;
  cells: string[];
}

/** Spreadsheets paste as tabs, and some countries' CSV files use semicolons. */
function findDelimiter(heading: string): string {
  return ["\t", ";"].find((delimiter) => heading.includes(delimiter)) ?? ",";
}

export interface ParsedTable {
  lines: TableLine[];
  // Lines that open a quote and never close it.
  unclosedQuotes: number[];
}

/** The text of the quoted cell that opens at `start`, and where it closes. Null when it never does. */
function readQuoted(source: string, start: number, delimiter: string): { text: string; end: number } | null {
  let text = "";
  for (let index = start + 1; index < source.length; index += 1) {
    if (source[index] !== '"') {
      text += source[index];
      continue;
    }
    const next = source[index + 1] ?? "\n";
    if (next === '"') {
      text += '"';
      index += 1;
      continue;
    }
    // Text right after the quote, lines later, means this quote opens another cell and the first never closed.
    if (text.includes("\n") && next !== delimiter && next.trim()) return null;
    return { text, end: index };
  }
  return null;
}

/** Splits CSV or pasted spreadsheet cells into trimmed cells, leaving out blank lines. */
export function parseTable(source: string): ParsedTable {
  const delimiter = findDelimiter(source.split("\n", 1)[0] ?? "");
  const lines: TableLine[] = [];
  const unclosedQuotes: number[] = [];
  let line = 1;
  let current: TableLine = { line, cells: [] };
  let cell = "";

  function endLine() {
    current.cells.push(cell.trim());
    if (current.cells.some(Boolean)) lines.push(current);
    line += 1;
    current = { line, cells: [] };
    cell = "";
  }

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"' && !cell.trim()) {
      const quoted = readQuoted(source, index, delimiter);
      if (quoted) {
        cell = quoted.text;
        line += quoted.text.split("\n").length - 1;
        index = quoted.end;
        continue;
      }
      // Only this line is left out, so one stray quote can't swallow the titles below it.
      unclosedQuotes.push(line);
      current = { line, cells: [] };
      cell = "";
      const lineEnd = source.indexOf("\n", index);
      index = (lineEnd === -1 ? source.length : lineEnd) - 1;
    } else if (character === delimiter) {
      current.cells.push(cell.trim());
      cell = "";
    } else if (character === "\n") endLine();
    else cell += character;
  }
  endLine();
  return { lines, unclosedQuotes };
}
