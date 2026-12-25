import { IAccountView } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IAccountView` before it is written as JSON, where the date becomes a string. */
export interface IAccountViewRow extends Omit<IAccountView, 'updatedAt'> {
  updatedAt: Date;
}

/** The columns an account view is built from; `companyId` gives "Riêng" and the scope checks. */
export const ACCOUNT_SELECT = {
  id: true,
  companyId: true,
  code: true,
  name: true,
  nameEn: true,
  parentId: true,
  level: true,
  type: true,
  balanceNature: true,
  tracksPartner: true,
  tracksForeignCurrency: true,
  requiresEmployee: true,
  requiresDepartment: true,
  requiresProject: true,
  requiresExpenseItem: true,
  requiresCashSource: true,
  isForeignMonetaryItem: true,
  postingLocked: true,
  manualControlLevel: true,
  status: true,
  termSplit: true,
  balanceBySubAccount: true,
  dueDateSource: true,
  updatedAt: true,
} as const satisfies Prisma.AccountSelect;

export type TAccountRow = Prisma.AccountGetPayload<{ select: typeof ACCOUNT_SELECT }>;

export const toAccountView = (
  { companyId, ...account }: TAccountRow,
  postableIds: ReadonlySet<string>,
): IAccountViewRow => ({
  ...account,
  isOwn: companyId !== null,
  isPostable: postableIds.has(account.id),
});

/** The accounts a company sees: those shared by the group and its own (QT-01). */
export const visibleAt = (companyId: string): Prisma.AccountWhereInput => ({
  OR: [{ companyId: null }, { companyId }],
});
