import { useTranslation } from 'react-i18next';

import { isConnectionLost } from '@/lib';
import { Button, useToast } from '@mindra-ui';

import { useRevealAccountNumberMutation } from '../hooks';
import { useCashSourceErrorText } from '../use-cash-source-error-text';
import styles from './cash-source.module.css';

import type { ICashSource } from '@finny/shared';

/**
 * "Số tài khoản" (QT-59 k): masked to its last four digits for a viewer with View only, with
 * "Hiện" to read it whole in its place (issue #24 phần 5). A failure is said in the corner, and
 * another press asks again.
 */
export const AccountNumberCell = ({ source }: { source: ICashSource }) => {
  const { t } = useTranslation(['cashSource', 'common']);
  const { showToast } = useToast();
  const errorText = useCashSourceErrorText();
  const { data, isPending, mutate } = useRevealAccountNumberMutation();

  if (!source.isAccountNumberMasked || data !== undefined) {
    return data ?? source.accountNumber;
  }
  const handleReveal = (): void =>
    mutate(source.id, {
      onError: (error) => {
        // Nothing was being saved: not the sentence of a lost "Lưu".
        const text = isConnectionLost(error) ? t('common:error.network') : errorText(error);
        showToast(text, 'destructive');
      },
    });

  return (
    <span className={styles.accountNumber}>
      {source.accountNumber}
      <Button
        aria-label={t('action.revealNumber', { code: source.code })}
        disabled={isPending}
        onClick={handleReveal}
        size="sm"
        variant="ghost"
      >
        {t('action.reveal')}
      </Button>
    </span>
  );
};
