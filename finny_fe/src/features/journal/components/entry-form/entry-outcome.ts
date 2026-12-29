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
}

/** The `location.state` of the page of an entry opened right after the form saved it. */
export interface IEntryOutcomeState {
  entryOutcome: IEntryOutcome;
}

export const toEntryOutcomeState = ({
  issues,
  notices,
  postResult,
}: ISavedJournalEntry): IEntryOutcomeState => ({ entryOutcome: { issues, notices, postResult } });
