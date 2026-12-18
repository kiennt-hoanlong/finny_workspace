import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { useToast } from '@mindra-ui';

import { getCompanyStatusRefusalKey } from './format';

/** A red toast for a refused change of status (N1a, N1c, N3a, N3b), naming what it quotes. */
export const useCompanyRefusalToast = () => {
  const { t } = useTranslation(['company', 'common']);
  const { showToast } = useToast();
  return (error: unknown): void => {
    const mentions = isApiError(error) ? error.mentions : [];
    showToast(t(getCompanyStatusRefusalKey(error), { name: mentions.join(', ') }), 'destructive');
  };
};
