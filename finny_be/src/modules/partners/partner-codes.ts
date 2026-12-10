import { EPartnerCodeChangeStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';

/**
 * QT-01: a code is taken when another partner carries it, a merged one included, or carried it
 * before a code change. The partner's own old codes stay its own (UC 4.10 3a).
 *
 * Read in the transaction that writes the code. Approving a code change moves a code from carried
 * to carried before in one transaction, so a read in between finds it in one place or the other.
 * Two partners taking one new code at once are settled by the unique index on `partners.code`.
 */
export const isPartnerCodeTaken = async (
  tx: Prisma.TransactionClient,
  code: string,
  partnerId: string | null = null,
): Promise<boolean> => {
  // Prisma leaves out a condition whose value is `undefined`.
  const anotherPartner = partnerId === null ? undefined : { not: partnerId };
  const carried = await tx.partner.count({ where: { code, id: anotherPartner } });
  if (carried > 0) {
    return true;
  }
  const carriedBefore = await tx.partnerCodeChange.count({
    where: { oldCode: code, status: EPartnerCodeChangeStatus.Approved, partnerId: anotherPartner },
  });
  return carriedBefore > 0;
};
