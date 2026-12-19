import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { useAccountNumberQuery } from '../hooks';
import styles from './cash-source.module.css';

import type { ICashSource } from '@finny/shared';

/**
 * "Số tài khoản" (QT-59 k): masked to its last four digits for a viewer with View only, with
 * "Hiện" to read it whole in its place (issue #24 phần 5).
 */
export const AccountNumberCell = ({ source }: { source: ICashSource }) => {
  const { t } = useTranslation('cashSource');
  const [isRevealed, setIsRevealed] = useState(false);
  const revealed = useAccountNumberQuery(source.id, isRevealed);

  if (!source.isAccountNumberMasked || revealed.data !== undefined) {
    return revealed.data ?? source.accountNumber;
  }
  return (
    <span className={styles.accountNumber}>
      {source.accountNumber}
      <Button
        aria-label={t('action.revealNumber', { code: source.code })}
        disabled={revealed.isFetching}
        onClick={() => setIsRevealed(true)}
        size="sm"
        variant="ghost"
      >
        {t('action.reveal')}
      </Button>
    </span>
  );
};
