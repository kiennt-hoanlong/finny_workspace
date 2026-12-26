import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { hasUnsavedChanges } from '@/lib';

import { useLogoutMutation } from './hooks';

/**
 * Logs out, asking first when that would drop unsaved input (FIN-01 UC 4.1, logout step 3). The
 * question is `<UnsavedChangesDialog {...dialog} />`.
 */
export const useLogoutQuestion = () => {
  const { t } = useTranslation('common');
  const { mutate, isPending } = useLogoutMutation();
  const [isAsking, setIsAsking] = useState(false);

  return {
    isPending,
    logOut: (): void => {
      if (hasUnsavedChanges()) setIsAsking(true);
      else mutate();
    },
    dialog: {
      isOpen: isAsking,
      title: t('auth.logoutUnsaved.title'),
      confirmLabel: t('auth.logoutUnsaved.confirm'),
      onStay: (): void => setIsAsking(false),
      onConfirm: (): void => {
        setIsAsking(false);
        mutate();
      },
    },
  };
};
