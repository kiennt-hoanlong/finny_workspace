import {
  EPayrollImportAccount,
  IPayrollImportEntryAmounts,
  PAYROLL_IMPORT_ACCOUNT_DEFAULTS,
  TPayrollColumnTotals,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeContraTexts, totalOf } from './journal-entry-draft.rules';
import { IBalanceAccount, partyDimensionOf } from './ledger-balance.rules';
import { formatSalaryMonth } from './payroll-import-cells';
import { IPayrollTakenRow } from './payroll-import-row.rules';

/** An account chosen for the import, with what tells whether its lines are kept by person. */
export type TPayrollAccount = Pick<IBalanceAccount, 'id' | 'requiresEmployee' | 'tracksPartner'> & {
  code: string;
};

/** One for each of the eight boxes of the form. Two boxes may hold the same account. */
export type TPayrollAccounts = Readonly<Record<EPayrollImportAccount, TPayrollAccount>>;

export interface IPayrollEntryLine {
  lineNo: number;
  accountId: string;
  debit: number;
  credit: number;
  employeeId: string | null;
  departmentId: string | null;
  expenseItemId: string | null;
  contraAccountText: string;
}

export interface IPayrollEntryDraft {
  lines: IPayrollEntryLine[];
  /** The lines on the expense account of the row: the ones a department is asked of. */
  expenseLineNos: number[];
  totalAmount: Prisma.Decimal;
}

/** What the lines point to besides the row itself. */
export interface IPayrollEntryTargets {
  accounts: TPayrollAccounts;
  /** "Lương và các khoản trích theo lương"; `null` when the catalogue has none. */
  expenseItemId: string | null;
}

const EXPENSE = 'expense';

/** What a line is for: the account of a box, or the expense account of the row. */
type TLineRole = EPayrollImportAccount | typeof EXPENSE;

/** One debit and the credits against it. */
interface IPosting {
  debit: TLineRole;
  credits: readonly (readonly [role: TLineRole, amount: number])[];
}

/** "Sinh bút toán" of UC 4.16, in its order. */
const composePostings = (amounts: TPayrollColumnTotals): IPosting[] => [
  {
    debit: EXPENSE,
    credits: [[EPayrollImportAccount.Payable, amounts.salary + amounts.allowance]],
  },
  {
    debit: EPayrollImportAccount.Payable,
    credits: [
      [EPayrollImportAccount.SocialInsurance, amounts.employeeSocialInsurance],
      [EPayrollImportAccount.HealthInsurance, amounts.employeeHealthInsurance],
      [EPayrollImportAccount.UnemploymentInsurance, amounts.employeeUnemploymentInsurance],
    ],
  },
  {
    debit: EPayrollImportAccount.Payable,
    credits: [[EPayrollImportAccount.Advance, amounts.advanceDeduction]],
  },
  {
    debit: EPayrollImportAccount.Payable,
    credits: [[EPayrollImportAccount.OtherReceivable, amounts.otherDeduction]],
  },
  {
    debit: EPayrollImportAccount.Payable,
    credits: [[EPayrollImportAccount.IncomeTax, amounts.personalIncomeTax]],
  },
  {
    debit: EXPENSE,
    credits: [
      [EPayrollImportAccount.SocialInsurance, amounts.companySocialInsurance],
      [EPayrollImportAccount.HealthInsurance, amounts.companyHealthInsurance],
      [EPayrollImportAccount.UnemploymentInsurance, amounts.companyUnemploymentInsurance],
      [EPayrollImportAccount.UnionFee, amounts.unionFee],
    ],
  },
];

/**
 * The entry of one employee (QT-82 e), typed line by line: a debit then its credits, so that
 * whoever cuts it into pairs meets each group whole. An amount of 0 makes no line. A line of any of
 * the eight accounts names the employee when its account is kept by person or by partner ("Đối
 * tượng trên dòng"); on any other account it names nobody.
 */
export const composePayrollEntry = (
  { employee, expenseAccount, departmentId, amounts }: IPayrollTakenRow,
  { accounts, expenseItemId }: IPayrollEntryTargets,
): IPayrollEntryDraft => {
  const sides = composePostings(amounts).flatMap(({ debit, credits }) => {
    const kept = credits.filter(([, amount]) => amount > 0);
    const total = kept.reduce((sum, [, amount]) => sum + amount, 0);
    return total === 0
      ? []
      : [
          { role: debit, debit: total, credit: 0 },
          ...kept.map(([role, amount]) => ({ role, debit: 0, credit: amount })),
        ];
  });
  const placed = sides.map(({ role, ...side }, index) => ({
    ...side,
    role,
    accountCode: role === EXPENSE ? expenseAccount.code : accounts[role].code,
    lineNo: index + 1,
    pairNo: null,
  }));
  const contraTexts = composeContraTexts(placed);
  const lines = placed.map(({ role, lineNo, debit, credit }, index): IPayrollEntryLine => {
    const line = { lineNo, debit, credit, contraAccountText: contraTexts[index] ?? '' };
    if (role === EXPENSE) {
      return {
        ...line,
        accountId: expenseAccount.id,
        employeeId: null,
        departmentId,
        expenseItemId,
      };
    }
    const account = accounts[role];
    return {
      ...line,
      accountId: account.id,
      employeeId: partyDimensionOf(account) === null ? null : employee.id,
      departmentId: null,
      expenseItemId: null,
    };
  });
  return {
    lines,
    expenseLineNos: placed.filter(({ role }) => role === EXPENSE).map(({ lineNo }) => lineNo),
    totalAmount: totalOf(lines),
  };
};

/** "Lương tháng 07/2025": it does not say whose pay it is. `month`: `YYYY-MM`. */
export const composePayrollDescription = (month: string): string =>
  `Lương tháng ${formatSalaryMonth(month)}`;

interface IBookedLine {
  accountCode: string;
  debit: number;
  credit: number;
}

/**
 * What the entry of an import made before v0.4.0 says of its row of the file, which that import did
 * not keep: its lines all went to the accounts the boxes now start with. The salary and the
 * allowance are one amount there.
 */
export const readBookedAmounts = (lines: readonly IBookedLine[]): IPayrollImportEntryAmounts => {
  const sumOf = (box: EPayrollImportAccount, side: 'debit' | 'credit'): number =>
    lines
      .filter(({ accountCode }) => accountCode === PAYROLL_IMPORT_ACCOUNT_DEFAULTS[box])
      .reduce((sum, line) => sum + line[side], 0);
  const heldBack = sumOf(EPayrollImportAccount.Payable, 'debit');
  const personalIncomeTax = sumOf(EPayrollImportAccount.IncomeTax, 'credit');
  return {
    salary: null,
    allowance: null,
    employeeInsurance:
      heldBack -
      personalIncomeTax -
      sumOf(EPayrollImportAccount.Advance, 'credit') -
      sumOf(EPayrollImportAccount.OtherReceivable, 'credit'),
    personalIncomeTax,
    netPay: sumOf(EPayrollImportAccount.Payable, 'credit') - heldBack,
  };
};
