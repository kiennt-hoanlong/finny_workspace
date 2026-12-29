import { EApprovalRequestKind, ICashSource } from '@finny/shared';
import { CashSourceKind, CashSourceStatus, CatalogStatus, Prisma } from '@prisma/client';
import { maskAccountNumber } from './cash-source.rules';

export const CASH_SOURCE_SELECT = {
  id: true,
  companyId: true,
  code: true,
  name: true,
  kind: true,
  bankId: true,
  bank: { select: { id: true, shortName: true } },
  walletProvider: true,
  accountNumber: true,
  branch: true,
  currencyCode: true,
  currency: { select: { status: true } },
  accountId: true,
  account: { select: { id: true, code: true, name: true } },
  custodianUserId: true,
  custodian: { select: { id: true, name: true, status: true } },
  minBalance: true,
  maxCashBalance: true,
  confirmationFileId: true,
  confirmationFile: { select: { id: true, fileName: true, sizeBytes: true } },
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CashSourceSelect;

export type TCashSourceRow = Prisma.CashSourceGetPayload<{ select: typeof CASH_SOURCE_SELECT }>;

/** What the view needs beyond the row: who looks, and what waits for the CEO. */
export interface ICashSourceViewContext {
  /** Holds Create or Update on FIN-02: sees the whole account number (QT-59 k). */
  seesFullNumber: boolean;
  pendingKinds: EApprovalRequestKind[];
  withdrawableRequestId: string | null;
  /** The custodian resigned at the company (QT-59 l). */
  isCustodianResigned: boolean;
  /** The accounts the company may post to now (QT-59 o). */
  postableAccountIds: ReadonlySet<string>;
}

const toNumber = (amount: Prisma.Decimal | null): number | null =>
  amount === null ? null : amount.toNumber();

export const toCashSourceView = (
  row: TCashSourceRow,
  context: ICashSourceViewContext,
): ICashSource => {
  const isMasked = !context.seesFullNumber && row.accountNumber !== null;
  const custodianGone = context.isCustodianResigned || row.custodian.status !== 'ACTIVE';
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    kind: row.kind,
    bank: row.bank,
    walletProvider: row.walletProvider,
    accountNumber:
      row.accountNumber && isMasked ? maskAccountNumber(row.accountNumber) : row.accountNumber,
    isAccountNumberMasked: isMasked,
    branch: row.branch,
    currencyCode: row.currencyCode,
    account: row.account,
    custodian: { id: row.custodian.id, fullName: row.custodian.name },
    minBalance: toNumber(row.minBalance),
    maxCashBalance: toNumber(row.maxCashBalance),
    confirmationFile: row.confirmationFile,
    status: row.status,
    isMissingFile: row.kind === CashSourceKind.BANK && row.confirmationFileId === null,
    needsCustodianChange: row.status !== CashSourceStatus.INACTIVE && custodianGone,
    pendingKinds: context.pendingKinds,
    withdrawableRequestId: context.withdrawableRequestId,
    isConfirmed: row.status !== CashSourceStatus.PENDING,
    isAccountUsable: context.postableAccountIds.has(row.accountId),
    isCurrencyActive: row.currency.status === CatalogStatus.ACTIVE,
    updatedAt: row.updatedAt.toISOString(),
  };
};
