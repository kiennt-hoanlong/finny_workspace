import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { isUndoneWrite, useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { composeHeldText, composePostedText } from './posted-text';
import { useEntryImportErrorText } from './use-entry-import-error-text';
import { usePostEntryImportMutation } from './use-entry-import-writes';
import { useTellWhenLeft } from './use-tell-when-left';

import type { IEntryImportDetail, IEntryImportPosting } from '@finny/shared';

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
 * toast names the numbers given once no draft is left. Once the page was left, it tells all that the
 * page would have.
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

  const describeProblem = (error: Error): string =>
    // 7b: it failed on the way, and all of it was undone.
    isUndoneWrite(error) ? t('action.post.failed') : describeError(error);

  /** Told by the page of the import, unless it was left. */
  const tellHeld = (posting: IEntryImportPosting | null, heldCount: number): void => {
    if (isMounted()) {
      onHeld({ posting });
      return;
    }
    const { title, hint } = composeHeldText(t, { posting }, { draftCount: heldCount, company });
    showToast(title, posting === null ? 'destructive' : 'success', hint);
  };

  const mutation = usePostEntryImportMutation(({ entryImport, posting }) => {
    if (posting === null || entryImport.draftCount > 0) {
      tellHeld(posting, entryImport.draftCount);
      return;
    }
    const { title, numbers } = composePostedText(t, posting, company);
    showToast(title, 'success', numbers);
    if (isMounted()) onPosted();
  }, useTellWhenLeft(describeProblem));

  return {
    /** The drafts the question is about. */
    askedCount: asked.draftCount,
    post: () => mutation.mutate(asked),
    isPending: mutation.isPending,
    problemText: mutation.error ? describeProblem(mutation.error) : null,
  };
};
