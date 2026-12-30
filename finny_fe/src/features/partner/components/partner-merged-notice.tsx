import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Callout } from '@mindra-ui';

import { getPartnerPath } from '../config';
import styles from './partner-merged-notice.module.css';

import type { ICodedRef } from '@finny/shared';

import type { TPartnerAddressCommand } from '../types';

interface IPartnerMergedNoticeProps {
  /** The code of the merged partner. */
  code: string;
  /** The partner that was kept. */
  mergedInto: ICodedRef;
  /** What the address of the page asks for, which a merged partner refuses (MSG-CHUNG-05). */
  asked?: TPartnerAddressCommand;
}

/**
 * UC 4.3 1a: the page of a merged partner names the partner it was merged into, and leads there. The
 * address of a change says instead why the partner cannot change, and where to do it (UC 4.2 S2a,
 * 4.8 3e, 4.10 3e). The design draws no merged partner, so the Callout is a draft; the sentences are
 * the spec's.
 */
export const PartnerMergedNotice = ({ code, mergedInto, asked }: IPartnerMergedNoticeProps) => {
  const { t } = useTranslation('partner');
  const kept = { code: mergedInto.code, name: mergedInto.name };

  return (
    <Callout
      tone={asked ? 'warning' : 'info'}
      title={
        asked
          ? t(`record.merged.${asked}`, { code, kept: mergedInto.code })
          : t('detail.mergedTitle', kept)
      }
    >
      <Link className={styles.link} to={getPartnerPath(mergedInto.id)}>
        {t('detail.mergedLink', kept)}
      </Link>
    </Callout>
  );
};
