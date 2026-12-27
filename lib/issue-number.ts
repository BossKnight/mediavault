/** "700.1" sorts as 700.1 and "1.MU" as 1; "1/2" and "Annual" have no number to sort by. */
export function readIssueOrder(issueNumber: string | null | undefined): number | null {
  const match = issueNumber?.match(/^-?\d+(\.\d+)?(?!\d*\/)/);
  return match ? Number(match[0]) : null;
}
