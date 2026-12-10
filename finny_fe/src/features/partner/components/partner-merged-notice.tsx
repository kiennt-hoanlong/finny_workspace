import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Callout } from '@mindra-ui';

import { getPartnerPath } from '../config';
import styles from './partner-merged-notice.module.css';

import type { ICodedRef } from '@finny/shared';

interface IPartnerMergedNoticeProps {
  /** The partner that was kept. */
  mergedInto: ICodedRef;
}

/** Says where a merged partner went. The design draws no merged partner. */
export const PartnerMergedNotice = ({ mergedInto }: IPartnerMergedNoticeProps) => {
  const { t } = useTranslation('partner');

  return (
    <Callout title={t('detail.mergedTitle')} tone="info">
      <Link className={styles.link} to={getPartnerPath(mergedInto.id)}>
        {t('detail.mergedLink', { code: mergedInto.code, name: mergedInto.name })}
      </Link>
    </Callout>
  );
};
