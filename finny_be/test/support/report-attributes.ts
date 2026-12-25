import { PrismaClient } from '@prisma/client';
import { SEEDED_ATTRIBUTES, SEEDED_NATURES } from '../../src/testing/report-attributes.fixtures';

/**
 * Gives the seeded accounts the attributes and the balances `node dist/seed-update.js` gives them:
 * the migrations leave the chart as it was before the BA's file of 23/12/2026.
 */
export const setReportAttributes = async (prisma: PrismaClient): Promise<void> => {
  await prisma.$transaction([
    ...Object.entries(SEEDED_ATTRIBUTES).map(([code, data]) =>
      prisma.account.updateMany({ where: { code, companyId: null }, data }),
    ),
    ...Object.entries(SEEDED_NATURES).map(([code, balanceNature]) =>
      prisma.account.updateMany({ where: { code, companyId: null }, data: { balanceNature } }),
    ),
  ]);
};
