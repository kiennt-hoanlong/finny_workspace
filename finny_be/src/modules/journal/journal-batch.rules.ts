import {
  EDocumentNumberSource,
  EJournalBlockerCode,
  ENumberingPart,
  IJournalIssue,
  INumberingFormat,
  NUMBERING_PART_TOKENS,
} from '@finny/shared';
import { fromDateColumn } from '../../database/date-column';
import { findDeductible, ICostCatalogues, ICostLine } from './journal-deductible.rules';
import type { TSavedEntry } from './journal-entry-saved';
import { formatSequenceNumber, INumberingCycle, INumberingLookup } from './journal-numbering.rules';

/** "Phiếu kế toán", the document type of the entries Finny numbers after the fact. */
export const CATCH_UP_DOCUMENT_TYPE_CODE = 'PKT';

/**
 * No numbering rule covers the months entered after the fact (QT-10 k): the documents Finny numbers
 * there itself, those of a payroll import, always look like PKT-2025-00001, counted by year.
 */
export const CATCH_UP_DOCUMENT_FORMAT: INumberingFormat = {
  prefix: CATCH_UP_DOCUMENT_TYPE_CODE,
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
};

/** Drafts to post together: each one that can be is posted, whatever becomes of the others. */
export interface IPostingBatch {
  /**
   * Held by the caller (`JournalBatchPostingService.lockDrafts`), in the order their numbers go. The
   * checksum of an entry is made from these rows: a caller that writes a line at posting changes it
   * here first, then in the books for the drafts that were posted.
   */
  drafts: readonly TSavedEntry[];
  /**
   * `true`: a document without a number is given one of Finny's, the next of its year (UC 4.16).
   * `false`: each keeps the number of its file, whatever else has it (UC 4.17), and one left
   * without a number is refused. A sequence of FIN-02 gives its own numbers in both.
   */
  givesDocumentNumbers: boolean;
  /** Numbers typed on drafts of the same import that are not in the batch: never given. */
  typedElsewhere?: readonly string[];
  /** By draft id: what its import knows and the books do not, such as a line marked as lacking. */
  extraIssues?: ReadonlyMap<string, readonly IJournalIssue[]>;
}

/** The document number a draft is posted with, and what gave it. */
export interface IDocumentNumber {
  number: string;
  /** Only of a number a sequence of FIN-02 gave. */
  sequenceId: string | null;
  cycleKey: string;
}

type TNumberedDraft = Pick<
  TSavedEntry,
  'documentTypeId' | 'documentDate' | 'documentNumberSource' | 'documentNumber'
>;

/** The numbering of a document goes by its type and its date (QT-10). */
export const documentKeyOf = ({
  documentTypeId,
  documentDate,
}: Pick<TSavedEntry, 'documentTypeId' | 'documentDate'>): string | null =>
  documentTypeId === null || documentDate === null
    ? null
    : `${documentTypeId}:${fromDateColumn(documentDate)}`;

/** The system numbers it: the number the draft may show is only the one expected. */
const isSystemNumbered = ({
  documentNumberSource,
}: Pick<TNumberedDraft, 'documentNumberSource'>): boolean =>
  documentNumberSource === EDocumentNumberSource.System;

/** A number someone typed on the draft, or the file it comes from gave: it is kept. */
export const typedNumberOf = (
  draft: Pick<TNumberedDraft, 'documentNumberSource' | 'documentNumber'>,
): string | null => {
  const typed = draft.documentNumber?.trim() ?? '';
  return isSystemNumbered(draft) || typed === '' ? null : typed;
};

/**
 * Whether the number comes from a sequence of FIN-02, as that of any other entry does. A day no rule
 * numbers has none (QT-10 k): a batch that gives numbers gives one of Finny's there. On a day a rule
 * numbers it gives none of its own: whoever moved the document of a pay there has one of the
 * sequence, or the next entry made by hand would take the same number.
 */
export const isSequenceNumbered = (
  draft: TNumberedDraft,
  { rule }: Pick<INumberingLookup, 'rule'>,
  { givesDocumentNumbers }: Pick<IPostingBatch, 'givesDocumentNumbers'>,
): boolean =>
  isSystemNumbered(draft)
    ? rule !== null || !givesDocumentNumbers
    : rule !== null && givesDocumentNumbers && typedNumberOf(draft) === null;

/**
 * `count` document numbers of a cycle after `lastSeq`, one after the other, passing over the ones
 * someone typed on a draft of the same import.
 */
export const composeCatchUpNumbers = (
  count: number,
  cycle: INumberingCycle,
  lastSeq: number,
  typed: ReadonlySet<string>,
): string[] => {
  const numbers: string[] = [];
  for (let seq = lastSeq + 1; numbers.length < count; seq += 1) {
    const number = formatSequenceNumber(CATCH_UP_DOCUMENT_FORMAT, cycle, seq);
    if (!typed.has(number)) numbers.push(number);
  }
  return numbers;
};

/** Drafts that follow each other and whose entry numbers one statement gives. */
export interface INumberRun<TDraft> {
  /** Of the first of them. */
  postingDate: string;
  lookup: INumberingLookup;
  drafts: TDraft[];
}

const MONTH_TOKEN = NUMBERING_PART_TOKENS[ENumberingPart.Month];

/** What the numbers of a run share: the counter of the year, the rule, and the month if printed. */
const composeRunKey = ({ rule, fiscalYear }: INumberingLookup, postingDate: string): string => {
  const month = rule?.pattern.includes(MONTH_TOKEN) === true ? postingDate.slice(0, 7) : '';
  return [fiscalYear?.id ?? '', rule?.id ?? '', month].join(':');
};

/**
 * The drafts cut where the counter or the look of the numbers changes, their order kept: a file of
 * several years takes consecutive numbers in each of them (D-04).
 */
export const splitIntoNumberRuns = <TDraft>(
  drafts: readonly TDraft[],
  numberingOf: (draft: TDraft) => { postingDate: string; lookup: INumberingLookup },
): INumberRun<TDraft>[] => {
  const runs: (INumberRun<TDraft> & { key: string })[] = [];
  drafts.forEach((draft) => {
    const { postingDate, lookup } = numberingOf(draft);
    const key = composeRunKey(lookup, postingDate);
    const last = runs.at(-1);
    if (last?.key === key) {
      last.drafts.push(draft);
    } else {
      runs.push({ key, postingDate, lookup, drafts: [draft] });
    }
  });
  return runs;
};

/** What the catalogues say, by id, of what a line keeps when it is posted. */
interface ILinePostingValues extends ICostCatalogues {
  partners: ReadonlyMap<string, { code: string }>;
}

/** What a line pointed to when it was posted: the code of its partner, whether its cost counts. */
export const postingValuesOf = (
  { partnerId, ...cost }: Pick<TSavedEntry['lines'][number], 'partnerId'> & ICostLine,
  { partners, ...catalogues }: ILinePostingValues,
) => ({
  partnerCodeAtPosting: (partnerId === null ? undefined : partners.get(partnerId))?.code ?? null,
  deductibleAtPosting: findDeductible(cost, catalogues),
});

/** An entry to cancel, and what keeps it in the books. */
export interface IBlockedEntry {
  entryId: string;
  entryNumber: string | null;
  blockers: readonly IJournalIssue[];
}

/**
 * Why the entries of an import cannot be cancelled together (UC 4.16 7a, 7c): each locked period
 * once, whatever the number of its entries, in the order of the calendar; then any other reason
 * with the entry it is about.
 */
export const mergeCancelBlockers = (blocked: readonly IBlockedEntry[]): IJournalIssue[] => {
  const periods = new Map<string, IJournalIssue>();
  const others: IJournalIssue[] = [];
  blocked.forEach(({ entryId, entryNumber, blockers }) => {
    blockers.forEach((blocker) => {
      if (blocker.code === EJournalBlockerCode.PeriodLocked) {
        periods.set(String(blocker.params?.period), blocker);
      } else {
        others.push({ ...blocker, entryId, params: { ...blocker.params, entryNumber } });
      }
    });
  });
  const byMonth = [...periods].sort(([a], [b]) => (a < b ? -1 : 1));
  return [...byMonth.map(([, blocker]) => blocker), ...others];
};
