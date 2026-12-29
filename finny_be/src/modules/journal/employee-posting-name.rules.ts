/** A change of the name of an employee record, as the audit log holds it. */
export interface INameChange {
  seq: number;
  /** The name until that change. */
  before: string;
}

/**
 * The name an employee had when a line was posted (FIN-01 QT-21 l, Bảng 4.4 row 2): the one the
 * first later change replaced, or today's when nothing changed it since. `logSeq`: the change in
 * force at posting; `null` when the name had never changed.
 */
export const nameAtPosting = (
  changes: readonly INameChange[],
  logSeq: number | null,
  currentName: string,
): string =>
  changes
    .filter(({ seq }) => seq > (logSeq ?? 0))
    .reduce<INameChange | null>(
      (first, change) => (first === null || change.seq < first.seq ? change : first),
      null,
    )?.before ?? currentName;
