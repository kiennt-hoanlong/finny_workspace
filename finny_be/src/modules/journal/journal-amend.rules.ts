import {
  EJournalBlockerCode,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalAmendCheck,
  IJournalIssue,
  ILedgerDayRange,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
} from '@finny/shared';
import { sortJournalIssues } from './journal-issue.rules';
import { isCatchUpYear } from './ledger-catalog.rules';
import type { IPostingPeriod, TPeriodLookup } from './ledger-catalog.service';
import type { IPayHolder } from './payroll-import-paid.rules';

/**
 * Where a reversal may be dated (QT-24.1): in the fiscal year of its original, or in any period of
 * the company once the financial statements of that year are issued.
 */
export interface IReversalPeriods {
  /** The year it stays in; `null` when it may go to any. */
  fiscalYear: Pick<IPostingPeriod['fiscalYear'], 'id' | 'year'> | null;
  /** Oldest first, open or not. */
  periods: readonly IPostingPeriod[];
}

/** The number typed on the original of a reversal, taken by another entry since. */
export interface ITakenNumber {
  documentNumber: string;
  /** The original. */
  entryNumber: string | null;
  /** The entry that has the number now. */
  holderNumber: string | null;
}

/** The original of a reversal, as somebody's pay. */
export interface IOriginalPay {
  /** The original. */
  entryNumber: string | null;
  /** `YYYY-MM`. */
  salaryMonth: string;
}

/**
 * The import the original of a reversal is of, cancelled while it was reversed: of payroll, by its
 * month, or of catch-up entries, by its file.
 */
export type TCancelledImport = IOriginalPay | { entryNumber: string | null; fileName: string };

/** What decides whether a posted entry may be amended, cancelled or reversed now (route 3.1). */
export interface IAmendFacts {
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  /** Corrected on its voucher from Release 1 (QT-21 i, QT-26 c); none in Release 0. */
  hasSourceDocument: boolean;
  /** The period of its posting date, read under its lock when a write asks. */
  period: IPostingPeriod;
  /** `YYYY-MM-DD`: a reversal of it is dated no earlier (UC 4.5 1k). */
  postingDate: string;
  /** The posting date of the entry it turns around; `null` for one that is no reversal. */
  originalDate: string | null;
  /** The entry it turns around cannot come back with its number; `null` when it can. */
  takenNumber: ITakenNumber | null;
  /** The entry it turns around has no import to come back to; `null` when it has, or never had. */
  cancelledImport: TCancelledImport | null;
  /** The entry it turns around would pay somebody twice; `null` when it would not, or is no pay. */
  paidAgain: (IOriginalPay & IPayHolder) | null;
  /** A reversal of it left as a draft before v0.4.0. */
  pendingReversalId: string | null;
  /** The periods of its fiscal year, oldest first: where an amendment may move it (QT-63 a). */
  yearPeriods: readonly IPostingPeriod[];
  reversalPeriods: IReversalPeriods;
}

/** What an amendment or a cancellation asks: it stays in the entry's own year. */
export type TAmendBlockerFacts = Pick<IAmendFacts, 'status' | 'hasSourceDocument' | 'period'>;

type TCancelBlockerFacts = TAmendBlockerFacts &
  Pick<IAmendFacts, 'takenNumber' | 'cancelledImport' | 'paidAgain'>;

type TReversalDateFacts = Pick<IAmendFacts, 'postingDate' | 'reversalPeriods'>;

const blocker = (code: EJournalBlockerCode, params?: IJournalIssue['params']): IJournalIssue => ({
  code,
  severity: EJournalIssueSeverity.Error,
  ...(params === undefined ? {} : { params }),
});

/** Every `params.period` is `YYYY-MM` (chốt 6a A4): FIN-02 makes one period a month. */
const monthOf = (period: Pick<IPostingPeriod, 'startDate'>): string => period.startDate.slice(0, 7);

/** Several reasons at once: the page says one, the first in the order of UC 4.5 (1b, then 1c). */
const takeFirst = (blockers: readonly IJournalIssue[]): IJournalIssue[] => blockers.slice(0, 1);

/** Only a posted entry is corrected at all, whatever else is wrong. */
const findStatusBlockers = ({ status }: Pick<IAmendFacts, 'status'>): IJournalIssue[] =>
  status === EJournalEntryStatus.Posted ? [] : [blocker(EJournalBlockerCode.StatusNotPosted)];

const findKindBlockers = ({ kind }: Pick<IAmendFacts, 'kind'>): IJournalIssue[] =>
  kind === EJournalEntryKind.Normal ? [] : [blocker(EJournalBlockerCode.KindNotNormal)];

const findSourceDocument = ({ hasSourceDocument }: TAmendBlockerFacts): IJournalIssue[] =>
  hasSourceDocument ? [blocker(EJournalBlockerCode.HasSourceDocument)] : [];

/**
 * Amend and cancel (QT-25 c, d, h; UC 4.5 1b, 1c): why not, or nothing. The kind of the entry does
 * not count: a reversal is corrected as any other entry. Nor do the financial statements of a year
 * entered after the fact (UC 4.16): only its locked periods keep their entries. `LINE_REFERENCED`
 * waits for the modules that point at lines (Release 1).
 */
export const findAmendBlockers = (facts: TAmendBlockerFacts): IJournalIssue[] => {
  const { period } = facts;
  const { statementsIssuedOn, year } = period.fiscalYear;
  return takeFirst([
    ...findStatusBlockers(facts),
    ...(period.isOpen
      ? []
      : [blocker(EJournalBlockerCode.PeriodLocked, { period: monthOf(period) })]),
    ...(statementsIssuedOn === null || isCatchUpYear(period.fiscalYear)
      ? []
      : [blocker(EJournalBlockerCode.FinancialStatementsIssued, { fiscalYear: year })]),
    ...findSourceDocument(facts),
  ]);
};

const findCancelledImport = ({
  cancelledImport,
}: Pick<IAmendFacts, 'cancelledImport'>): IJournalIssue[] => {
  if (cancelledImport === null) {
    return [];
  }
  const code =
    'fileName' in cancelledImport
      ? EJournalBlockerCode.OriginalEntryImportCancelled
      : EJournalBlockerCode.OriginalImportCancelled;
  return [blocker(code, { ...cancelledImport })];
};

/**
 * Cancel: as an amendment. A cancelled reversal gives its original back, which the specification
 * does not say cannot be. It cannot when that would undo the cancellation of an import: the import
 * does not come back (UC 4.16 and UC 4.17, 7a), its file is imported again, and what it says would be
 * twice in the books. Nor with a number another entry was posted under since (QT-09 c), nor while the
 * person has another pay of the month, by "Lập lại" or another file (UC 4.16, 2i): the reversal stays
 * until that entry is gone.
 */
export const findCancelBlockers = (facts: TCancelBlockerFacts): IJournalIssue[] =>
  takeFirst([
    ...findAmendBlockers(facts),
    ...findCancelledImport(facts),
    ...(facts.takenNumber === null
      ? []
      : [blocker(EJournalBlockerCode.OriginalNumberTaken, { ...facts.takenNumber })]),
    ...(facts.paidAgain === null
      ? []
      : [blocker(EJournalBlockerCode.OriginalPaidAgain, { ...facts.paidAgain })]),
  ]);

/**
 * The days of the open periods, from the first to the last. FIN-02 locks the periods of a year in
 * order, so the open ones follow each other; a date in one locked in between is still refused by
 * the write that takes it.
 */
export const composeOpenRange = (periods: readonly IPostingPeriod[]): ILedgerDayRange | null => {
  const open = periods.filter(({ isOpen }) => isOpen);
  const first = open[0];
  const last = open.at(-1);
  return first === undefined || last === undefined
    ? null
    : { from: first.startDate, to: last.endDate };
};

/** The open days a reversal may take: from the date of its original on (UC 4.5 1k). */
const composeRangeFrom = (
  periods: readonly IPostingPeriod[],
  originalDate: string,
): ILedgerDayRange | null => {
  const open = composeOpenRange(periods.filter(({ endDate }) => endDate >= originalDate));
  return open !== null && open.from < originalDate ? { ...open, from: originalDate } : open;
};

/** Where an amendment may move the entry: in its year, and a reversal not before its original. */
const composeAmendRange = ({
  yearPeriods,
  originalDate,
}: Pick<IAmendFacts, 'yearPeriods' | 'originalDate'>): ILedgerDayRange | null =>
  originalDate === null
    ? composeOpenRange(yearPeriods)
    : composeRangeFrom(yearPeriods, originalDate);

/** The days a reversal of the entry may take; `null` when no period is left to post it in. */
const composeReversalRange = ({
  postingDate,
  reversalPeriods,
}: TReversalDateFacts): ILedgerDayRange | null =>
  composeRangeFrom(reversalPeriods.periods, postingDate);

/**
 * Reverse (QT-21 f, g, i; QT-24 b, QT-24.1; UC 4.5 1f). The period of the original does not count:
 * a reversal goes to an open period QT-24.1 leaves it, whatever became of the original's. A
 * reversal is not turned around in its turn: cancelling it gives the original back.
 */
export const findReverseBlockers = (facts: IAmendFacts): IJournalIssue[] => {
  const { pendingReversalId, period, reversalPeriods } = facts;
  const last = reversalPeriods.periods.at(-1) ?? period;
  return takeFirst([
    ...findStatusBlockers(facts),
    ...findKindBlockers(facts),
    ...(pendingReversalId === null
      ? []
      : [
          blocker(EJournalBlockerCode.PendingReversalDraft, { reversalEntryId: pendingReversalId }),
        ]),
    ...findSourceDocument(facts),
    ...(composeReversalRange(facts) === null
      ? [
          blocker(EJournalBlockerCode.ReversalYearHasNoOpenPeriod, {
            fiscalYear: last.fiscalYear.year,
            lastPeriod: monthOf(last),
          }),
        ]
      : []),
  ]);
};

/** QT-21 h: "Đảo BT-2027-00010: …", the end of the description of the original cut to make it fit. */
export const composeReversalDescription = (
  entryNumber: string | null,
  description: string,
): string =>
  [...`Đảo ${entryNumber ?? ''}: ${description}`].slice(0, JOURNAL_DESCRIPTION_MAX_LENGTH).join('');

/** Route 3.1 (chốt 6a A3): the three corrections, and the dates each may take. */
export const composeAmendCheck = (facts: IAmendFacts): IJournalAmendCheck => {
  const amendBlockers = findAmendBlockers(facts);
  const cancelBlockers = findCancelBlockers(facts);
  const reverseBlockers = findReverseBlockers(facts);
  const isAmendable = amendBlockers.length === 0;
  const isReversible = reverseBlockers.length === 0;
  return {
    amend: { allowed: isAmendable, blockers: amendBlockers },
    cancel: { allowed: cancelBlockers.length === 0, blockers: cancelBlockers },
    reverse: { allowed: isReversible, blockers: reverseBlockers },
    amendPostingDateRange: isAmendable ? composeAmendRange(facts) : null,
    reversalPostingDateRange: isReversible ? composeReversalRange(facts) : null,
    reversalDescription: '',
  };
};

/** The dates an amendment asks for, and what holds them (QT-63 a, c; UC 4.5, 4c to 4e). */
export interface IAmendLimitCheck {
  /** `YYYY-MM-DD`. */
  postingDate: string;
  /** The period of `postingDate`; `null` when it has none (refused as an issue). */
  newPeriod: IPostingPeriod | null;
  /** The fiscal year of the entry. */
  fiscalYear: { id: string; year: number };
  /** The posting date of the entry it turns around; `null` for one that is no reversal. */
  originalDate: string | null;
  /** `YYYY-MM-DD`. */
  documentDate: string | null;
  /** The number the entry keeps, and the cycle it was given in. */
  documentNumber: string | null;
  documentCycleKey: string | null;
  /** The cycle of `documentDate` under the same rule; `null` without a date. */
  newCycleKey: string | null;
}

const placeAt = (field: string, issue: IJournalIssue): IJournalIssue => ({ ...issue, field });

/** One sentence for the date: before the original (4e) says more than another year (4c). */
const findPostingDateLimit = (check: IAmendLimitCheck): IJournalIssue[] => {
  const { postingDate, newPeriod, fiscalYear, originalDate } = check;
  if (originalDate !== null && postingDate < originalDate) {
    return [
      placeAt(
        'postingDate',
        blocker(EJournalBlockerCode.ReversalDateBeforeOriginal, { originalDate }),
      ),
    ];
  }
  return newPeriod === null || newPeriod.fiscalYear.id === fiscalYear.id
    ? []
    : [
        placeAt(
          'postingDate',
          blocker(EJournalBlockerCode.PostingDateOtherFiscalYear, {
            fiscalYear: fiscalYear.year,
            date: postingDate,
          }),
        ),
      ];
};

const findDocumentDateLimit = (check: IAmendLimitCheck): IJournalIssue[] => {
  const { documentDate, documentNumber, documentCycleKey, newCycleKey } = check;
  return documentCycleKey === null || newCycleKey === null || newCycleKey === documentCycleKey
    ? []
    : [
        placeAt(
          'documentDate',
          blocker(EJournalBlockerCode.DocumentDateOtherCycle, {
            cycleKey: documentCycleKey,
            date: documentDate,
            documentNumber,
          }),
        ),
      ];
};

/**
 * Refused with what else is wrong in the entry, each at its field (UC 4.5 step 4). A reversal is
 * documented on its posting date, the only one the form lets change: one sentence, at that field.
 */
export const findAmendLimits = (check: IAmendLimitCheck): IJournalIssue[] => {
  const ofPosting = findPostingDateLimit(check);
  const ofDocument = findDocumentDateLimit(check);
  if (check.originalDate === null) {
    return [...ofPosting, ...ofDocument];
  }
  return ofPosting.length > 0
    ? ofPosting
    : ofDocument.map((issue) => placeAt('postingDate', issue));
};

/**
 * Route 3.4 (chốt 6a A9): why the reversal cannot take a posting date, at the field `postingDate`.
 * The period is the one read under its lock. A date before the original is told as such, whatever
 * its period (UC 4.5 1k).
 */
export const findReversalDateIssues = (
  lookup: TPeriodLookup,
  date: string,
  { postingDate: originalDate, reversalPeriods: { fiscalYear } }: TReversalDateFacts,
): IJournalIssue[] => {
  const place = { severity: EJournalIssueSeverity.Error, field: 'postingDate' };
  if (date < originalDate) {
    return [
      { ...place, code: EJournalBlockerCode.ReversalDateBeforeOriginal, params: { originalDate } },
    ];
  }
  const { period } = lookup;
  if (period === null) {
    return [{ ...place, code: lookup.issue, params: { date } }];
  }
  if (!period.isOpen) {
    return [
      { ...place, code: EJournalIssueCode.PeriodNotOpen, params: { period: monthOf(period) } },
    ];
  }
  if (fiscalYear !== null && period.fiscalYear.id !== fiscalYear.id) {
    return [
      {
        ...place,
        code: EJournalBlockerCode.ReversalDateOtherFiscalYear,
        params: { fiscalYear: fiscalYear.year },
      },
    ];
  }
  return [];
};

/** What an amendment does not hold against the entry, of what the checks of a posting find. */
export interface IAmendIssueContext {
  /** The level "Chặn" of an account does not hold for an entry that turns another around (QT-68). */
  isReversal: boolean;
  /** `findKeptEarlyDueLines`. */
  keptEarlyDueLines: ReadonlySet<number>;
}

const isLeftOut = (
  { code, field, lineNo }: IJournalIssue,
  { isReversal, keptEarlyDueLines }: IAmendIssueContext,
): boolean =>
  (field === 'documentNumber' && code !== EJournalIssueCode.DocumentNumberDuplicate) ||
  (isReversal && code === EJournalIssueCode.LineAccountManualBlocked) ||
  (code === EJournalIssueCode.LineDueDateBeforeDocumentDate &&
    lineNo !== undefined &&
    keptEarlyDueLines.has(lineNo));

/**
 * UC 4.5, 4a, data-design 5.4 step 4: the checks of posting run on the amended entry, all refusing,
 * but for the document number, which stays as it was posted (QT-63 b), and for a due date that was
 * before the document date already and is not changed. The number still refuses partners it cannot
 * be used for, those of another entry that has it (QT-09 c).
 */
export const findAmendIssues = (
  issues: readonly IJournalIssue[],
  context: IAmendIssueContext,
): IJournalIssue[] =>
  issues.flatMap((issue): IJournalIssue[] => {
    if (isLeftOut(issue, context)) {
      return [];
    }
    const missing = issue.params?.missing;
    if (issue.code === EJournalIssueCode.DocumentInfoMissing && Array.isArray(missing)) {
      const left = missing.filter((field) => field !== 'documentNumber');
      return left.length === 0
        ? []
        : [
            {
              ...issue,
              severity: EJournalIssueSeverity.Error,
              params: { ...issue.params, missing: left },
            },
          ];
    }
    return [{ ...issue, severity: EJournalIssueSeverity.Error }];
  });

/**
 * UC 4.5, step 4: everything that refuses the amendment, in one list. A posting date out of its
 * limits is told as such, and not a second time for its period.
 */
export const mergeAmendIssues = (
  limits: readonly IJournalIssue[],
  issues: readonly IJournalIssue[],
): IJournalIssue[] => {
  const limited = new Set(limits.map(({ field }) => field));
  return sortJournalIssues([
    ...limits,
    ...issues.filter(({ field }) => field === undefined || !limited.has(field)),
  ]);
};
