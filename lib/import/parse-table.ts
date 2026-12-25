export interface TableLine {
  line: number;
  cells: string[];
}

/** Spreadsheets paste as tabs, and some countries' CSV files use semicolons. */
function findDelimiter(heading: string): string {
  return ["\t", ";"].find((delimiter) => heading.includes(delimiter)) ?? ",";
}

/** Splits CSV or pasted spreadsheet cells into trimmed cells, leaving out blank lines. */
export function parseTable(source: string): TableLine[] {
  const delimiter = findDelimiter(source.split("\n", 1)[0] ?? "");
  const table: TableLine[] = [];
  let line = 1;
  let current: TableLine = { line, cells: [] };
  let cell = "";
  let isQuoted = false;

  function endLine() {
    current.cells.push(cell.trim());
    if (current.cells.some(Boolean)) table.push(current);
    cell = "";
    current = { line, cells: [] };
  }

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === "\n") line += 1;

    if (isQuoted) {
      if (character !== '"') cell += character;
      else if (source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else isQuoted = false;
    } else if (character === '"' && !cell.trim()) isQuoted = true;
    else if (character === delimiter) {
      current.cells.push(cell.trim());
      cell = "";
    } else if (character === "\n") endLine();
    else cell += character;
  }
  endLine();
  return table;
}
