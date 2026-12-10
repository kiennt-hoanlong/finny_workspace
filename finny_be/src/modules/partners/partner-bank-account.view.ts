import { EPartnerKind, IPartnerBankAccount } from '@finny/shared';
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

/** The columns an account view is built from: never the whole row. */
export const PARTNER_BANK_ACCOUNT_VIEW_SELECT = {
  id: true,
  bank: { select: BANK_VIEW_SELECT },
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

/** The default account first, then the others in the order they were added. */
export const PARTNER_BANK_ACCOUNT_ORDER: Prisma.PartnerBankAccountOrderByWithRelationInput[] = [
  { isDefault: 'desc' },
  ...PARTNER_BANK_ACCOUNT_ADDED_ORDER,
];

/** QT-34 a, d: a person's account number shows its last 4 digits; an organization's, in full. */
export const maskAccountOf = <T extends { accountNo: string }>(
  kind: EPartnerKind,
  account: T,
): T => ({
  ...account,
  accountNo: maskPersonNumber(kind, account.accountNo),
});
