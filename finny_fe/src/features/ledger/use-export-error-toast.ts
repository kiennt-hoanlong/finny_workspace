import { useEffect } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import type { ILedgerExport } from './types';

/**
 * Tells why "Xuất Excel" gave no file, in the corner of the screen: the sentence of UC 4.7 for
 * filters without any line (`LEDGER_EXPORT_EMPTY`), else the one of the failure. Told once: the
 * error is forgotten as soon as it is on screen, so the same refusal can be told again.
 */
export const useExportErrorToast = <TFilter>({
  error,
  clearError,
}: Pick<ILedgerExport<TFilter>, 'error' | 'clearError'>): void => {
  const { t } = useTranslation(['ledger', 'common']);
  const { showToast } = useToast();

  useEffect(() => {
    if (!error) return;
    const text = hasErrorCode(error, EApiErrorCode.LedgerExportEmpty)
      ? t('export.empty')
      : t(getErrorTextKey(error), { ns: 'common' });
    showToast(text, 'destructive');
    clearError();
  }, [error, clearError, showToast, t]);
};
