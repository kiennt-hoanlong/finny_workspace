import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';

import { readMisaList } from '@/features/journal';
import { useToast } from '@mindra-ui';

/**
 * In the place of an entry the MISA version does not hold (UC 4.18, 2a): the list it was opened from
 * comes back, with why in the corner of the screen (Figma 1680:304636). The address leaves no entry
 * in the history, so Back does not meet it again.
 */
export const MissingMisaEntry = ({ entryNumber }: { entryNumber: string | undefined }) => {
  const { t } = useTranslation('misaVersion');
  const { state } = useLocation();
  const { showToast } = useToast();
  const text = t('error.notFound', { entryNumber });

  useEffect(() => {
    showToast(text, 'destructive');
  }, [showToast, text]);

  return <Navigate replace to={readMisaList(state)} />;
};
