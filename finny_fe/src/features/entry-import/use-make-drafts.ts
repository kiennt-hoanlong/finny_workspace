import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { entryImportPath } from '@/features/journal';
import { getErrorTextKey, hasErrorCode, isConnectionLost, useIsMounted } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import { countOf } from './format';
import { useCreateEntryImportMutation } from './hooks';

import type { ICreateEntryImportInput, IMadeEntryImport } from '@finny/shared';

interface IMakeDraftsOptions {
  /** Runs before the import opens. */
  onMade: () => void;
  /** Refused, as somebody acted on the file or on a draft chosen to take rows (3c, 2k). */
  onOutdated: () => Promise<void>;
}

/**
 * "Lập bút toán Nháp" (UC 4.17 bước 4): makes the drafts, says so and opens the import. The same
 * user who presses it again is told the same (3b). A page left meanwhile only hears that it is done.
 */
export const useMakeDrafts = ({ onMade, onOutdated }: IMakeDraftsOptions) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();

  /** Nothing when every document was left out: the page of the import says that. */
  const tellMade = ({ fileName, entryCount, mergedCount }: IMadeEntryImport): void => {
    const merged = formatVnNumber(mergedCount, 0);
    if (entryCount === 0) {
      if (mergedCount > 0) showToast(t('entryImport:made.merged', { fileName, company, merged }));
      return;
    }
    const entries = t('entryImport:made.entries', { ...countOf(entryCount), fileName, company });
    showToast(
      mergedCount > 0 ? t('entryImport:made.entriesAndMerged', { entries, merged }) : entries,
      'success',
      t('entryImport:made.next'),
    );
  };

  const mutation = useCreateEntryImportMutation((made) => {
    tellMade(made);
    if (!isMounted()) return;
    onMade();
    void navigate(entryImportPath(made.id), { replace: true });
  });

  const getProblemText = (error: Error): string => {
    if (isConnectionLost(error)) return t('common:error.connectionLost');
    if (hasErrorCode(error, EApiErrorCode.EntryImportCheckNotFound)) {
      return t('entryImport:check.gone');
    }
    return t(`common:${getErrorTextKey(error)}`);
  };

  return {
    make: (input: ICreateEntryImportInput) =>
      mutation.mutate(input, {
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.EntryImportStale)) void onOutdated();
        },
      }),
    isMaking: mutation.isPending,
    problemText: mutation.error ? getProblemText(mutation.error) : null,
    /** "Tải lại" says what became of the file: the page keeps what was chosen on it. */
    canReload:
      isConnectionLost(mutation.error) ||
      hasErrorCode(mutation.error, EApiErrorCode.EntryImportStale),
    forgetProblem: mutation.reset,
  };
};
