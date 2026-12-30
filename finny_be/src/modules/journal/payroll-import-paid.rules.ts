import { EJournalEntryStatus, EPayrollImportSkipReason } from '@finny/shared';

/** Why another file of the month does not pay an employee again (2i). */
export type TPaidReason =
  | typeof EPayrollImportSkipReason.EmployeeAlreadyPaid
  | typeof EPayrollImportSkipReason.EntryReversed;

/** An entry the payroll files of a month made for an employee, whatever became of it. */
export interface IPayrollMonthEntry {
  employeeId: string;
  status: EJournalEntryStatus;
  /** Its import is not cancelled. */
  isImportInForce: boolean;
  /** "Lập lại bút toán đúng" made it again, and what that made is a draft or in the books. */
  isMadeAgain: boolean;
}

/**
 * 2i, as the BA settled it (1307-q1): one cancelled or deleted by itself is as if it had never been.
 * One reversed comes back to the books when its reversal is cancelled, so it is to be made again
 * from its own page. Once made again, that entry is the pay of the month, whatever became of the
 * first one.
 */
const readPaidReason = ({
  status,
  isImportInForce,
  isMadeAgain,
}: IPayrollMonthEntry): TPaidReason | null => {
  if (isMadeAgain) {
    return EPayrollImportSkipReason.EmployeeAlreadyPaid;
  }
  if (!isImportInForce || status === EJournalEntryStatus.Cancelled) {
    return null;
  }
  return status === EJournalEntryStatus.Reversed
    ? EPayrollImportSkipReason.EntryReversed
    : EPayrollImportSkipReason.EmployeeAlreadyPaid;
};

/** Who has pay of the month already, by employee id, and which way. */
export const findPaidEmployees = (
  entries: readonly IPayrollMonthEntry[],
): Map<string, TPaidReason> => {
  const paid = new Map<string, TPaidReason>();
  for (const entry of entries) {
    const reason = readPaidReason(entry);
    // Of someone with an entry of each kind, the one that counts is told.
    if (
      reason !== null &&
      paid.get(entry.employeeId) !== EPayrollImportSkipReason.EmployeeAlreadyPaid
    ) {
      paid.set(entry.employeeId, reason);
    }
  }
  return paid;
};
