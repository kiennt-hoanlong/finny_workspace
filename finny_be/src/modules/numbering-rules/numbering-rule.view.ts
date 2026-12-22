import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IStoredNumberingRule } from './numbering-rule.rules';

export const NUMBERING_RULE_SELECT = {
  id: true,
  voucherTypeId: true,
  prefix: true,
  pattern: true,
  seqLength: true,
  resetCycle: true,
  startNumber: true,
  effectiveFrom: true,
  effectiveTo: true,
  choiceStatus: true,
  lockedAt: true,
} satisfies Prisma.NumberingRuleSelect;

export type TNumberingRuleRow = Prisma.NumberingRuleGetPayload<{
  select: typeof NUMBERING_RULE_SELECT;
}>;

export const VOUCHER_TYPE_NUMBERING_SELECT = {
  id: true,
  code: true,
  name: true,
  defaultPrefix: true,
  defaultResetCycle: true,
  suggestedPattern: true,
  suggestedSeqLength: true,
} satisfies Prisma.VoucherTypeSelect;

export type TVoucherTypeNumberingRow = Prisma.VoucherTypeGetPayload<{
  select: typeof VOUCHER_TYPE_NUMBERING_SELECT;
}>;

export const toStoredRule = (row: TNumberingRuleRow): IStoredNumberingRule => ({
  id: row.id,
  prefix: row.prefix,
  pattern: row.pattern,
  seqLength: row.seqLength,
  resetCycle: row.resetCycle,
  startNumber: row.startNumber,
  effectiveFrom: fromDateColumn(row.effectiveFrom),
  effectiveTo: row.effectiveTo === null ? null : fromDateColumn(row.effectiveTo),
  choiceStatus: row.choiceStatus,
  lockedAt: row.lockedAt,
});

export type TLoggedRule = IStoredNumberingRule & { voucherTypeId: string | null };

/** What the log keeps of a rule: its values as the user sees them. */
const loggedValues = (rule: TLoggedRule) => ({
  voucherTypeId: rule.voucherTypeId,
  prefix: rule.prefix,
  pattern: rule.pattern,
  seqLength: rule.seqLength,
  resetCycle: rule.resetCycle,
  startNumber: rule.startNumber,
  effectiveFrom: rule.effectiveFrom,
  effectiveTo: rule.effectiveTo,
  choiceStatus: rule.choiceStatus,
});

/** A line of the audit log about one numbering rule of a company (QT-85 reads them). */
export const composeNumberingRuleEntry = (
  action: EAuditAction,
  companyId: string,
  before: TLoggedRule | null,
  after: TLoggedRule | null,
): IAuditEntry => {
  const rule = after ?? before;
  if (rule === null) {
    throw new Error('A numbering rule entry needs the rule before or after');
  }
  return {
    action,
    module: EAuditModule.Fin02,
    objectType: EAuditObjectType.NumberingRule,
    objectId: rule.id,
    companyId,
    before: before && loggedValues(before),
    after: after && loggedValues(after),
  };
};
