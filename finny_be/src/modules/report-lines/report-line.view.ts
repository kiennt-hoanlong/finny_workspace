import { IReportLine, IReportLineAccount } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { isLineAssignable } from './report-line-account.rules';

const CODED_REF = { select: { id: true, code: true, name: true } } as const;

export const REPORT_LINE_SELECT = {
  id: true,
  template: true,
  code: true,
  name: true,
  parentId: true,
  isTotal: true,
  formula: true,
  isNegative: true,
  _count: { select: { accounts: true } },
} satisfies Prisma.ReportLineSelect;

type TReportLineRow = Prisma.ReportLineGetPayload<{ select: typeof REPORT_LINE_SELECT }>;

export const toReportLineView = ({ _count, ...line }: TReportLineRow): IReportLine => ({
  id: line.id,
  template: line.template,
  code: line.code,
  name: line.name,
  parentId: line.parentId,
  isTotal: line.isTotal,
  formula: line.formula,
  isNegative: line.isNegative,
  accountCount: _count.accounts,
  isAssignable: isLineAssignable(line),
});

export const REPORT_LINE_ACCOUNT_SELECT = {
  id: true,
  reportLineId: true,
  accountId: true,
  method: true,
  contraAccountId: true,
  sign: true,
  term: true,
  isSeeded: true,
  updatedAt: true,
  account: CODED_REF,
  contraAccount: CODED_REF,
  reportLine: { select: { template: true, code: true, isTotal: true } },
} satisfies Prisma.ReportLineAccountSelect;

export type TReportLineAccountRow = Prisma.ReportLineAccountGetPayload<{
  select: typeof REPORT_LINE_ACCOUNT_SELECT;
}>;

export const toReportLineAccountView = (row: TReportLineAccountRow): IReportLineAccount => ({
  id: row.id,
  account: row.account,
  method: row.method,
  contraAccount: row.contraAccount,
  sign: row.sign,
  term: row.term,
  isSeeded: row.isSeeded,
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * The values a line of the log keeps of a row, before or after a save. The codes are kept with the
 * ids: they name the row in the exception report and in MSG-CHUNG-10 once it is deleted.
 */
export const composeReportLineAccountValues = (row: TReportLineAccountRow) => ({
  template: row.reportLine.template,
  reportLineId: row.reportLineId,
  reportLineCode: row.reportLine.code,
  accountId: row.accountId,
  accountCode: row.account?.code ?? null,
  method: row.method,
  contraAccountId: row.contraAccountId,
  contraAccountCode: row.contraAccount?.code ?? null,
  sign: row.sign,
  term: row.term,
});
