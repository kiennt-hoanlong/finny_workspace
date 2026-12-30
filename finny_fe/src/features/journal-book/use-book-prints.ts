import { useRef } from 'react';

import { BOOK_PRINT_ROWS_MAX, EApiErrorCode } from '@finny/shared';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { getErrorTextWithCode, hasErrorCode, isApiError } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import { printCancelledEntries, printGeneralJournal, printJournalEntry } from './api';

import type {
  ICancelledEntriesPrint,
  ICancelledEntriesPrintInput,
  IGeneralJournalPrint,
  IJournalEntryPrint,
  TGeneralJournalPrintInput,
} from '@finny/shared';

import type { IJournalEntryPrintVariables } from './types';

/** "In" of one book, as its button drives it. */
export interface IBookPrintJob<TInput, TPrint> {
  /** Asks for the print. A call while one is on its way does nothing. */
  start: (input: TInput) => void;
  isPending: boolean;
  /** What to put on paper and what it was asked for, until `finish`. */
  ready: { print: TPrint; input: TInput } | null;
  finish: () => void;
}

/**
 * The server puts the print on record and answers what it holds; one it refused, or could not put on
 * record, does not happen, and the corner of the screen says why. `refusals`: what the book says of
 * its own to a code, such as that it has nothing to print.
 */
export const useBookPrint = <TInput, TPrint>(
  send: (input: TInput) => Promise<TPrint>,
  refusals: Partial<Record<EApiErrorCode, string>> = {},
): IBookPrintJob<TInput, TPrint> => {
  const { t } = useTranslation(['journalBook', 'common']);
  const { showToast } = useToast();
  // A second press lands before the button is disabled: it must not ask for a second print.
  const isBusy = useRef(false);
  const { mutate, reset, isPending, data, variables } = useMutation({
    mutationFn: send,
    onSettled: () => {
      isBusy.current = false;
    },
  });

  const getText = (error: Error): string => {
    const ownText = isApiError(error) ? refusals[error.code] : undefined;
    if (ownText) return ownText;
    if (hasErrorCode(error, EApiErrorCode.BookPrintTooLong)) {
      return t('print.tooLong', { max: formatVnNumber(BOOK_PRINT_ROWS_MAX, 0) });
    }
    const { key, code } = getErrorTextWithCode(error);
    return t(key, { ns: 'common', code });
  };
  const start = (input: TInput): void => {
    if (isBusy.current) return;
    isBusy.current = true;
    mutate(input, { onError: (error) => showToast(getText(error), 'destructive') });
  };

  const isReady = data !== undefined && variables !== undefined;
  return {
    start,
    isPending,
    ready: isReady ? { print: data, input: variables } : null,
    finish: reset,
  };
};

/** "In" of "Sổ Nhật ký chung" (UC 4.7 bước 7). */
export const useGeneralJournalPrint = (): IBookPrintJob<
  TGeneralJournalPrintInput,
  IGeneralJournalPrint
> => {
  const { t } = useTranslation('journalBook');
  return useBookPrint(printGeneralJournal, {
    [EApiErrorCode.BookPrintEmpty]: t('print.journal.empty'),
  });
};

/** "In phiếu kế toán" of one entry (UC 4.7 bước 9). */
export const useJournalEntryPrint = (): IBookPrintJob<
  IJournalEntryPrintVariables,
  IJournalEntryPrint
> => useBookPrint(printJournalEntry);

/** "In" of the cancelled entries of a fiscal year (UC 4.7 bước 10, 10b). */
export const useCancelledEntriesPrint = (): IBookPrintJob<
  ICancelledEntriesPrintInput,
  ICancelledEntriesPrint
> => {
  const { t } = useTranslation('journalBook');
  return useBookPrint(printCancelledEntries, {
    [EApiErrorCode.BookPrintEmpty]: t('print.cancelled.empty'),
  });
};
