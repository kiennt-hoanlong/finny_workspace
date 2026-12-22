import { EAccountPostingBlock, EJournalIssueCode } from '@finny/shared';
import { CatalogStatus } from '@prisma/client';
import {
  findAccountPostingBlock,
  IAttachmentRule,
  isAttachmentRequired,
  pickPostingPeriod,
} from './ledger-catalog.rules';

describe('findAccountPostingBlock', () => {
  const OPEN = { isPostable: true, status: CatalogStatus.ACTIVE, postingLocked: false };

  it('lets a line go to an active leaf account that is not locked', () => {
    expect(findAccountPostingBlock(OPEN)).toBeNull();
  });

  it.each([
    [{ ...OPEN, isPostable: false }, EAccountPostingBlock.NotLeaf],
    [{ ...OPEN, status: CatalogStatus.INACTIVE }, EAccountPostingBlock.Inactive],
    [{ ...OPEN, postingLocked: true }, EAccountPostingBlock.PostingLocked],
  ])('refuses %j as %s', (account, block) => {
    expect(findAccountPostingBlock(account)).toBe(block);
  });

  it('names the parent first when the account is also out of use and locked', () => {
    const account = { isPostable: false, status: CatalogStatus.INACTIVE, postingLocked: true };

    expect(findAccountPostingBlock(account)).toBe(EAccountPostingBlock.NotLeaf);
  });
});

describe('pickPostingPeriod', () => {
  const FIRST = '2026-07-01';

  it('gives back a period of the books', () => {
    const period = { id: 'period-7', isPreLocked: false };

    expect(pickPostingPeriod({ period, date: '2026-07-15', firstPeriodStart: FIRST })).toEqual({
      period,
      issue: null,
    });
  });

  it('counts a period that only fills the first year as before the first one', () => {
    const period = { id: 'period-3', isPreLocked: true };

    expect(pickPostingPeriod({ period, date: '2026-03-15', firstPeriodStart: FIRST })).toEqual({
      period: null,
      issue: EJournalIssueCode.PeriodBeforeFirst,
    });
  });

  it('tells a day before the first period from a year not opened yet', () => {
    const before = pickPostingPeriod({ period: null, date: '2025-12-31', firstPeriodStart: FIRST });
    const after = pickPostingPeriod({ period: null, date: '2028-01-01', firstPeriodStart: FIRST });

    expect(before.issue).toBe(EJournalIssueCode.PeriodBeforeFirst);
    expect(after.issue).toBe(EJournalIssueCode.PeriodNotFound);
  });

  it('finds no period at a company that has opened no fiscal year', () => {
    const choice = pickPostingPeriod({ period: null, date: '2027-01-01', firstPeriodStart: null });

    expect(choice).toEqual({ period: null, issue: EJournalIssueCode.PeriodNotFound });
  });
});

describe('isAttachmentRequired', () => {
  const rule = (over: Partial<IAttachmentRule>): IAttachmentRule => ({
    companyId: null,
    attachmentRequired: true,
    requiredSince: null,
    ...over,
  });

  it('asks for no file when the voucher type has no rule', () => {
    expect(isAttachmentRequired([], '2027-01-05')).toBe(false);
  });

  it('follows the shared rule when the company has none of its own', () => {
    expect(isAttachmentRequired([rule({})], '2027-01-05')).toBe(true);
  });

  it('lets the rule of the company win over the shared one', () => {
    const rules = [rule({}), rule({ companyId: 'company-1', attachmentRequired: false })];

    expect(isAttachmentRequired(rules, '2027-01-05')).toBe(false);
  });

  it('asks for no file for a document dated before the rule was turned on (QT-46 e)', () => {
    const rules = [rule({ requiredSince: '2026-12-21' })];

    expect(isAttachmentRequired(rules, '2026-12-20')).toBe(false);
    expect(isAttachmentRequired(rules, '2026-12-21')).toBe(true);
  });

  it('asks for the file of an entry with no document date yet', () => {
    expect(isAttachmentRequired([rule({ requiredSince: '2026-12-21' })], null)).toBe(true);
  });
});
