import { useState } from 'react';

import {
  EApiErrorCode,
  EJournalBlockerCode,
  ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth, readJournalIssues } from '@/features/journal';
import { hasErrorCode, isUndoneWrite, useIsMounted } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import { cancelEntryImportSchema } from './form-schemas';
import { countOf } from './format';
import { countKeptIn } from './shared-rows-text';
import { useEntryImportErrorText } from './use-entry-import-error-text';
import { useCancelEntryImportMutation } from './use-entry-import-writes';
import { useTellWhenLeft } from './use-tell-when-left';

import type { IEntryImportDetail, IJournalIssue } from '@finny/shared';

import type { TCancelEntryImportValues } from './form-schemas';
import type { ICancelEntryImportVariables } from './types';

/** Each locked period, `YYYY-MM`, that keeps the entries in the books (7c), as the screens write it. */
const listLockedPeriods = (blockers: readonly IJournalIssue[]): string =>
  blockers
    .flatMap(({ code, params }) =>
      code === EJournalBlockerCode.PeriodLocked && typeof params?.period === 'string'
        ? [formatMonth(`${params.period}-01`)]
        : [],
    )
    .join(', ');

const listEntries = (blockers: readonly IJournalIssue[]): string =>
  [...new Set(blockers.flatMap(({ params }) => params?.entryNumber ?? []))].join(', ');

/**
 * "Hủy lần nhập" (UC 4.17, 7a) of the import as it was when the dialog opened: every entry still in
 * the books is cancelled with the reason given, or none is. A refusal stays in the dialog.
 */
export const useCancelEntryImportForm = (detail: IEntryImportDetail, onCancelled: () => void) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { showToast } = useToast();
  const isMounted = useIsMounted();
  const describeError = useEntryImportErrorText();
  const { id, version, draftCount, postedCount, takenIn, fileName } = detail;
  const [asked] = useState<Omit<ICancelEntryImportVariables, 'reason'>>({
    id,
    version,
    draftCount,
    postedCount,
    takenInCount: takenIn.length,
    keptInCount: countKeptIn(detail),
  });
  const form = useForm<TCancelEntryImportValues>({
    resolver: zodResolver(cancelEntryImportSchema),
    defaultValues: { reason: '' },
  });
  const reasonMessage = form.formState.errors.reason?.message;

  const describeProblem = (error: Error): string => {
    if (hasErrorCode(error, EApiErrorCode.EntryImportCancelBlocked)) {
      const blockers = readJournalIssues(error);
      const period = listLockedPeriods(blockers);
      return period
        ? t('action.cancel.periodLocked', { period, fileName })
        : t('action.cancel.blocked', { entries: listEntries(blockers), fileName });
    }
    // 7b: it failed on the way, and all of it was undone.
    return isUndoneWrite(error) ? t('action.cancel.failed') : describeError(error);
  };

  const mutation = useCancelEntryImportMutation(({ cancelledCount }) => {
    showToast(t('action.cancel.done', { ...countOf(cancelledCount), fileName, company }));
    if (isMounted()) onCancelled();
  }, useTellWhenLeft(describeProblem));

  return {
    /** The import the question is about. */
    askedDraftCount: asked.draftCount,
    reasonInput: form.register('reason'),
    reasonText: reasonMessage
      ? t(reasonMessage, {
          field: t('action.cancel.reason.label'),
          max: formatVnNumber(ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH, 0),
        })
      : undefined,
    submit: form.handleSubmit(({ reason }) => mutation.mutate({ ...asked, reason })),
    isPending: mutation.isPending,
    problemText: mutation.error ? describeProblem(mutation.error) : null,
  };
};
