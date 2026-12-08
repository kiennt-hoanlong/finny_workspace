/** Sum of a numeric column for the total row; empty cells count as 0. */
export const sumBy = <T>(rows: readonly T[], getValue: (row: T) => number | null | undefined) =>
  rows.reduce((total, row) => total + (getValue(row) ?? 0), 0);
