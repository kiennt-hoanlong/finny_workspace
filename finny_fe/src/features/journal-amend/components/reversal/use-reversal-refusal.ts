import { EApiErrorCode, JOURNAL_REVERSAL_BASIS_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { readJournalIssues } from '@/features/journal';
import { pickDrawnFieldErrors } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { useCorrectionErrorText } from '../use-correction-error-text';
import { useCorrectionIssueText } from '../use-correction-issue-text';

import type { IReverseJournalEntryInput } from '@finny/shared';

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
  basisFileIds: { [EApiErrorCode.FieldRequired]: 'journal:entryForm.attachments.basisRequired' },
  documentNumber: { [EApiErrorCode.FieldRequired]: 'journalAmend:reverse.documentNumberRequired' },
};

interface ISentReversal {
  error: Error | null;
  /** What was sent, until "Ghi đảo" is pressed again. */
  sent: IReverseJournalEntryInput | undefined;
}

/**
 * What a refused "Ghi đảo" says, and where: a sentence under each box the server named, or one above
 * them for anything else, as when the last open period was locked after the check (1f).
 */
export const useReversalRefusal = ({ error, sent }: ISentReversal, entryNumber: string) => {
  const { t } = useTranslation('journalAmend');
  const sayError = useCorrectionErrorText('reverse');
  const sayIssue = useCorrectionIssueText({
    correction: 'reverse',
    entryNumber,
    documentNumber: sent?.documentNumber,
  });
  const fieldTexts: TReversalFieldTexts = {};
  const looseTexts: string[] = [];

  pickDrawnFieldErrors(error, DRAWN_FIELD_ERRORS).forEach(({ field, key }) => {
    const max = formatVnNumber(JOURNAL_REVERSAL_BASIS_MAX_LENGTH, 0);
    fieldTexts[field] = t(key, { field: t('reverse.basis'), max });
  });
  readJournalIssues(error).forEach((issue) => {
    if (isReversalField(issue.field)) fieldTexts[issue.field] ??= sayIssue(issue);
    else looseTexts.push(sayIssue(issue));
  });
  const isPlaced = looseTexts.length === 0 && Object.keys(fieldTexts).length > 0;
  return {
    /** The sentence under a box stands while the box holds what was sent. */
    fieldTextOf: (
      field: TReversalField,
      current: Pick<IReverseJournalEntryInput, TReversalField>,
    ): string | undefined =>
      JSON.stringify(current[field]) === JSON.stringify(sent?.[field])
        ? fieldTexts[field]
        : undefined,
    problem: isPlaced ? null : looseTexts.join(' ') || sayError(error),
  };
};
