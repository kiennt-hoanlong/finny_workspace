import { Prisma } from '@prisma/client';

/** The columns a bank is shown with, wherever it is: never the whole row. */
export const BANK_VIEW_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  swiftCode: true,
} as const satisfies Prisma.BankSelect;
