import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Callout } from '@mindra-ui';

import { getPartnerCodeChangePath } from '../config';
import { usePendingPartnerCodeChangeQuery } from '../use-partner-code-changes';
import styles from './partner-merged-notice.module.css';

interface IPartnerPendingCodeChangeNoticeProps {
  partnerId: string;
}

/**
 * On the partner page: says that a request to change the partner's code waits for approval,
 * in the words of UC 4.10 3c, and leads to it. Nothing while there is none. The design draws
 * no such notice.
 */
export const PartnerPendingCodeChangeNotice = ({
  partnerId,
}: IPartnerPendingCodeChangeNoticeProps) => {
  const { t } = useTranslation('partner');
  const { data: change } = usePendingPartnerCodeChangeQuery(partnerId);

  if (!change) return null;
  return (
    <Callout
      tone="info"
      title={t('codeChange.notice.pending', {
        oldCode: change.oldCode,
        newCode: change.newCode,
      })}
    >
      <Link className={styles.link} to={getPartnerCodeChangePath(change.id)}>
        {t('codeChange.notice.view')}
      </Link>
    </Callout>
  );
};
