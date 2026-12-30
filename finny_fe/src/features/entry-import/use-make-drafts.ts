import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { entryImportPath } from '@/features/journal';
import { getErrorTextKey, hasErrorCode, isAnswerLost, isConnectionLost, useIsMounted } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import { countOf } from './format';
import { composeAllSkippedText } from './posted-text';
import { useCreateEntryImportMutation } from './use-entry-import-writes';
import { useTellWhenLeft } from './use-tell-when-left';

import type { ICreateEntryImportInput, IMadeEntryImport } from '@finny/shared';

interface IMakeDraftsOptions {
  /** Runs before the import opens. */
  onMade: () => void;
  /** Refused, as somebody acted on the file, on a number of it or on a draft that takes rows (3c, 2k). */
  onOutdated: () => Promise<void>;
}

/**
 * "Lập bút toán Nháp" (UC 4.17 bước 4): makes the drafts, says so and opens the import. The same
 * user who presses it again, or whose answer was lost on the way, is told the same (3b). A page left
 * meanwhile still hears what became of it.
 */
export const useMakeDrafts = ({ onMade, onOutdated }: IMakeDraftsOptions) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const { t: tImport } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();

  const tellMade = (made: IMadeEntryImport): void => {
    const { fileName, entryCount, mergedCount, skippedCount } = made;
    const merged = formatVnNumber(mergedCount, 0);
    if (entryCount + mergedCount === 0) {
      // Every document was left out: the page of the import says so, unless this one was left.
      if (isMounted()) return;
      const nothing = composeAllSkippedText(tImport, skippedCount);
      showToast(nothing, 'destructive', tImport('skipped.allNext'));
      return;
    }
    if (entryCount === 0) {
      showToast(t('entryImport:made.merged', { fileName, company, merged }));
      return;
    }
    const entries = t('entryImport:made.entries', { ...countOf(entryCount), fileName, company });
    showToast(
      mergedCount > 0 ? t('entryImport:made.entriesAndMerged', { entries, merged }) : entries,
      'success',
      t('entryImport:made.next'),
    );
  };

  const getProblemText = (error: Error): string => {
    if (isConnectionLost(error)) return t('common:error.connectionLost');
    if (hasErrorCode(error, EApiErrorCode.EntryImportCheckNotFound)) {
      return t('entryImport:check.gone');
    }
    return t(`common:${getErrorTextKey(error)}`);
  };

  const mutation = useCreateEntryImportMutation((made) => {
    tellMade(made);
    if (!isMounted()) return;
    onMade();
    void navigate(entryImportPath(made.id), { replace: true });
  }, useTellWhenLeft(getProblemText));
  const { error, isPending, variables } = mutation;

  return {
    make: (input: ICreateEntryImportInput) =>
      mutation.mutate(input, {
        onError: (refusal) => {
          if (hasErrorCode(refusal, EApiErrorCode.EntryImportStale)) void onOutdated();
        },
      }),
    /** "Tải lại": reads what became of the file. The page keeps what was chosen on it. */
    reload: (input: ICreateEntryImportInput) => mutation.mutate({ ...input, isSent: true }),
    canReload: isAnswerLost(error) || hasErrorCode(error, EApiErrorCode.EntryImportStale),
    isMaking: isPending && variables?.isSent !== true,
    /** The drafts are being made, or what became of them is being read. */
    isBusy: isPending,
    problemText: error ? getProblemText(error) : null,
    forgetProblem: mutation.reset,
  };
};
