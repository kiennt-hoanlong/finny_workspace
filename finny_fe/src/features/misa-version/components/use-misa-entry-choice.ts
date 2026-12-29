import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { readMisaList } from '@/features/journal';
import { useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { useKeepMisaEntryMutation, useTakeOriginalEntryMutation } from '../hooks';
import { useMisaErrorText } from '../use-misa-error-text';

import type { IMisaEntryDetail } from '@finny/shared';

/**
 * "Giữ bản đã sửa" and "Lấy theo version gốc" (UC 4.18, UC 4.20 bước 3 and 4), done at one press.
 * The page of the entry shows what became of it; an entry whose original is cancelled leaves the
 * MISA version, and the user is back at the list: so they are when someone else took it out first,
 * with the sentence of the refusal still in the corner of the screen (4.20, 3c).
 */
export const useMisaEntryChoice = ({ entry, version, originalChanges }: IMisaEntryDetail) => {
  const { t } = useTranslation('misaVersion');
  const { state } = useLocation();
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();
  const sayError = useMisaErrorText();
  const { entryNumber } = entry;

  const openList = (): void => {
    if (isMounted()) void navigate(readMisaList(state), { replace: true });
  };
  const refusal = {
    onFailed: (error: Error): void => showToast(sayError(error, 'choose'), 'destructive'),
    onGone: openList,
  };
  const keeping = useKeepMisaEntryMutation({
    ...refusal,
    onDone: () => showToast(t('done.kept', { entryNumber })),
  });
  const taking = useTakeOriginalEntryMutation({
    ...refusal,
    onDone: ({ detail }) => {
      showToast(t(detail ? 'done.taken' : 'done.left', { entryNumber }));
      if (!detail) openList();
    },
  });

  const variables = { id: entry.id, read: { version, originalChanges } };
  return {
    isPending: keeping.isPending || taking.isPending,
    keep: (): void => keeping.mutate(variables),
    takeOriginal: (): void => taking.mutate(variables),
  };
};
