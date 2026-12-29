import {
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EMisaEntryAction,
  EMisaEntryLabel,
  EMisaEntryState,
  IJournalIssue,
  IMisaEntryStanding,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { sortJournalIssues } from './journal-issue.rules';

/** What the MISA version reads of the original of an entry. */
export interface IMisaOriginal {
  status: EJournalEntryStatus;
  /** How often it was amended. */
  revisionCount: number;
  needsMisaReexport: boolean;
}

/** What `misa_version_entries` says of an entry. No row: nobody has touched it in that version. */
export interface IMisaRow {
  originalChanges: number;
  isClosed: boolean;
  isLeftOpen: boolean;
  isEdited: boolean;
}

/** What the state and the labels of an entry come from (`misa-version.sql.ts` reads the same). */
export interface IMisaMarks {
  isClosed: boolean;
  isLeftOpen: boolean;
  isEdited: boolean;
  /** Edited, and its original has changed since. */
  isOriginalChanged: boolean;
  needsMisaReexport: boolean;
}

const ON_BOOK: readonly EJournalEntryStatus[] = ON_BOOK_ENTRY_STATUSES;

/**
 * How often an entry has changed in the original books: amended, then cancelled. A reversal is no
 * change of the entry it turns around (bảng "Version gốc đổi").
 */
export const originalChangesOf = ({
  status,
  revisionCount,
}: Pick<IMisaOriginal, 'status' | 'revisionCount'>): number =>
  revisionCount + (status === EJournalEntryStatus.Cancelled ? 1 : 0);

/**
 * Every entry on the books is in the MISA version. A cancelled one leaves it, unless it was edited
 * there: it then stays until "Lấy theo version gốc" (UC 4.20).
 */
export const isInMisaVersion = (
  { status }: Pick<IMisaOriginal, 'status'>,
  row: Pick<IMisaRow, 'isEdited'> | null,
): boolean => ON_BOOK.includes(status) || row?.isEdited === true;

/** An entry closed before its original changed is no longer closed, edited or not. */
export const readMisaMarks = (original: IMisaOriginal, row: IMisaRow | null): IMisaMarks => {
  const { needsMisaReexport } = original;
  if (row === null) {
    return {
      isClosed: false,
      isLeftOpen: false,
      isEdited: false,
      isOriginalChanged: false,
      needsMisaReexport,
    };
  }
  const isUpToDate = row.originalChanges === originalChangesOf(original);
  return {
    isClosed: row.isClosed && isUpToDate,
    isLeftOpen: row.isLeftOpen,
    isEdited: row.isEdited,
    isOriginalChanged: row.isEdited && !isUpToDate,
    needsMisaReexport,
  };
};

/** Where each label comes from. The SQL of the books names its columns the same. */
export const MARK_OF_LABEL: Readonly<Record<EMisaEntryLabel, keyof IMisaMarks>> = {
  [EMisaEntryLabel.Edited]: 'isEdited',
  [EMisaEntryLabel.LeftOpen]: 'isLeftOpen',
  [EMisaEntryLabel.OriginalChanged]: 'isOriginalChanged',
  [EMisaEntryLabel.NeedsReexport]: 'needsMisaReexport',
};

/** The columns "Trạng thái" and "Nhãn" (bảng "Trạng thái và nhãn"). */
export const composeMisaStanding = (marks: IMisaMarks): IMisaEntryStanding => ({
  state: marks.isClosed ? EMisaEntryState.Closed : EMisaEntryState.Open,
  labels: Object.values(EMisaEntryLabel).filter((label) => marks[MARK_OF_LABEL[label]]),
});

export interface IMisaActionCheck {
  marks: IMisaMarks;
  status: EJournalEntryStatus;
  /** The reader may amend posted entries, at an active company. */
  canWrite: boolean;
  /** The reader gets one total for the lines about pay (QT-59 d). */
  isPayHidden: boolean;
}

/**
 * The buttons of the page of an entry (UC 4.18 bước 2, UC 4.20 bước 3). One whose original has
 * changed is not edited until someone chooses between the two contents, and nothing of it is kept
 * once the original is cancelled. An edit sends every line back: it is not for whoever does not
 * see them all.
 */
export const composeMisaActions = ({
  marks,
  status,
  canWrite,
  isPayHidden,
}: IMisaActionCheck): EMisaEntryAction[] => {
  if (!canWrite) {
    return [];
  }
  const offered: Record<EMisaEntryAction, boolean> = {
    [EMisaEntryAction.Edit]: !marks.isOriginalChanged && !isPayHidden,
    [EMisaEntryAction.Keep]: marks.isOriginalChanged && status !== EJournalEntryStatus.Cancelled,
    [EMisaEntryAction.TakeOriginal]: marks.isEdited,
  };
  return Object.values(EMisaEntryAction).filter((action) => offered[action]);
};

/**
 * UC 4.20, 3c: the choice a page asks for was made since the page was read. An entry someone kept
 * as edited may still be taken as its original says, but only from a page that shows it kept.
 */
export const isMisaChoiceMade = (
  action: EMisaEntryAction,
  { isEdited, isOriginalChanged }: Pick<IMisaMarks, 'isEdited' | 'isOriginalChanged'>,
  /** The newest change the page has not seen, when it was made in the MISA version. */
  unseenStep: EMisaEntryAction | null,
): boolean => {
  const isMade: Record<EMisaEntryAction, boolean> = {
    [EMisaEntryAction.Edit]: false,
    [EMisaEntryAction.Keep]: !isOriginalChanged,
    [EMisaEntryAction.TakeOriginal]: !isEdited || unseenStep === EMisaEntryAction.Keep,
  };
  return isMade[action];
};

/** The period an entry has in the MISA version, by its first and last day. */
export interface IMisaPeriod {
  startDate: string;
  endDate: string;
}

export interface IMisaIssueCheck {
  postingDate: string;
  period: IMisaPeriod;
  /** The document type was not changed: one out of use since is no fault of this edit. */
  keepsDocumentType: boolean;
}

const PERIOD_CODES: ReadonlySet<IJournalIssue['code']> = new Set([
  EJournalIssueCode.PeriodNotOpen,
  EJournalIssueCode.PeriodNotFound,
  EJournalIssueCode.PeriodBeforeFirst,
]);

/** What a line points to, out of use since it was put there: a warning when the line kept it. */
const KEPT_VALUE_CODES: ReadonlySet<IJournalIssue['code']> = new Set([
  EJournalIssueCode.LineAccountNotPostable,
  EJournalIssueCode.LineAccountManualBlocked,
  EJournalIssueCode.LineReferenceInactive,
  EJournalIssueCode.LineEmployeeNotInCompany,
  EJournalIssueCode.ProjectWithoutCustomer,
]);

const isKeptValue = ({ code, severity }: IJournalIssue): boolean =>
  severity === EJournalIssueSeverity.Warning && KEPT_VALUE_CODES.has(code);

/** `null` when the kept document type was the one thing missing. */
const withoutKeptType = (issue: IJournalIssue): IJournalIssue | null => {
  const missing = issue.params?.missing;
  if (issue.code !== EJournalIssueCode.DocumentInfoMissing || !Array.isArray(missing)) {
    return issue;
  }
  const left = missing.filter((field) => field !== 'documentTypeId');
  return left.length === 0 ? null : { ...issue, params: { ...issue.params, missing: left } };
};

/** UC 4.18, 4b: the entry stays in its period, locked or not. */
const findPeriodIssues = ({ postingDate, period }: IMisaIssueCheck): IJournalIssue[] =>
  postingDate >= period.startDate && postingDate <= period.endDate
    ? []
    : [
        {
          code: EJournalIssueCode.PostingDateOutsidePeriod,
          severity: EJournalIssueSeverity.Error,
          field: 'postingDate',
          params: {
            period: period.startDate.slice(0, 7),
            from: period.startDate,
            to: period.endDate,
          },
        },
      ];

/**
 * UC 4.18 bước 4: what the checks of a draft find in the content sent, each of them refusing it, as
 * an amendment is refused (UC 4.5, 4a), except
 * - the period may be locked, and it is the one the entry has already (4b)
 * - the document number is whatever the accountant types: the sequences and the numbers already
 *   taken are those of the original books
 * - what a line already pointed to stays, even out of use since, and so does the document type.
 */
export const findMisaIssues = (
  issues: readonly IJournalIssue[],
  check: IMisaIssueCheck,
): IJournalIssue[] => {
  const kept = issues
    .filter(
      (issue) =>
        !PERIOD_CODES.has(issue.code) && issue.field !== 'documentNumber' && !isKeptValue(issue),
    )
    .flatMap((issue) => (check.keepsDocumentType ? (withoutKeptType(issue) ?? []) : issue));
  return sortJournalIssues(
    [...findPeriodIssues(check), ...kept].map((issue) => ({
      ...issue,
      severity: EJournalIssueSeverity.Error,
    })),
  );
};
