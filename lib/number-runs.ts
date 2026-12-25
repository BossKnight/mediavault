/** Numbers from low to high with runs collapsed: "1–3, 6". Empty when there are none. */
export function describeRuns(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const runs: { first: number; last: number }[] = [];
  for (const number of sorted) {
    const current = runs.at(-1);
    if (current && number === current.last + 1) current.last = number;
    else runs.push({ first: number, last: number });
  }
  return runs.map(({ first, last }) => (first === last ? `${first}` : `${first}–${last}`)).join(", ");
}
