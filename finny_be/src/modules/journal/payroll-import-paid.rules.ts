import {
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPayrollImportSkipReason,
  IJournalIssue,
} from '@finny/shared';

/** Why another file of the month does not pay an employee again (2i). */
export type TPaidReason =
  | typeof EPayrollImportSkipReason.EmployeeAlreadyPaid
  | typeof EPayrollImportSkipReason.EntryReversed;

/** Somebody has the pay of a month already. */
export interface IPaidMonth {
  employeeCode: string;
  /** `YYYY-MM`. */
  salaryMonth: string;
}

/** 2i, of an entry made again: neither saved nor posted beside the other pay of the month. */
export const composePaidIssue = ({ employeeCode, salaryMonth }: IPaidMonth): IJournalIssue => ({
  code: EJournalIssueCode.EmployeePaidAlready,
  severity: EJournalIssueSeverity.Error,
  params: { employeeCode, salaryMonth },
});

/** An entry the payroll files of a month made for an employee, whatever became of it. */
export interface IPayrollMonthEntry {
  employeeId: string;
  status: EJournalEntryStatus;
  /** Its import is not cancelled. */
  isImportInForce: boolean;
  /** The entries "Lập lại bút toán đúng" made of it, one after the other: those not cancelled. */
  madeAgain: readonly EJournalEntryStatus[];
}

/**
 * 2i, as the BA settled it (1307-q1): one cancelled or deleted by itself is as if it had never been.
 * One reversed comes back to the books when its reversal is cancelled, so it is to be made again
 * from its own page. Once made again, that entry is the pay of the month, whatever became of the
 * first one: reversed in its turn, it is the one to make again.
 */
const readPaidReason = ({
  status,
  isImportInForce,
  madeAgain,
}: IPayrollMonthEntry): TPaidReason | null => {
  const own = isImportInForce && status !== EJournalEntryStatus.Cancelled ? [status] : [];
  const counted = madeAgain.length > 0 ? madeAgain : own;
  if (counted.length === 0) {
    return null;
  }
  return counted.every((one) => one === EJournalEntryStatus.Reversed)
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
