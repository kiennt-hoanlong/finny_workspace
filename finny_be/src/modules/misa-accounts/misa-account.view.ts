import { IMisaAccount } from '@finny/shared';
import { Prisma } from '@prisma/client';

export const MISA_ACCOUNT_SELECT = {
  id: true,
  code: true,
  name: true,
  finnyAccount: { select: { id: true, code: true, name: true } },
  editedBy: { select: { id: true, name: true } },
  editedAt: true,
  updatedAt: true,
} as const satisfies Prisma.MisaAccountSelect;

export type TMisaAccountRow = Prisma.MisaAccountGetPayload<{ select: typeof MISA_ACCOUNT_SELECT }>;

export const toMisaAccountView = (row: TMisaAccountRow): IMisaAccount => ({
  ...row,
  editedAt: row.editedAt?.toISOString() ?? null,
  updatedAt: row.updatedAt.toISOString(),
});
