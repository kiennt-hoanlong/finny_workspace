import type {
  IJournalIssue,
  IJournalNotice,
  IJournalPostResult,
  ISavedJournalEntry,
} from '@finny/shared';

/**
 * What a save found besides the entry itself. The form hands it to the page of the entry, which
 * says it under its title: what is still missing to post, what the posting changed, why it failed.
 */
export interface IEntryOutcome {
  issues: IJournalIssue[];
  notices: IJournalNotice[];
  /** Only after "Lưu và ghi sổ". */
  postResult: IJournalPostResult | null;
  /** Why "Ghi sổ" on the page of a draft failed, when the code of `postResult` does not tell. */
  failure?: string | null;
  /** No answer came: the entry may be posted all the same. */
  isAnswerLost?: boolean;
  /** What tells a refusal that is over (`useEntryOutcome`). */
  foundOn?: IEntryReading;
}

/**
 * This load of the page: another one after F5, which keeps the `location.state`. Read once, as a
 * browser may work it out again from the clock of the machine each time it is asked.
 */
export const PAGE_LOAD = performance.timeOrigin;

/** What the page showed when something was found of its entry. */
export interface IEntryReading {
  version: number;
  /** `PAGE_LOAD`, when it was found. */
  pageLoad: number;
}

export const noteReading = (version: number): IEntryReading => ({ version, pageLoad: PAGE_LOAD });

/** The `location.state` of the page of an entry opened right after the form saved it. */
export interface IEntryOutcomeState {
  entryOutcome: IEntryOutcome;
}

export const toEntryOutcomeState = ({
  entry,
  issues,
  notices,
  postResult,
}: ISavedJournalEntry): IEntryOutcomeState => ({
  entryOutcome: { issues, notices, postResult, foundOn: noteReading(entry.version) },
});
