import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IMisaMappingRule } from './misa-mapping.rules';

type TTx = Prisma.TransactionClient;

const RULE_SELECT = {
  id: true,
  companyId: true,
  accountId: true,
  transferMode: true,
  misaAccount: { select: { code: true } },
  choiceStatus: true,
  effectiveFrom: true,
  effectiveTo: true,
  isDefault: true,
  priority: true,
  expenseItemId: true,
  departmentId: true,
  partnerId: true,
  currencyCode: true,
  createdAt: true,
} satisfies Prisma.MisaMappingRuleSelect;

type TRuleRow = Prisma.MisaMappingRuleGetPayload<{ select: typeof RULE_SELECT }>;

const toRule = ({ companyId, misaAccount, ...row }: TRuleRow): IMisaMappingRule => ({
  ...row,
  isOwn: companyId !== null,
  misaAccountCode: misaAccount?.code ?? null,
  effectiveFrom: fromDateColumn(row.effectiveFrom),
  effectiveTo: row.effectiveTo === null ? null : fromDateColumn(row.effectiveTo),
  createdAt: row.createdAt.toISOString(),
});

/**
 * What FIN-13 reads of the mapping to MISA, which FIN-02 owns, and the one mark it leaves there:
 * `firstUsedAt` (D-20). FIN-13 touches `misa_mapping_rules` here and nowhere else.
 */
@Injectable()
export class MisaRuleCatalogService {
  /** The rules a company sees: the shared ones and its own, whatever their dates. */
  async readRules(tx: TTx, companyId: string): Promise<IMisaMappingRule[]> {
    const rows = await tx.misaMappingRule.findMany({
      where: { OR: [{ companyId: null }, { companyId }] },
      orderBy: { id: 'asc' },
      select: RULE_SELECT,
    });
    return rows.map(toRule);
  }

  /**
   * Marks the rules an export used, those used for the first time (QT-32 c): from then on FIN-02
   * asks before one is edited. The rows marked stay held until the transaction ends, so whoever
   * read them before reads them again after this.
   */
  async markUsed(tx: TTx, ruleIds: readonly string[], at: Date): Promise<void> {
    await tx.misaMappingRule.updateMany({
      where: { id: { in: [...ruleIds] }, firstUsedAt: null },
      data: { firstUsedAt: at },
    });
  }
}
