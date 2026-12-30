import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn } from '@mindra-ui';

import { getPartnerPath } from '../config';
import { formatPartnerSummary } from '../format';
import styles from './partner-card-list.module.css';
import { PartnerSearchMatches } from './partner-search-matches';
import { PartnerStatusBadge } from './partner-status-badge';

import type { IPartnerListItem } from '@finny/shared';

interface IPartnerCardListProps {
  partners: IPartnerListItem[];
  /** The list of the merged partners: each with the partner kept (4a). */
  isMergedList: boolean;
  className?: string;
}

/**
 * Rows of design 4.1 on a phone (Figma 191:1122): one item per partner instead of a grid row.
 * Under the summary, why the search found the partner, if by something the item does not show.
 */
export const PartnerCardList = ({ partners, isMergedList, className }: IPartnerCardListProps) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={cn(styles.list, className)}>
      {partners.map((partner) => (
        <li key={partner.id} className={styles.item}>
          <div className={styles.text}>
            <Link
              className={cn(styles.title, 'mindra-text-sm-medium')}
              to={getPartnerPath(partner.id)}
            >
              {partner.code} · {partner.name}
            </Link>
            <p className={cn(styles.summary, 'mindra-text-xs-regular')}>
              {formatPartnerSummary(partner, t)}
            </p>
            {isMergedList && partner.mergedInto ? (
              <p className={cn(styles.summary, 'mindra-text-xs-regular')}>
                {t('list.keptPartner', {
                  code: partner.mergedInto.code,
                  name: partner.mergedInto.name,
                })}
              </p>
            ) : null}
            <PartnerSearchMatches matches={partner.searchMatches} />
          </div>
          <PartnerStatusBadge status={partner.status} />
        </li>
      ))}
    </ul>
  );
};
