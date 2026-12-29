import { useTranslation } from 'react-i18next';

import { cn, InfoIcon } from '@mindra-ui';

import { formatLinkMoment } from '../format';
import { useOwnLarkLinkQuery } from '../hooks';
import styles from './lark-link.module.css';

/**
 * The lines of the home page about one's Lark link (FIN-04 UC-03, "Theo tình huống"): a fixed
 * reminder while no account is linked, and, at the first login after linking, a line that names
 * the account, in case it was not the user who linked it.
 */
export const LarkLinkReminder = () => {
  const { t } = useTranslation('larkLink');
  const { data } = useOwnLarkLinkQuery();
  if (!data) return null;
  const news = data.linkedSinceLastLogin;
  if (data.link !== null && news === null) return null;

  return (
    <p className={cn(styles.reminder, 'mindra-text-sm-regular')} role="status">
      <InfoIcon aria-hidden="true" className={styles.reminderIcon} />
      <strong className="mindra-text-sm-semibold">
        {news
          ? t('home.justLinked', { name: news.displayName, time: formatLinkMoment(news.at) })
          : t('home.notLinked')}
      </strong>
      <span className={styles.reminderAction}>
        {news ? t('home.justLinkedAction') : t('home.notLinkedAction')}
      </span>
    </p>
  );
};
