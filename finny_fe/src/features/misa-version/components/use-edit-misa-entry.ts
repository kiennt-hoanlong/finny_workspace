import { useRef } from 'react';

import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { misaEntryPath, readJournalIssues } from '@/features/journal';
import { useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { useEditMisaEntryMutation } from '../hooks';
import { useMisaErrorText } from '../use-misa-error-text';

import type { IJournalEntryInput, IMisaEntryDetail, TMisaEntryInput } from '@finny/shared';

/**
 * What an edit in the MISA version sends of the form: the number is typed there, no sample entry is
 * applied, and the cash flow is of the original alone.
 */
const toMisaEntryInput = ({
  postingDate,
  documentDate,
  documentTypeId,
  documentNumber,
  description,
  currencyCode,
  inputMode,
  lines,
  attachments,
}: IJournalEntryInput): TMisaEntryInput => ({
  postingDate,
  documentDate,
  documentTypeId,
  documentNumber,
  description,
  currencyCode,
  inputMode,
  lines,
  attachments,
});

/**
 * "Lưu" of an entry in the MISA version (UC 4.18 bước 3 and 4): done, its page opens again with a
 * toast. What the server finds wrong is told by the form (`saveError`), anything else above it; once
 * the form is left, in the corner of the screen.
 *
 * `detail` is what the form was filled from, not what was read again since: its two counters are
 * what keeps this save from undoing a change the user has not seen (4d).
 */
export const useEditMisaEntry = ({ entry, version, originalChanges }: IMisaEntryDetail) => {
  const { t } = useTranslation('misaVersion');
  const { state } = useLocation();
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();
  const sayError = useMisaErrorText();
  const { entryNumber } = entry;
  /** Of the form that was sent: nothing is asked about what is saved. */
  const releaseForm = useRef<(() => void) | undefined>(undefined);

  const { mutate, error, isPending } = useEditMisaEntryMutation({
    onDone: () => {
      showToast(t('done.edited', { entryNumber }));
      releaseForm.current?.();
      if (isMounted()) void navigate(misaEntryPath(entry.id), { replace: true, state });
    },
    onFailed: (failure) => {
      if (isMounted()) return;
      showToast(t('edit.notEdited', { entryNumber }), 'destructive', sayError(failure, 'edit'));
    },
  });

  const isOfForm = readJournalIssues(error).length > 0;
  return {
    save: (input: IJournalEntryInput, release: () => void): void => {
      releaseForm.current = release;
      mutate({
        id: entry.id,
        input: { version, originalChanges, entry: toMisaEntryInput(input) },
      });
    },
    isPending,
    saveError: isOfForm ? error : null,
    noticeText: error && !isOfForm ? sayError(error, 'edit') : null,
  };
};
