import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { isUndoneWrite, useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { composePostedText } from './posted-text';
import { useEntryImportErrorText } from './use-entry-import-error-text';
import { usePostEntryImportMutation } from './use-entry-import-writes';

import type { IEntryImportDetail } from '@finny/shared';

import type { IEntryPostOutcome, IPostEntryImportVariables } from './types';

interface IPostEntryImportOptions {
  /** Every draft was posted: the toast has said so. */
  onPosted: () => void;
  /** Drafts are left (5a): their page tells how many, and lists what keeps each. */
  onHeld: (outcome: IEntryPostOutcome) => void;
}

/**
 * "Ghi sổ" of the dialog (UC 4.17 bước 5 to 7), for the import as it was when the dialog opened: one
 * that changed under it is refused, so that nothing is posted besides what the question said. The
 * toast names the numbers given once no draft is left, or once the page was left.
 */
export const usePostEntryImport = (
  { id, version, draftCount, takenIn }: IEntryImportDetail,
  { onPosted, onHeld }: IPostEntryImportOptions,
) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { showToast } = useToast();
  const isMounted = useIsMounted();
  const describeError = useEntryImportErrorText();
  const [asked] = useState<IPostEntryImportVariables>({
    id,
    version,
    draftCount,
    takenInCount: takenIn.length,
  });

  const mutation = usePostEntryImportMutation(({ entryImport, posting }) => {
    const isWhole = posting !== null && entryImport.draftCount === 0;
    if (posting !== null && (isWhole || !isMounted())) {
      const { title, numbers } = composePostedText(t, posting, company);
      showToast(title, 'success', numbers);
    }
    if (!isMounted()) return;
    if (isWhole) onPosted();
    else onHeld({ posting });
  });

  const describeProblem = (error: Error): string =>
    // 7b: it failed on the way, and all of it was undone.
    isUndoneWrite(error) ? t('action.post.failed') : describeError(error);

  return {
    /** The drafts the question is about. */
    askedCount: asked.draftCount,
    post: () => mutation.mutate(asked),
    isPending: mutation.isPending,
    problemText: mutation.error ? describeProblem(mutation.error) : null,
  };
};
