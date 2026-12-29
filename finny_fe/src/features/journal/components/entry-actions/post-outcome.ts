import { EJournalNoticeCode, EMissingAttachmentReason } from '@finny/shared';

import { isAnswerLost, isApiError } from '@/lib';

import { nameCycle } from '../../issue-text';
import { readJournalIssues } from '../../issues';
import { noteReading } from '../entry-form/entry-outcome';

import type { IJournalNotice, IPostedJournalEntry, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IEntryOutcomeState } from '../entry-form/entry-outcome';

/** What "Ghi sổ" on the page of a draft found, for the note under the title (UC 4.4). */
export const toPostedState = ({ notices }: IPostedJournalEntry): IEntryOutcomeState => ({
  entryOutcome: { issues: [], notices, postResult: { posted: true, code: null, issues: [] } },
});

/**
 * Why "Ghi sổ" was refused: the list of UC 4.4 step 3, or the code of the error alone. `version`: of
 * the draft it was pressed on. `failure`: the sentence of an error its code does not tell by itself.
 */
export const toRefusedState = (
  error: Error,
  version: number,
  failure: string | null,
): IEntryOutcomeState => ({
  entryOutcome: {
    issues: [],
    notices: [],
    postResult: {
      posted: false,
      code: isApiError(error) ? error.code : null,
      issues: readJournalIssues(error),
    },
    failure,
    isAnswerLost: isAnswerLost(error),
    foundOn: noteReading(version),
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

/**
 * The posting left something to do: a file the entry lacks, or a number that is on another entry too,
 * to check. The page says so in a green note, which stays, not in a toast (D12).
 */
export const isToldOnPage = (notices: IJournalNotice[]): boolean =>
  notices.some(
    ({ code }) =>
      code === EJournalNoticeCode.MissingAttachment ||
      code === EJournalNoticeCode.DocumentNumberRepeated,
  );

/** The two numbers of a document number someone else took first, if one was. */
const getReassigned = (notices: IJournalNotice[]) => {
  const notice = findNotice(notices, EJournalNoticeCode.DocumentNumberReassigned);
  if (!notice) return null;
  return {
    assignedNumber: asText(notice.params?.assignedNumber),
    expectedNumber: asText(notice.params?.expectedNumber),
  };
};

/** UC 4.4 5b: the entry of another partner that has the number typed, the last one posted. */
const sayRepeated = (t: TFunction<'journal'>, { params }: IJournalNotice): string => {
  const cycle = nameCycle(t, asText(params?.cycleKey));
  const used = {
    number: asText(params?.documentNumber),
    entryNumber: asText(params?.entryNumber),
  };
  return cycle
    ? t('entryActions.outcome.numberRepeated', { ...used, cycle })
    : t('entryActions.outcome.numberRepeatedAny', used);
};

/** QT-78: the cash lines whose split went back to automatic, each by its number when several did. */
const saySplitsReset = (t: TFunction<'journal'>, notices: IJournalNotice[]): string[] => {
  const sentence = t('entryActions.outcome.cashFlowSplitReset');
  const reset = notices.filter(({ code }) => code === EJournalNoticeCode.CashFlowSplitReset);
  return reset.length === 1
    ? [sentence]
    : reset.map(({ lineNo }) => t('entryForm.error.ofLine', { lineNo, sentence }));
};

/**
 * What a save or a posting tells the user, one sentence each: why the entry is "Thiếu tệp", a
 * number that changed or that another entry has too, then each cash line whose split went back to
 * automatic (M-10, sửa thẳng). The green note of a posting and the page of "Sửa bút toán" (UF-2)
 * say them.
 */
export const getJournalNoticeTexts = (
  t: TFunction<'journal'>,
  notices: IJournalNotice[],
): string[] => {
  const missing = findNotice(notices, EJournalNoticeCode.MissingAttachment);
  const accounts = asList(missing?.params?.accountCodes).join(', ');
  const reasons = asList(missing?.params?.reasons).flatMap((reason) =>
    isMissingReason(reason) ? [t(MISSING_KEYS[reason], { accounts })] : [],
  );
  const reassigned = getReassigned(notices);
  const repeated = findNotice(notices, EJournalNoticeCode.DocumentNumberRepeated);
  return [
    ...reasons,
    ...(reassigned ? [t('entryActions.outcome.reassigned', reassigned)] : []),
    ...(repeated ? [sayRepeated(t, repeated)] : []),
    ...saySplitsReset(t, notices),
  ];
};

/**
 * The toast of a posting (D12): "Đã ghi sổ bút toán BT-…", with the number that changed if one did.
 * `null` when the green note on the page says it all.
 */
export const getPostedToastText = (
  t: TFunction<'journal'>,
  entryNumber: string | null,
  notices: IJournalNotice[],
): string | null => {
  if (isToldOnPage(notices)) return null;
  const reassigned = getReassigned(notices);
  const number = { entryNumber: entryNumber ?? '' };
  return reassigned
    ? t('entryActions.outcome.postedReassigned', { ...number, ...reassigned })
    : t('entryForm.posted', number);
};

/** The toast of a posting whose page does not open, for a user who left: nothing else says the rest. */
export const getPostedAwayText = (
  t: TFunction<'journal'>,
  entryNumber: string | null,
  notices: IJournalNotice[],
): string =>
  [
    t('entryForm.posted', { entryNumber: entryNumber ?? '' }),
    ...getJournalNoticeTexts(t, notices),
  ].join('. ');
