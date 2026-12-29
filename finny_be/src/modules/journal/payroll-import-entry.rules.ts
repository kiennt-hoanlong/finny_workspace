import { INumberingFormat, TPayrollColumnTotals } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeContraTexts, totalOf } from './journal-entry-draft.rules';
import { formatSequenceNumber, INumberingCycle } from './journal-numbering.rules';
import { IBalanceAccount, partyDimensionOf } from './ledger-balance.rules';
import { IPayrollTakenRow } from './payroll-import-file.rules';

/**
 * Bảng 4.16b: where each amount goes. The accounts are the same at every company (QT-82 e). The
 * table says 334, which takes no line of its own: FIN-02 loads it with 3341 and 3348 under it, and a
 * line is written to a detail account (QT-14b). 3341 is the one for employees.
 */
const ACCOUNT = {
  Payable: '3341',
  SocialInsurance: '3383',
  HealthInsurance: '3384',
  UnemploymentInsurance: '3386',
  UnionFee: '3382',
  IncomeTax: '3335',
  Advance: '141',
  OtherReceivable: '1388',
} as const;

export const PAYROLL_ACCOUNT_CODES: readonly string[] = Object.values(ACCOUNT);

/** What an employee owes, held back from their pay. */
const DEDUCTION_ACCOUNT_CODES: readonly string[] = [ACCOUNT.Advance, ACCOUNT.OtherReceivable];

/** An account of Bảng 4.16b, with what tells whether its lines are kept by person. */
export type TPayrollAccount = Pick<IBalanceAccount, 'id' | 'requiresEmployee' | 'tracksPartner'>;

/**
 * QT-82 e: a line of 3341 always says whose pay it is. One of a deduction does when the lines of its
 * account are kept by person; on any other account it names nobody (BA-Q-093).
 */
const namesEmployee = (code: string, account: TPayrollAccount): boolean =>
  code === ACCOUNT.Payable ||
  (DEDUCTION_ACCOUNT_CODES.includes(code) && partyDimensionOf(account) !== null);

/** "Phiếu kế toán", the document type of every payroll entry. */
export const PAYROLL_DOCUMENT_TYPE_CODE = 'PKT';

/**
 * M-01, until the BA answers: no rule numbers the documents of 2025 and 2026 (QT-10 k), and 4.16
 * step 6 wants consecutive numbers, so Finny gives them this look, counted by year.
 */
export const PAYROLL_DOCUMENT_FORMAT: INumberingFormat = {
  prefix: PAYROLL_DOCUMENT_TYPE_CODE,
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
};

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
  totalAmount: Prisma.Decimal;
}

/** What the lines point to besides the row itself. */
export interface IPayrollEntryTargets {
  /** By code: each of `PAYROLL_ACCOUNT_CODES`. */
  accounts: ReadonlyMap<string, TPayrollAccount>;
  /** "Lương và các khoản trích theo lương"; `null` when the catalogue has none. */
  expenseItemId: string | null;
}

/** One debit and the credits against it. */
interface IPosting {
  debitCode: string;
  credits: readonly (readonly [accountCode: string, amount: number])[];
}

/** Bảng 4.16b, in its order. */
const composePostings = (expenseCode: string, amounts: TPayrollColumnTotals): IPosting[] => [
  {
    debitCode: expenseCode,
    credits: [[ACCOUNT.Payable, amounts.salary + amounts.allowance]],
  },
  {
    debitCode: ACCOUNT.Payable,
    credits: [
      [ACCOUNT.SocialInsurance, amounts.employeeSocialInsurance],
      [ACCOUNT.HealthInsurance, amounts.employeeHealthInsurance],
      [ACCOUNT.UnemploymentInsurance, amounts.employeeUnemploymentInsurance],
    ],
  },
  { debitCode: ACCOUNT.Payable, credits: [[ACCOUNT.Advance, amounts.advanceDeduction]] },
  { debitCode: ACCOUNT.Payable, credits: [[ACCOUNT.OtherReceivable, amounts.otherDeduction]] },
  { debitCode: ACCOUNT.Payable, credits: [[ACCOUNT.IncomeTax, amounts.personalIncomeTax]] },
  {
    debitCode: expenseCode,
    credits: [
      [ACCOUNT.SocialInsurance, amounts.companySocialInsurance],
      [ACCOUNT.HealthInsurance, amounts.companyHealthInsurance],
      [ACCOUNT.UnemploymentInsurance, amounts.companyUnemploymentInsurance],
      [ACCOUNT.UnionFee, amounts.unionFee],
    ],
  },
];

/**
 * The entry of one employee (QT-82 e, Bảng 4.16b), typed line by line: a debit then its credits, so
 * that whoever cuts it into pairs meets each group whole. An amount of 0 makes no line.
 */
export const composePayrollEntry = (
  { employee, expenseAccount, departmentId, amounts }: IPayrollTakenRow,
  { accounts, expenseItemId }: IPayrollEntryTargets,
): IPayrollEntryDraft => {
  const sides = composePostings(expenseAccount.code, amounts).flatMap(({ debitCode, credits }) => {
    const kept = credits.filter(([, amount]) => amount > 0);
    const total = kept.reduce((sum, [, amount]) => sum + amount, 0);
    return total === 0
      ? []
      : [
          { accountCode: debitCode, debit: total, credit: 0 },
          ...kept.map(([accountCode, amount]) => ({ accountCode, debit: 0, credit: amount })),
        ];
  });
  const placed = sides.map((side, index) => ({ ...side, lineNo: index + 1, pairNo: null }));
  const contraTexts = composeContraTexts(placed);
  const lines = placed.map(({ accountCode, lineNo, debit, credit }, index): IPayrollEntryLine => {
    const line = { lineNo, debit, credit, contraAccountText: contraTexts[index] ?? '' };
    if (accountCode === expenseAccount.code) {
      return {
        ...line,
        accountId: expenseAccount.id,
        employeeId: null,
        departmentId,
        expenseItemId,
      };
    }
    const account = accounts.get(accountCode);
    if (account === undefined) {
      throw new Error(`Payroll account ${accountCode} was not looked up`);
    }
    return {
      ...line,
      accountId: account.id,
      employeeId: namesEmployee(accountCode, account) ? employee.id : null,
      departmentId: null,
      expenseItemId: null,
    };
  });
  return { lines, totalAmount: totalOf(lines) };
};

/** "Lương tháng 07/2025 NV012". `month`: `YYYY-MM`. */
export const composePayrollDescription = (month: string, employeeCode: string): string =>
  `Lương tháng ${month.slice(5, 7)}/${month.slice(0, 4)} ${employeeCode}`;

/**
 * `count` document numbers of a cycle after `lastSeq`, one after the other, passing over the ones
 * someone typed on a draft of the same import.
 */
export const composePayrollDocumentNumbers = (
  count: number,
  cycle: INumberingCycle,
  lastSeq: number,
  typed: ReadonlySet<string>,
): string[] => {
  const numbers: string[] = [];
  for (let seq = lastSeq + 1; numbers.length < count; seq += 1) {
    const number = formatSequenceNumber(PAYROLL_DOCUMENT_FORMAT, cycle, seq);
    if (!typed.has(number)) numbers.push(number);
  }
  return numbers;
};
