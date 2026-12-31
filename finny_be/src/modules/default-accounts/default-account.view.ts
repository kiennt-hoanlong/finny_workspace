import { IDefaultAccount } from '@finny/shared';
import { Prisma } from '@prisma/client';

const CODED_REF = { select: { id: true, code: true, name: true } } as const;

export const DEFAULT_ACCOUNT_SELECT = {
  id: true,
  companyId: true,
  voucherTypeId: true,
  transactionKind: true,
  lineRole: true,
  side: true,
  accountId: true,
  status: true,
  updatedAt: true,
  company: { select: { id: true, name: true } },
  voucherType: CODED_REF,
  account: CODED_REF,
} satisfies Prisma.DefaultAccountSelect;

export type TDefaultAccountRow = Prisma.DefaultAccountGetPayload<{
  select: typeof DEFAULT_ACCOUNT_SELECT;
}>;

/** The values a line of the log keeps of a row, before or after a save. */
export const composeDefaultAccountValues = (row: {
  companyId: string | null;
  voucherTypeId: string | null;
  transactionKind: string | null;
  lineRole: string;
  side: string;
  accountId: string;
}) => ({
  companyId: row.companyId,
  voucherTypeId: row.voucherTypeId,
  transactionKind: row.transactionKind,
  lineRole: row.lineRole,
  side: row.side,
  accountId: row.accountId,
});

export const toDefaultAccountView = (row: TDefaultAccountRow): IDefaultAccount => ({
  id: row.id,
  company: row.company,
  voucherType: row.voucherType,
  transactionKind: row.transactionKind,
  lineRole: row.lineRole,
  side: row.side,
  account: row.account,
  status: row.status,
  updatedAt: row.updatedAt.toISOString(),
});
