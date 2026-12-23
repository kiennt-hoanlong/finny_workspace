import { EAccountPostingBlock, EJournalIssueCode } from '@finny/shared';
import { CatalogStatus } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';

/**
 * The two expense items FIN-02 loads itself and never lets anyone rename (FIN-02 database,
 * `expense_items.isSystem`). FIN-13 knows them by code: a line of the first may name a project,
 * a line of the second is about pay.
 */
export const PROJECT_COST_EXPENSE_ITEM_CODE = 'CP-DUAN';
export const PAYROLL_EXPENSE_ITEM_CODE = 'LUONG';

export interface IPostingBlockCheck {
  /** "Được hạch toán" at the company: no child seen there, or 4111. */
  isPostable: boolean;
  status: CatalogStatus;
  postingLocked: boolean;
}

/** Why no line may be written to an account (UC 4.2, exception 4a): the first reason that holds. */
export const findAccountPostingBlock = ({
  isPostable,
  status,
  postingLocked,
}: IPostingBlockCheck): EAccountPostingBlock | null => {
  if (!isPostable) {
    return EAccountPostingBlock.NotLeaf;
  }
  if (status !== CatalogStatus.ACTIVE) {
    return EAccountPostingBlock.Inactive;
  }
  return postingLocked ? EAccountPostingBlock.PostingLocked : null;
};

export type TPeriodIssue =
  typeof EJournalIssueCode.PeriodNotFound | typeof EJournalIssueCode.PeriodBeforeFirst;

export interface IPeriodCheck<TPeriod> {
  /** The period whose days hold the date, when the company has one. */
  period: TPeriod | null;
  date: string;
  /** `companies.firstPeriodStart`: null until the company opens its first fiscal year. */
  firstPeriodStart: string | null;
}

export type TPeriodChoice<TPeriod> =
  { period: TPeriod; issue: null } | { period: null; issue: TPeriodIssue };

/**
 * The period a posting date goes to, or why it has none. A period before the first one of the
 * company exists only to fill its first year, locked from the start (`isPreLocked`): nothing is
 * ever posted there, so it counts as no period.
 */
export const pickPostingPeriod = <TPeriod extends { isPreLocked: boolean }>({
  period,
  date,
  firstPeriodStart,
}: IPeriodCheck<TPeriod>): TPeriodChoice<TPeriod> => {
  if (period !== null && !period.isPreLocked) {
    return { period, issue: null };
  }
  const isBeforeFirst = period !== null || (firstPeriodStart !== null && date < firstPeriodStart);
  return {
    period: null,
    issue: isBeforeFirst ? EJournalIssueCode.PeriodBeforeFirst : EJournalIssueCode.PeriodNotFound,
  };
};

export interface IAttachmentRule {
  /** Null for the rule every company shares. */
  companyId: string | null;
  attachmentRequired: boolean;
  /** `YYYY-MM-DD`: the day it was last turned on (FIN-02 QT-46 e). */
  requiredSince: string | null;
}

/** A row of `voucher_attachment_rules` as the rules read it. */
export const toAttachmentRule = (row: {
  companyId: string | null;
  attachmentRequired: boolean;
  requiredSince: Date | null;
}): IAttachmentRule => ({
  companyId: row.companyId,
  attachmentRequired: row.attachmentRequired,
  requiredSince: row.requiredSince === null ? null : fromDateColumn(row.requiredSince),
});

/** The rule of the company wins over the shared one (FIN-02 QT-46 b). */
export const pickAttachmentRule = (rules: readonly IAttachmentRule[]): IAttachmentRule | null =>
  rules.find((rule) => rule.companyId !== null) ??
  rules.find((rule) => rule.companyId === null) ??
  null;

/**
 * Whether an entry of a voucher type needs a file (QT-11 e). A type with no rule asks for none. A
 * rule turned on asks only from the day it was turned on (FIN-02 QT-46 e); turned off, it asks for
 * none at once. An entry with no document date yet is asked.
 */
export const isAttachmentRequired = (
  rules: readonly IAttachmentRule[],
  documentDate: string | null,
): boolean => {
  const rule = pickAttachmentRule(rules);
  return (
    rule !== null &&
    rule.attachmentRequired &&
    (rule.requiredSince === null || documentDate === null || documentDate >= rule.requiredSince)
  );
};
