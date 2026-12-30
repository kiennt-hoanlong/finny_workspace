import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerMergeBasis } from '../format';
import styles from './partner-merge-suggestion-header.module.css';
import { PartnerMergeSuggestionStatusBadge } from './partner-merge-suggestion-status-badge';

import type { IPartnerMergeSuggestion } from '@finny/shared';

interface IPartnerMergeSuggestionHeaderProps {
  suggestion: Pick<
    IPartnerMergeSuggestion,
    'status' | 'signals' | 'sharesInternalCompany' | 'origin'
  >;
}

/**
 * Title of the compare page (design 4.9): "Đề xuất gộp" and the status of the suggestion, then
 * what brought the pair together, "Căn cứ: Trùng mã số thuế, Tên gần giống". Two blocks of the
 * page, spaced as the page spaces the others.
 */
export const PartnerMergeSuggestionHeader = ({
  suggestion,
}: IPartnerMergeSuggestionHeaderProps) => {
  const { t } = useTranslation('partner');
  const basis = t('merge.basis', { bases: formatPartnerMergeBasis(suggestion, t) });

  return (
    <>
      <div className={styles.titleRow}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('merge.listTitle')}</h1>
        <PartnerMergeSuggestionStatusBadge status={suggestion.status} />
      </div>
      <p className={cn(styles.basis, 'mindra-text-sm-regular')}>{basis}</p>
    </>
  );
};
