import { Prisma } from '@prisma/client';

const PERCENT = 100;

/**
 * FIN-01 QT-15 e: the API carries a percentage (`92.5`), the database a fraction of 1 (`0.925`).
 * The value has been checked with `isValidOwnershipRatio` before.
 */
export const toStoredOwnershipRatio = (percent: string): Prisma.Decimal =>
  new Prisma.Decimal(percent).div(PERCENT);

/** A stored ratio as answers show it: a percentage with two decimals and a dot (`92.00`). */
export const formatOwnershipRatio = (
  stored: Prisma.Decimal | string | number | null | undefined,
): string | null =>
  stored === null || stored === undefined
    ? null
    : new Prisma.Decimal(stored).mul(PERCENT).toFixed(2);
