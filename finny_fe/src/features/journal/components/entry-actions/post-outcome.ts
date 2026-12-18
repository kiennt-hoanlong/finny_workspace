import { EJournalNoticeCode, EMissingAttachmentReason } from '@finny/shared';

import { isApiError } from '@/lib';

import { readJournalIssues } from '../../issues';

import type { IJournalNotice, IPostedJournalEntry, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IEntryOutcomeState } from '../entry-form/entry-outcome';

/** What "Ghi sổ" on the page of a draft found, for the note under the title (UC 4.4). */
export const toPostedState = ({ notices }: IPostedJournalEntry): IEntryOutcomeState => ({
  entryOutcome: { issues: [], notices, postResult: { posted: true, code: null, issues: [] } },
});

/** Why "Ghi sổ" was refused: the list of UC 4.4 step 3, or the code of the error alone. */
export const toRefusedState = (error: Error): IEntryOutcomeState => ({
  entryOutcome: {
    issues: [],
    notices: [],
    postResult: {
      posted: false,
      code: isApiError(error) ? error.code : null,
      issues: readJournalIssues(error),
    },
  },
});

/** The `location.state` the page of an entry is opened with, when a save or a posting set it. */
export const isEntryOutcomeState = (state: unknown): state is IEntryOutcomeState =>
  typeof state === 'object' && state !== null && 'entryOutcome' in state;

const findNotice = (notices: IJournalNotice[], code: EJournalNoticeCode) =>
  notices.find((notice) => notice.code === code);

const asText = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'string' || typeof param === 'number' ? String(param) : '';

const asList = (param: TJournalIssueParam | undefined): string[] =>
  Array.isArray(param) ? param.map(String) : [];

const MISSING_KEYS = {
  [EMissingAttachmentReason.DocumentType]: 'entryActions.outcome.missing.DOCUMENT_TYPE',
  [EMissingAttachmentReason.SensitiveAccount]: 'entryActions.outcome.missing.SENSITIVE_ACCOUNT',
  [EMissingAttachmentReason.ContractRate]: 'entryActions.outcome.missing.CONTRACT_RATE',
} as const;

const isMissingReason = (reason: string): reason is keyof typeof MISSING_KEYS =>
  reason in MISSING_KEYS;

/** The posting took a file the entry lacks: the page says so in a green note, not a toast (D12). */
export const hasMissingAttachment = (notices: IJournalNotice[]): boolean =>
  findNotice(notices, EJournalNoticeCode.MissingAttachment) !== undefined;

/** The two numbers of a document number someone else took first, if one was. */
const getReassigned = (notices: IJournalNotice[]) => {
  const notice = findNotice(notices, EJournalNoticeCode.DocumentNumberReassigned);
  if (!notice) return null;
  return {
    assignedNumber: asText(notice.params?.assignedNumber),
    expectedNumber: asText(notice.params?.expectedNumber),
  };
};

/** The sentences of the green note: why the entry is "Thiếu tệp", then a number that changed. */
export const getPostedNoteTexts = (
  t: TFunction<'journal'>,
  notices: IJournalNotice[],
): string[] => {
  const missing = findNotice(notices, EJournalNoticeCode.MissingAttachment);
  const accounts = asList(missing?.params?.accountCodes).join(', ');
  const reasons = asList(missing?.params?.reasons).flatMap((reason) =>
    isMissingReason(reason) ? [t(MISSING_KEYS[reason], { accounts })] : [],
  );
  const reassigned = getReassigned(notices);
  return reassigned ? [...reasons, t('entryActions.outcome.reassigned', reassigned)] : reasons;
};

/**
 * The toast of a posting (D12): "Đã ghi sổ bút toán BT-…", with the number that changed if one did.
 * `null` when the entry lacks a file: the green note on the page says it all.
 */
export const getPostedToastText = (
  t: TFunction<'journal'>,
  entryNumber: string | null,
  notices: IJournalNotice[],
): string | null => {
  if (hasMissingAttachment(notices)) return null;
  const reassigned = getReassigned(notices);
  const number = { entryNumber: entryNumber ?? '' };
  return reassigned
    ? t('entryActions.outcome.postedReassigned', { ...number, ...reassigned })
    : t('entryForm.posted', number);
};
