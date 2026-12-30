import { EPartnerSource } from '@finny/shared';
import { Prisma } from '@prisma/client';

/**
 * The partners anyone sees. A deleted partner keeps its row only to hold its code and its old
 * codes, which are never given again (UC 4.8, QT-12 d): every read of partners goes through this,
 * but the checks of a code taken and the next code given (`partner-codes.ts`), and whether the number
 * a row of an import matched was a person's (`partner-import.view.ts`).
 */
export const LIVE_PARTNER = { deletedAt: null } as const satisfies Prisma.PartnerWhereInput;

/**
 * The partners another one may be a duplicate of, whoever looks: the dialog of a new partner, an
 * import, the scans. "Khách lẻ" is a duplicate of nobody (QT-37 e; `isWalkInPartner`).
 */
export const MATCHED_PARTNER = {
  ...LIVE_PARTNER,
  source: { not: EPartnerSource.Seeded },
} as const satisfies Prisma.PartnerWhereInput;
