import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Button, cn } from '@mindra-ui';

import styles from './partner-alias-card.module.css';
import { isAliasRemovable } from './partner-alias-table';

import type { IPartnerAliasListProps } from './partner-alias-table';

/**
 * The other names on a phone (Figma 736:306869): an item each, the name over "Gộp · Kế toán trưởng ·
 * 12/01/2027 10:00", with "Xóa" at the end of one that can go.
 */
export const PartnerAliasItems = ({ aliases, onRemove }: IPartnerAliasListProps) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={styles.list}>
      {aliases.map((alias) => {
        const details = [
          t(`alias.source.${alias.source}`),
          alias.createdBy.name,
          formatVnDateTime(new Date(alias.createdAt)),
        ];
        return (
          <li key={alias.id} className={styles.item}>
            <div className={styles.text}>
              <p className={cn(styles.name, 'mindra-text-sm-medium')}>{alias.name}</p>
              <p className={cn(styles.details, 'mindra-text-xs-regular')}>{details.join(' · ')}</p>
            </div>
            {onRemove && isAliasRemovable(alias) ? (
              <Button
                aria-label={t('alias.removeOf', { name: alias.name })}
                onClick={() => onRemove(alias)}
                size="sm"
                variant="outline"
              >
                {t('alias.remove')}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};
