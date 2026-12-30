import { EPartnerKind, IPartnerBankAccount, IPartnerUsage } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { BANK_VIEW_SELECT } from '../banks/bank.view';
import { maskPersonNumber } from './partner.view';

/** `IPartnerBankAccount` before it is written as JSON, where the dates become strings. */
export interface IPartnerBankAccountView extends Omit<
  IPartnerBankAccount,
  'createdAt' | 'updatedAt'
> {
  createdAt: Date;
  updatedAt: Date;
}

/** `ISavedPartnerBankAccount` before it is written as JSON. */
export interface ISavedPartnerBankAccountView extends IPartnerBankAccountView, IPartnerUsage {}

/** The columns an account view is built from: never the whole row. */
export const PARTNER_BANK_ACCOUNT_VIEW_SELECT = {
  id: true,
  bank: { select: BANK_VIEW_SELECT },
  foreignBankName: true,
  foreignSwiftCode: true,
  accountNo: true,
  accountHolder: true,
  branch: true,
  isDefault: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.PartnerBankAccountSelect;

/**
 * The order the accounts were added in, which QT-07 c follows. Accounts added by one statement, as
 * a merge copies them, follow their numbers.
 */
export const PARTNER_BANK_ACCOUNT_ADDED_ORDER: Prisma.PartnerBankAccountOrderByWithRelationInput[] =
  [{ createdAt: 'asc' }, { accountNo: 'asc' }, { id: 'asc' }];

/**
 * UC 4.5 step 1: the default account first, then those in use, the ones no longer in use last, each
 * in the order they were added.
 */
export const PARTNER_BANK_ACCOUNT_ORDER: Prisma.PartnerBankAccountOrderByWithRelationInput[] = [
  { isDefault: 'desc' },
  { isActive: 'desc' },
  ...PARTNER_BANK_ACCOUNT_ADDED_ORDER,
];

type TPartnerBankAccountRow = Prisma.PartnerBankAccountGetPayload<{
  select: typeof PARTNER_BANK_ACCOUNT_VIEW_SELECT;
}>;

/** QT-32 c: an account is named by its bank and its last 4 digits, never in full. */
export const getLastDigits = (accountNo: string): string => accountNo.slice(-4);

/**
 * An account as it is shown: the bank typed in at "Ngân hàng nước ngoài" (QT-27.1 d), and the
 * number of a person's account by its last 4 characters, an organization's in full (QT-34 a, d).
 */
export const toAccountView = (
  kind: EPartnerKind,
  { foreignBankName, foreignSwiftCode, accountNo, ...account }: TPartnerBankAccountRow,
): IPartnerBankAccountView => ({
  ...account,
  foreignBank:
    foreignBankName === null || foreignSwiftCode === null
      ? null
      : { name: foreignBankName, swiftCode: foreignSwiftCode },
  accountNo: maskPersonNumber(kind, accountNo),
});
