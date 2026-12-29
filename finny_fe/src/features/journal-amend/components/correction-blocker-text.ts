import { EJournalBlockerCode } from '@finny/shared';

import { formatMonth } from '@/features/journal';
import { formatIsoAsVnDate } from '@mindra-ui';

import type { IJournalIssue, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

/** The three corrections of a posted entry, named as route 3.1 names them. */
export type TCorrection = 'amend' | 'cancel' | 'reverse';

const asText = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'string' || typeof param === 'number' ? String(param) : '';

/** `2027-01`, as route 3.1 sends a period (chốt 6a A4), the way the books write it: `01/2027`. */
const asPeriod = (period: string): string => (period ? formatMonth(`${period}-01`) : '');

/** QT-63 c: the cycle the document number was given in, `2027` or `2027-01`. */
const sayOtherCycle = (t: TFunction<'journalAmend'>, cycleKey: string): string =>
  cycleKey.includes('-')
    ? t('blocker.DOCUMENT_DATE_OTHER_MONTH', { month: asPeriod(cycleKey) })
    : t('blocker.DOCUMENT_DATE_OTHER_YEAR', { year: cycleKey });

/**
 * The sentence of one reason a correction cannot be made now (UC 4.5, 1b, 1c, 1f; the rest are
 * written in plan P6-T03 §6.2), or of a date it cannot take (1k, QT-24.1, QT-63). `null` for any
 * other code: the caller then says it as any other issue of an entry.
 */
export const formatCorrectionBlocker = (
  t: TFunction<'journalAmend'>,
  { code, params = {} }: IJournalIssue,
  { correction, entryNumber }: { correction: TCorrection; entryNumber: string },
): string | null => {
  const verb = t(`verb.${correction}`);
  switch (code) {
    case EJournalBlockerCode.PeriodLocked:
      return t('blocker.PERIOD_LOCKED', { period: asPeriod(asText(params.period)), verb });
    case EJournalBlockerCode.FinancialStatementsIssued:
      return t('blocker.FINANCIAL_STATEMENTS_ISSUED', { year: asText(params.fiscalYear) });
    case EJournalBlockerCode.PendingReversalDraft:
      return t('blocker.PENDING_REVERSAL_DRAFT', { entryNumber });
    case EJournalBlockerCode.ReversalYearHasNoOpenPeriod:
      return t('blocker.REVERSAL_YEAR_HAS_NO_OPEN_PERIOD', {
        year: asText(params.fiscalYear),
        period: asPeriod(asText(params.lastPeriod)),
      });
    case EJournalBlockerCode.ReversalDateBeforeOriginal:
      return t('blocker.REVERSAL_DATE_BEFORE_ORIGINAL', {
        date: formatIsoAsVnDate(asText(params.originalDate)),
      });
    case EJournalBlockerCode.ReversalDateOtherFiscalYear:
      return t('blocker.REVERSAL_DATE_OTHER_FISCAL_YEAR', { year: asText(params.fiscalYear) });
    case EJournalBlockerCode.StatusNotPosted:
      return t('blocker.STATUS_NOT_POSTED', { verb });
    case EJournalBlockerCode.KindNotNormal:
      return t('blocker.KIND_NOT_NORMAL', { verb });
    case EJournalBlockerCode.HasSourceDocument:
      return t('blocker.HAS_SOURCE_DOCUMENT');
    case EJournalBlockerCode.LineReferenced:
      return t('blocker.LINE_REFERENCED', { verb });
    case EJournalBlockerCode.PostingDateOtherFiscalYear:
      return t('blocker.POSTING_DATE_OTHER_FISCAL_YEAR', { year: asText(params.fiscalYear) });
    case EJournalBlockerCode.DocumentDateOtherCycle:
      return sayOtherCycle(t, asText(params.cycleKey));
    default:
      return null;
  }
};

/**
 * The amendment was refused for its dates alone (QT-63 a, c): the server names the box, and the user
 * can still correct it. Any other reason is about the entry itself.
 */
export const areFormBlockers = (blockers: IJournalIssue[]): boolean =>
  blockers.every(({ field }) => field !== undefined);

/** The draft of a reversal left from before v0.4.0 a blocker points at, for the link to it. */
export const readPendingReversalId = (blockers: IJournalIssue[]): string | null => {
  const pending = blockers.find(({ code }) => code === EJournalBlockerCode.PendingReversalDraft);
  const id = pending?.params?.reversalEntryId;
  return typeof id === 'string' && id ? id : null;
};
