import { IPartnerBankAccount } from '@finny/shared';
import { Prisma } from '@prisma/client';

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
  bank: { select: { id: true, code: true, name: true } },
  accountNo: true,
  accountHolder: true,
  branch: true,
  isDefault: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.PartnerBankAccountSelect;

/**
 * The default account first, then the others in the order they were added. Accounts added by one
 * statement, as a merge copies them, follow their numbers.
 */
export const PARTNER_BANK_ACCOUNT_ORDER: Prisma.PartnerBankAccountOrderByWithRelationInput[] = [
  { isDefault: 'desc' },
  { createdAt: 'asc' },
  { accountNo: 'asc' },
  { id: 'asc' },
];
