import { ECompanyRole, EJournalEntryOrigin, ICodedRef } from '@finny/shared';
import { joinAccountCodes } from './journal-pairs.rules';

/** QT-59 d: in Release 0 these roles see what each person is paid. From Release 3, a cell does. */
const PAYROLL_ROLES: readonly ECompanyRole[] = [
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Ceo,
  ECompanyRole.Hr,
];

/** Whether someone with these roles at the company of the books sees the payroll lines in detail. */
export const canSeePayroll = (rolesAtCompany: readonly ECompanyRole[]): boolean =>
  rolesAtCompany.some((role) => PAYROLL_ROLES.includes(role));

/** The columns of an entry that `payOriginOf` reads. */
export const PAY_ORIGIN_SELECT = {
  origin: true,
  reversesEntry: { select: { origin: true } },
} as const;

/** Where an entry comes from, and where the one it turns around does. */
export interface IPayOrigin {
  origin: EJournalEntryOrigin;
  /** `null` for an entry that is no reversal. */
  reversesEntry: { origin: EJournalEntryOrigin } | null;
}

/**
 * The origin that says whether an entry is about pay (QT-59 d); every rule below is asked with it. A
 * reversal is made by hand whatever it turns around, and names all that its original names: that of
 * a payroll entry is hidden as the payroll entry is. No reversal is reversed in its turn.
 */
export const payOriginOf = ({ origin, reversesEntry }: IPayOrigin): EJournalEntryOrigin =>
  reversesEntry?.origin ?? origin;

/** The account of what is owed to employees: every line on it is about pay (QT-59 d). */
export const PAYABLE_TO_EMPLOYEES = '334';

/** What says that a line is about pay. */
export interface IPayrollLineCheck {
  /** `payOriginOf` its entry. */
  entryOrigin: EJournalEntryOrigin;
  accountCode: string;
  /** Its expense item is "Lương và các khoản trích theo lương" of FIN-02. */
  isPayrollItem: boolean;
}

/**
 * QT-59 d. Every line of a payroll import counts, the advance on 141 too: each of its entries is of
 * one employee, so a single name left on it tells whose pay the total is.
 */
export const isPayrollLine = ({
  entryOrigin,
  accountCode,
  isPayrollItem,
}: IPayrollLineCheck): boolean =>
  isPayrollItem ||
  entryOrigin === EJournalEntryOrigin.PayrollImport ||
  accountCode.startsWith(PAYABLE_TO_EMPLOYEES);

/** A ledger line as far as hiding pay is concerned. */
export interface IMaskableLine {
  entryId: string;
  /** `payOriginOf` its entry. */
  entryOrigin: EJournalEntryOrigin;
  lineNo: number;
  account: ICodedRef;
  isPayrollItem: boolean;
  debit: number;
  credit: number;
  employeeId: string | null;
  contraAccountText: string;
}

/**
 * What is left of the payroll lines of one entry on one side of one account. Built field by field,
 * so that a field added to the lines later does not slip through.
 */
export interface IPayrollTotal {
  entryId: string;
  /** The first of the lines it stands for. */
  lineNo: number;
  account: ICodedRef;
  debit: number;
  credit: number;
  contraAccountText: string;
}

export type TLedgerRow<TLine> =
  | { isPayrollTotal: false; line: TLine }
  /** Shown with "Nhân viên (đã ẩn)" as its party, and no description. */
  | { isPayrollTotal: true; total: IPayrollTotal };

export interface IMaskOptions {
  canSeePayroll: boolean;
  /** The "Nhân viên" filter of the caller. */
  employeeId?: string;
}

const addToTotal = (total: IPayrollTotal, line: IMaskableLine): IPayrollTotal => ({
  ...total,
  debit: total.debit + line.debit,
  credit: total.credit + line.credit,
  contraAccountText: joinAccountCodes(
    [total.contraAccountText, line.contraAccountText].flatMap((text) =>
      text === '' ? [] : text.split(', '),
    ),
  ),
});

const startTotal = (line: IMaskableLine): IPayrollTotal => ({
  entryId: line.entryId,
  lineNo: line.lineNo,
  account: { id: line.account.id, code: line.account.code, name: line.account.name },
  debit: line.debit,
  credit: line.credit,
  contraAccountText: line.contraAccountText,
});

/**
 * Ledger lines as the caller may see them (QT-59 d, D-13). Who may not see pay gets one total per
 * account and side of each entry. Their employee filter leaves those totals in: filtering person by
 * person would otherwise give away each one's pay.
 *
 * A list that is cut into pages has to do the same in its query, before the cut; this function says
 * what the query must come to.
 */
export const maskPayrollLines = <TLine extends IMaskableLine>(
  lines: readonly TLine[],
  options: IMaskOptions,
): TLedgerRow<TLine>[] => {
  const isFilteredOut = (line: TLine): boolean =>
    options.employeeId !== undefined && line.employeeId !== options.employeeId;

  const rows = new Map<string, TLedgerRow<TLine>>();
  lines.forEach((line) => {
    const { entryId, entryOrigin, lineNo, account, isPayrollItem } = line;
    const isHidden =
      !options.canSeePayroll &&
      isPayrollLine({ entryOrigin, accountCode: account.code, isPayrollItem });
    if (!isHidden) {
      if (!isFilteredOut(line)) rows.set(`${entryId}:${lineNo}`, { isPayrollTotal: false, line });
      return;
    }
    const key = `${entryId}:${account.id}:${line.debit > 0 ? 'debit' : 'credit'}`;
    const found = rows.get(key);
    const total = found?.isPayrollTotal ? addToTotal(found.total, line) : startTotal(line);
    rows.set(key, { isPayrollTotal: true, total });
  });
  return [...rows.values()];
};

/** What the import itself writes: "Lương tháng 07/2025". It says nothing of who is paid. */
export const NAMELESS_PAYROLL_DESCRIPTION = /^Lương tháng (0[1-9]|1[0-2])\/\d{4}$/;

/**
 * The description of an entry of a payroll import may name its employee: one made before v0.4.0
 * does, "Lương tháng 07/2025 NV012", and so may one somebody typed over since.
 */
export const maskEntryDescription = (
  { origin, description }: { origin: EJournalEntryOrigin; description: string },
  options: Pick<IMaskOptions, 'canSeePayroll'>,
): string | null =>
  origin === EJournalEntryOrigin.PayrollImport &&
  !options.canSeePayroll &&
  !NAMELESS_PAYROLL_DESCRIPTION.test(description)
    ? null
    : description;
