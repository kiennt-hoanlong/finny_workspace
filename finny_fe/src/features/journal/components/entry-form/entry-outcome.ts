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

/** The sentence of the toast: UC 4.2 bước 10, and bước 4 and 5 of "Lưu và ghi sổ". */
export const getSavedToastKey = ({ postResult }: Pick<ISavedJournalEntry, 'postResult'>) => {
  if (postResult === null) return 'entryForm.saved';
  return postResult.posted ? 'entryForm.posted' : 'entryForm.savedNotPosted';
};
