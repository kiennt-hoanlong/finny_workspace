import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Callout } from '@mindra-ui';

import { getPartnerPath } from '../config';
import styles from './partner-merged-notice.module.css';

import type { ICodedRef } from '@finny/shared';

interface IPartnerMergedNoticeProps {
  /** The partner that was kept. */
  mergedInto: ICodedRef;
  /** Why a merged partner refuses what the address of the page asks for (MSG-CHUNG-05). */
  refusal?: string;
}

/**
 * UC 4.3 1a: the page of a merged partner names the partner it was merged into, and leads there.
 * The design draws no merged partner, so the Callout is a draft; the sentences are the spec's.
 */
export const PartnerMergedNotice = ({ mergedInto, refusal }: IPartnerMergedNoticeProps) => {
  const { t } = useTranslation('partner');

  return (
    <Callout
      title={refusal ?? t('detail.mergedTitle', { code: mergedInto.code, name: mergedInto.name })}
      tone={refusal ? 'warning' : 'info'}
    >
      <Link className={styles.link} to={getPartnerPath(mergedInto.id)}>
        {t('detail.mergedLink', { code: mergedInto.code, name: mergedInto.name })}
      </Link>
    </Callout>
  );
};
