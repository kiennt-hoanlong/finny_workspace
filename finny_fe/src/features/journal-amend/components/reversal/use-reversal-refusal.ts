import { EApiErrorCode, JOURNAL_REVERSAL_BASIS_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { readJournalIssues, useJournalIssueText } from '@/features/journal';
import { hasErrorCode, pickDrawnFieldErrors } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { formatCorrectionBlocker } from '../correction-blocker-text';
import { useCorrectionErrorText } from '../use-correction-error-text';

import type { TDrawnFieldErrors } from '@/lib';

/** The boxes of the dialog the server may name in a refusal (route 3.4). */
const REVERSAL_FIELDS = ['postingDate', 'reversalBasis', 'basisFileIds', 'documentNumber'] as const;

export type TReversalField = (typeof REVERSAL_FIELDS)[number];

export type TReversalFieldTexts = Partial<Record<TReversalField, string>>;

const isReversalField = (field: string | undefined): field is TReversalField =>
  REVERSAL_FIELDS.some((known) => known === field);

/** What the dialog checks before it sends, said the same way when the server finds it. */
const DRAWN_FIELD_ERRORS: TDrawnFieldErrors<TReversalField> = {
  reversalBasis: {
    [EApiErrorCode.FieldRequired]: 'journalAmend:reverse.basisRequired',
    [EApiErrorCode.FieldTooLong]: 'common:input.tooLong',
  },
  basisFileIds: { [EApiErrorCode.FieldRequired]: 'journalAmend:reverse.filesRequired' },
  documentNumber: { [EApiErrorCode.FieldRequired]: 'journalAmend:reverse.documentNumberRequired' },
};

interface IReversalContext {
  /** Of the original. */
  entryNumber: string;
  /** The one that was sent, for the sentences that quote it (M-19). */
  documentNumber: string;
}

/**
 * What a refused "Ghi đảo" says, and where: a sentence under each box the server named, or one above
 * them for anything else. The reasons of the lock box are said there, not here.
 */
export const useReversalRefusal = (
  error: Error | null,
  { entryNumber, documentNumber }: IReversalContext,
) => {
  const { t } = useTranslation('journalAmend');
  const describe = useJournalIssueText();
  const sayError = useCorrectionErrorText('reverse');
  const fieldTexts: TReversalFieldTexts = {};
  const looseTexts: string[] = [];
  if (hasErrorCode(error, EApiErrorCode.JournalEntryAmendBlocked))
    return { fieldTexts, problem: null };

  pickDrawnFieldErrors(error, DRAWN_FIELD_ERRORS).forEach(({ field, key }) => {
    const max = formatVnNumber(JOURNAL_REVERSAL_BASIS_MAX_LENGTH, 0);
    fieldTexts[field] = t(key, { field: t('reverse.basis'), max });
  });
  readJournalIssues(error).forEach((issue) => {
    const text =
      formatCorrectionBlocker(t, issue, { correction: 'reverse', entryNumber }) ??
      describe(issue, { documentNumber }) ??
      t('reverse.fieldRefused');
    if (isReversalField(issue.field)) fieldTexts[issue.field] ??= text;
    else looseTexts.push(text);
  });
  const isPlaced = looseTexts.length === 0 && Object.keys(fieldTexts).length > 0;
  return { fieldTexts, problem: isPlaced ? null : looseTexts.join(' ') || sayError(error) };
};
