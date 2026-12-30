import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { hasErrorCode, isUndoneWrite, useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { countKeptIn } from './shared-rows-text';
import { useEntryImportErrorText } from './use-entry-import-error-text';
import { useDeleteEntryImportMutation } from './use-entry-import-writes';
import { useTellWhenLeft } from './use-tell-when-left';

import type { IEntryImportDetail } from '@finny/shared';

import type { IDeleteEntryImportVariables } from './types';

/**
 * "Xóa lần nhập" (UC 4.17, 5b) of the import as it was when the dialog opened. One the server knows
 * nothing of is what was asked for, and is told as deleted; one somebody else deleted is told as such
 * (5c).
 */
export const useDeleteEntryImport = (detail: IEntryImportDetail, onDeleted: () => void) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { showToast } = useToast();
  const isMounted = useIsMounted();
  const describeError = useEntryImportErrorText();
  const { id, version, draftCount, takenIn, fileName } = detail;
  const [asked] = useState<IDeleteEntryImportVariables>({
    id,
    version,
    draftCount,
    takenInCount: takenIn.length,
    keptInCount: countKeptIn(detail),
  });

  const finish = (): void => {
    showToast(t('action.delete.done', { fileName, company }));
    if (isMounted()) onDeleted();
  };
  const describeProblem = (error: Error): string =>
    isUndoneWrite(error) ? t('action.delete.failed') : describeError(error);
  const tellWhenLeft = useTellWhenLeft(describeProblem);
  const isGone = (error: Error | null): boolean =>
    hasErrorCode(error, EApiErrorCode.EntryImportNotFound);

  const mutation = useDeleteEntryImportMutation(finish, (error) => {
    if (isGone(error)) finish();
    else tellWhenLeft(error);
  });

  return {
    remove: () => mutation.mutate(asked),
    isPending: mutation.isPending,
    problemText: mutation.error && !isGone(mutation.error) ? describeProblem(mutation.error) : null,
  };
};
