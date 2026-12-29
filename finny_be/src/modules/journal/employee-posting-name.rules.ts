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

/** What a line keeps of the name its employee had when it was posted. */
interface IMarkedLine {
  employeeId: string | null;
  employeeNameLogSeq: number | null;
}

/**
 * The mark an entry was first posted with, for one employee: an amendment may have added lines of
 * theirs since, with a later mark, or lines of someone else. `null`: no line of theirs is left.
 */
export const findFirstMark = (
  lines: readonly IMarkedLine[],
  employeeId: string | null,
): Pick<IMarkedLine, 'employeeNameLogSeq'> | null => {
  const marks = lines
    .filter((line) => employeeId !== null && line.employeeId === employeeId)
    .map(({ employeeNameLogSeq }) => employeeNameLogSeq ?? 0);
  return marks.length === 0 ? null : { employeeNameLogSeq: Math.min(...marks) || null };
};
