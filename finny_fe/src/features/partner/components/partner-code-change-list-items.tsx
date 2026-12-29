import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatVnDateTime } from '@/lib';
import { cn } from '@mindra-ui';

import { getPartnerCodeChangePath } from '../config';
import styles from './partner-code-change-list.module.css';

import type {
  IPartnerCodeChangeListProps,
  IPartnerCodeChangeProps,
} from './partner-code-change-list-table';

const PartnerCodeChangeItem = ({ change, isPointedAt, linkRef }: IPartnerCodeChangeProps) => {
  const { t } = useTranslation('partner');
  const details = [
    t(`codeChange.status.${change.status}`),
    change.submittedBy.name,
    formatVnDateTime(new Date(change.submittedAt)),
  ];

  return (
    <li
      aria-current={isPointedAt ? 'true' : undefined}
      className={cn(styles.item, isPointedAt && styles.pointed)}
    >
      <Link
        ref={isPointedAt ? linkRef : null}
        className={cn(styles.title, 'mindra-text-sm-medium')}
        to={getPartnerCodeChangePath(change.id)}
      >
        {t('codeChange.list.change', { oldCode: change.oldCode, newCode: change.newCode })}
      </Link>
      <p className={cn(styles.details, 'mindra-text-xs-regular')}>{details.join(' · ')}</p>
    </li>
  );
};

/** The requests on a phone (not drawn), after the other rows of the page: an item each. */
export const PartnerCodeChangeListItems = ({ changes, pointed }: IPartnerCodeChangeListProps) => (
  <ul className={styles.list}>
    {changes.map((change) => (
      <PartnerCodeChangeItem
        key={change.id}
        change={change}
        isPointedAt={change.id === pointed.id}
        linkRef={pointed.linkRef}
      />
    ))}
  </ul>
);
