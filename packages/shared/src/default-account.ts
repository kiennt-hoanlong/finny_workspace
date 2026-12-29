import { ECatalogStatus } from './account';
import { EEntrySide } from './journal-entry';
import { ECatalogStatusFilter } from './sample-entry';

/**
 * FIN-02 default accounts (UC 4.12): the account Finny fills in on a voucher line, shared by the
 * group or a company's own (QT-50). Values match the Prisma enums `TransactionKind`,
 * `EntryLineRole` and `EntrySide`.
 */

/** Bảng 4.12 dòng 3. Empty: any kind. */
export const ETransactionKind = {
  CustomerReceipt: 'CUSTOMER_RECEIPT',
  SupplierPayment: 'SUPPLIER_PAYMENT',
  Advance: 'ADVANCE',
  AdvanceSettlement: 'ADVANCE_SETTLEMENT',
  TaxPayment: 'TAX_PAYMENT',
  InternalTransfer: 'INTERNAL_TRANSFER',
  OtherReceipt: 'OTHER_RECEIPT',
  OtherPayment: 'OTHER_PAYMENT',
} as const;

export type ETransactionKind = (typeof ETransactionKind)[keyof typeof ETransactionKind];

/** Bảng 4.12 dòng 4, in the order of the table: also the order of the list (4.12 bước 1). */
export const EEntryLineRole = {
  Cash: 'CASH',
  Payable: 'PAYABLE',
  Receivable: 'RECEIVABLE',
  Advance: 'ADVANCE',
  InputVat: 'INPUT_VAT',
  OutputVat: 'OUTPUT_VAT',
  Revenue: 'REVENUE',
  RevenueDeduction: 'REVENUE_DEDUCTION',
  Expense: 'EXPENSE',
  FxGain: 'FX_GAIN',
  FxLoss: 'FX_LOSS',
} as const;

export type EEntryLineRole = (typeof EEntryLineRole)[keyof typeof EEntryLineRole];

export const ENTRY_LINE_ROLES: readonly EEntryLineRole[] = Object.values(EEntryLineRole);

/** Bảng 4.12 dòng 1: shared by the group, or the working company's own. */
export const EDefaultAccountScope = {
  Shared: 'SHARED',
  Company: 'COMPANY',
} as const;

export type EDefaultAccountScope = (typeof EDefaultAccountScope)[keyof typeof EDefaultAccountScope];

export interface IDefaultAccountListQuery {
  scope?: EDefaultAccountScope;
  voucherTypeId?: string;
  lineRole?: EEntryLineRole;
  status?: ECatalogStatusFilter;
}

/** A row of the list (4.12 bước 1). */
export interface IDefaultAccount {
  id: string;
  /** `null`: shared by the group. */
  company: { id: string; name: string } | null;
  voucherType: { id: string; code: string; name: string } | null;
  transactionKind: ETransactionKind | null;
  lineRole: EEntryLineRole;
  side: EEntrySide;
  account: { id: string; code: string; name: string };
  status: ECatalogStatus;
  /** The version an edit or an action on it is made on (`expectedUpdatedAt`). */
  updatedAt: string;
}

/**
 * Bảng 4.12. The company of a company's own row is always the working one (QT-01), never sent.
 * `null` in a required field is refused with 3b.
 */
export interface IDefaultAccountInput {
  scope: EDefaultAccountScope;
  voucherTypeId: string | null;
  transactionKind: ETransactionKind | null;
  lineRole: EEntryLineRole | null;
  side: EEntrySide | null;
  accountId: string | null;
}

export interface IUpdateDefaultAccountInput extends IDefaultAccountInput {
  /** `updatedAt` as the form read it: a newer one is refused (FIN-01 mục 6 dòng 7). */
  expectedUpdatedAt: string;
}
