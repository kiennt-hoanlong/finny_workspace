import {
  EJournalBlockerCode,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalAmendCheck,
  IJournalIssue,
  ILedgerDayRange,
} from '@finny/shared';
import type { IPostingPeriod, TPeriodLookup } from './ledger-catalog.service';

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
  /** A reversal of it left as a draft before v0.4.0. */
  pendingReversalId: string | null;
  /** The periods of its fiscal year, oldest first: where an amendment may move it (QT-63 a). */
  yearPeriods: readonly IPostingPeriod[];
  reversalPeriods: IReversalPeriods;
}

/** What an amendment or a cancellation asks: it stays in the entry's own year. */
export type TAmendBlockerFacts = Pick<
  IAmendFacts,
  'status' | 'kind' | 'hasSourceDocument' | 'period'
>;

type TReversalDateFacts = Pick<IAmendFacts, 'postingDate' | 'reversalPeriods'>;

const blocker = (code: EJournalBlockerCode, params?: IJournalIssue['params']): IJournalIssue => ({
  code,
  severity: EJournalIssueSeverity.Error,
  ...(params === undefined ? {} : { params }),
});

/** Every `params.period` is `YYYY-MM` (chốt 6a A4): FIN-02 makes one period a month. */
const monthOf = (period: Pick<IPostingPeriod, 'startDate'>): string => period.startDate.slice(0, 7);

/**
 * QT-25 g: only a posted entry of the normal kind is corrected at all. When it is not, that is the
 * one reason given: a locked period of a cancelled entry says nothing more.
 */
const findKindBlockers = ({ status, kind }: TAmendBlockerFacts): IJournalIssue[] => [
  ...(status === EJournalEntryStatus.Posted ? [] : [blocker(EJournalBlockerCode.StatusNotPosted)]),
  ...(kind === EJournalEntryKind.Normal ? [] : [blocker(EJournalBlockerCode.KindNotNormal)]),
];

const findSourceDocument = ({ hasSourceDocument }: TAmendBlockerFacts): IJournalIssue[] =>
  hasSourceDocument ? [blocker(EJournalBlockerCode.HasSourceDocument)] : [];

/**
 * Amend and cancel (QT-25 c, d, g, h; UC 4.5 1b, 1c). Every reason at once, for the box "Chưa sửa
 * được bút toán". `LINE_REFERENCED` waits for the modules that point at lines (Release 1).
 */
export const findAmendBlockers = (facts: TAmendBlockerFacts): IJournalIssue[] => {
  const kindBlockers = findKindBlockers(facts);
  if (kindBlockers.length > 0) {
    return kindBlockers;
  }
  const { period } = facts;
  const { statementsIssuedOn, year } = period.fiscalYear;
  return [
    ...(period.isOpen
      ? []
      : [blocker(EJournalBlockerCode.PeriodLocked, { period: monthOf(period) })]),
    ...(statementsIssuedOn === null
      ? []
      : [blocker(EJournalBlockerCode.FinancialStatementsIssued, { fiscalYear: year })]),
    ...findSourceDocument(facts),
  ];
};

/** The open periods a reversal may be dated in: one that ended before its original is no use (1k). */
const findOpenReversalPeriods = ({
  postingDate,
  reversalPeriods,
}: TReversalDateFacts): IPostingPeriod[] =>
  reversalPeriods.periods.filter(({ isOpen, endDate }) => isOpen && endDate >= postingDate);

/**
 * Reverse (QT-21 f, g, i; QT-24 b, QT-24.1; UC 4.5 1f). The period of the original does not count:
 * a reversal goes to an open period QT-24.1 leaves it, whatever became of the original's.
 */
export const findReverseBlockers = (facts: IAmendFacts): IJournalIssue[] => {
  const kindBlockers = findKindBlockers(facts);
  if (kindBlockers.length > 0) {
    return kindBlockers;
  }
  const { pendingReversalId, period, reversalPeriods } = facts;
  const last = reversalPeriods.periods.at(-1) ?? period;
  return [
    ...(pendingReversalId === null
      ? []
      : [
          blocker(EJournalBlockerCode.PendingReversalDraft, { reversalEntryId: pendingReversalId }),
        ]),
    ...findSourceDocument(facts),
    ...(findOpenReversalPeriods(facts).length > 0
      ? []
      : [
          blocker(EJournalBlockerCode.ReversalYearHasNoOpenPeriod, {
            fiscalYear: last.fiscalYear.year,
            lastPeriod: monthOf(last),
          }),
        ]),
  ];
};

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

/** The days a reversal may take, from the date of its original on. */
const composeReversalRange = (facts: TReversalDateFacts): ILedgerDayRange | null => {
  const open = composeOpenRange(findOpenReversalPeriods(facts));
  return open !== null && open.from < facts.postingDate
    ? { ...open, from: facts.postingDate }
    : open;
};

const REVERSAL_DESCRIPTION_MAX_LENGTH = 255;

/** QT-21 h: "Đảo BT-2027-00010: …", the end of the description of the original cut to make it fit. */
export const composeReversalDescription = (
  entryNumber: string | null,
  description: string,
): string =>
  [...`Đảo ${entryNumber ?? ''}: ${description}`]
    .slice(0, REVERSAL_DESCRIPTION_MAX_LENGTH)
    .join('');

/** Route 3.1 (chốt 6a A3): the three corrections, and the dates each may take. */
export const composeAmendCheck = (
  facts: IAmendFacts,
  entry: { entryNumber: string | null; description: string },
): IJournalAmendCheck => {
  const amendBlockers = findAmendBlockers(facts);
  const reverseBlockers = findReverseBlockers(facts);
  const isAmendable = amendBlockers.length === 0;
  const isReversible = reverseBlockers.length === 0;
  return {
    amend: { allowed: isAmendable, blockers: amendBlockers },
    cancel: { allowed: isAmendable, blockers: amendBlockers },
    reverse: { allowed: isReversible, blockers: reverseBlockers },
    amendPostingDateRange: isAmendable ? composeOpenRange(facts.yearPeriods) : null,
    reversalPostingDateRange: isReversible ? composeReversalRange(facts) : null,
    reversalDescription: composeReversalDescription(entry.entryNumber, entry.description),
  };
};

/** What an amendment may not change (QT-63 a, c): the year, the numbering cycle of the number. */
export interface IAmendLimitCheck {
  /** The fiscal year of the entry. */
  fiscalYear: { id: string; year: number };
  /** The period of the new posting date; `null` when it has none (refused as an issue). */
  newPeriod: IPostingPeriod | null;
  /** The cycle the document number was given in. */
  documentCycleKey: string | null;
  /** The cycle of the new document date under the same rule; `null` without a date. */
  newCycleKey: string | null;
}

/** Data-design 5.4 step 2: refused with the blockers, placed at their field. */
export const findAmendLimits = (check: IAmendLimitCheck): IJournalIssue[] => {
  const { fiscalYear, newPeriod, documentCycleKey, newCycleKey } = check;
  const isOtherYear = newPeriod !== null && newPeriod.fiscalYear.id !== fiscalYear.id;
  const isOtherCycle =
    documentCycleKey !== null && newCycleKey !== null && newCycleKey !== documentCycleKey;
  return [
    ...(isOtherYear
      ? [
          {
            ...blocker(EJournalBlockerCode.PostingDateOtherFiscalYear, {
              fiscalYear: fiscalYear.year,
            }),
            field: 'postingDate',
          },
        ]
      : []),
    ...(isOtherCycle
      ? [
          {
            ...blocker(EJournalBlockerCode.DocumentDateOtherCycle, { cycleKey: documentCycleKey }),
            field: 'documentDate',
          },
        ]
      : []),
  ];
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

/**
 * QT-25 last paragraph, data-design 5.4 step 4: the checks of posting run on the amended entry,
 * all refusing, but for what an amendment does not change. The document number stays as it was
 * posted (QT-63 b), and a line that keeps its id and its partner is not refused for a partner gone
 * out of use since.
 */
export const findAmendIssues = (
  issues: readonly IJournalIssue[],
  keptPartnerLineNos: ReadonlySet<number>,
): IJournalIssue[] =>
  issues.flatMap((issue): IJournalIssue[] => {
    if (issue.field === 'documentNumber') {
      return [];
    }
    const isKeptPartner =
      issue.code === EJournalIssueCode.LineReferenceInactive &&
      issue.field === 'partnerId' &&
      issue.lineNo !== undefined &&
      keptPartnerLineNos.has(issue.lineNo);
    if (isKeptPartner) {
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

const isBlank = (value: string | null | undefined): boolean => !value?.trim();

/** The texts a correction cannot do without (QT-19, QT-21 a, QT-28): each `FIELD_REQUIRED`. */
export const findBlankFields = (
  fields: Readonly<Record<string, string | null | undefined>>,
): string[] =>
  Object.entries(fields)
    .filter(([, value]) => isBlank(value))
    .map(([field]) => field);
