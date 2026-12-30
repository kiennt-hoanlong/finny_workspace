import { randomUUID } from 'node:crypto';
import { IJournalEntry } from '@finny/shared';
import { Partner } from '@prisma/client';
import { readCashFlowSources } from '../../src/modules/journal/cash-flow-line.rules';
import { createCompany } from './actors';
import { ITestApp } from './app';

/**
 * Cuts the one cash line of an entry by its contra lines, one for each partner: what the books have
 * from before QT-78 b put the payments of one indicator together.
 */
export const cutByPartner = async (
  { prisma }: ITestApp,
  { id: journalEntryId, lines }: IJournalEntry,
): Promise<void> => {
  const whole = await prisma.cashFlowLine.findFirstOrThrow({ where: { journalEntryId } });
  const partnerByLineNo = new Map(lines.map(({ lineNo, partner }) => [lineNo, partner?.id]));
  await prisma.$transaction([
    prisma.cashFlowLine.delete({ where: { id: whole.id } }),
    prisma.cashFlowLine.createMany({
      data: readCashFlowSources(whole.sources).map((source, index) => ({
        ...whole,
        id: randomUUID(),
        groupNo: index + 1,
        amount: source.amount,
        contraPartnerId: partnerByLineNo.get(source.contraLineNo),
        sources: [source],
      })),
    }),
  ]);
};

/** The partner is a company of the group from now on (FIN-03). */
export const tieToCompany = async (app: ITestApp, { id }: Pick<Partner, 'id'>): Promise<void> => {
  const { id: internalCompanyId } = await createCompany(app);
  await app.prisma.partner.update({ where: { id }, data: { internalCompanyId } });
};
