import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { readJournalIssues, useJournalIssueText } from '@/features/journal';
import { getFieldErrors, hasErrorCode } from '@/lib';

import { readExistingReversalId } from '../../issues';
import { useCorrectionErrorText } from '../use-correction-error-text';

/** The boxes of the page the server may name in a refusal (route 3.4). */
const REVERSAL_FIELDS = ['postingDate', 'reversalBasis', 'basisFileIds', 'documentNumber'] as const;

export type TReversalField = (typeof REVERSAL_FIELDS)[number];

export type TReversalFieldTexts = Partial<Record<TReversalField, string>>;

const isReversalField = (field: string): field is TReversalField =>
  REVERSAL_FIELDS.some((known) => known === field);

/** A box left empty, said as the page says it before sending. */
const EMPTY_FIELD_KEYS = {
  postingDate: 'reverse.postingDateRequired',
  reversalBasis: 'reverse.basisRequired',
  basisFileIds: 'reverse.filesRequired',
  documentNumber: 'reverse.documentNumberRequired',
} as const;

/**
 * What a refused "Ghi sổ bút toán đảo" says, and where: a sentence under each box the server named
 * (`FIELDS_REJECTED`, `JOURNAL_ENTRY_INVALID`), the reasons of the lock box
 * (`JOURNAL_ENTRY_AMEND_BLOCKED`), the reversal made already (`JOURNAL_ENTRY_REVERSAL_EXISTS`), or
 * one sentence above the cards for anything else.
 */
export const useReversalRefusal = (error: Error | null) => {
  const { t } = useTranslation('journalAmend');
  const describe = useJournalIssueText();
  const sayError = useCorrectionErrorText();

  const fieldTexts: TReversalFieldTexts = {};
  getFieldErrors(error).forEach(({ field }) => {
    if (isReversalField(field)) fieldTexts[field] = t(EMPTY_FIELD_KEYS[field]);
  });
  // An issue of no box of the page is said above the cards.
  const looseTexts: string[] = [];
  if (hasErrorCode(error, EApiErrorCode.JournalEntryInvalid)) {
    readJournalIssues(error).forEach((issue) => {
      const text = describe(issue) ?? t('reverse.fieldRefused');
      if (issue.field && isReversalField(issue.field)) fieldTexts[issue.field] = text;
      else looseTexts.push(text);
    });
  }

  const blockers = hasErrorCode(error, EApiErrorCode.JournalEntryAmendBlocked)
    ? readJournalIssues(error)
    : null;
  const existingReversalId = readExistingReversalId(error);
  const isPlaced =
    looseTexts.length === 0 &&
    (Object.keys(fieldTexts).length > 0 || blockers !== null || existingReversalId !== null);
  return {
    fieldTexts,
    blockers,
    existingReversalId,
    problem: isPlaced ? null : looseTexts.join(' ') || sayError(error),
  };
};
