import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { getReadError } from '@/lib';
import { Skeleton } from '@mindra-ui';

import { getPartnerCodeChangeHash, getPartnerPath } from '../config';
import { usePartnerProvenanceQuery } from '../use-partner-details';
import styles from './partner-info-card.module.css';

import type { IPartnerOldCode } from '@finny/shared';

/**
 * An old code and where it leads (UC 4.3 step 1): one a merge brought to the page of the partner
 * merged, one a code change left to that request in "Yêu cầu đổi mã" of the same page, as it has no
 * page of its own.
 */
const PartnerOldCode = ({ code, codeChangeId, mergedPartner }: IPartnerOldCode) => {
  const { t } = useTranslation('partner');

  if (mergedPartner) {
    return (
      <>
        <Link className={styles.link} to={getPartnerPath(mergedPartner.id)}>
          {code}
        </Link>{' '}
        ({t('detail.mergedIntoThis')})
      </>
    );
  }
  if (codeChangeId === null) return code;
  return (
    <Link className={styles.link} to={{ hash: getPartnerCodeChangeHash(codeChangeId) }}>
      {code}
    </Link>
  );
};

/** "Mã cũ" of the partner, a line each: its own first, then those of the partners merged into it. */
export const PartnerOldCodes = ({ partnerId }: { partnerId: string }) => {
  const { t } = useTranslation('partner');
  const getFailureText = useReadFailureText();
  const query = usePartnerProvenanceQuery(partnerId);
  const { data } = query;
  const error = getReadError(query);

  const handleRetry = (): void => {
    void query.refetch();
  };

  const notice = error ? (
    <ReadFailure describeError={getFailureText} error={error} onRetry={handleRetry} />
  ) : null;
  // What was read before stays under the notice, as in the other cards.
  if (!data) return notice ?? <Skeleton aria-busy="true" className={styles.reading} />;
  return (
    <>
      {notice}
      {data.oldCodes.length > 0 ? (
        <ul className={styles.oldCodes}>
          {data.oldCodes.map((oldCode) => (
            <li key={`${oldCode.code} ${oldCode.codeChangeId ?? oldCode.mergedPartner?.id}`}>
              <PartnerOldCode {...oldCode} />
            </li>
          ))}
        </ul>
      ) : (
        t('companySetting.none')
      )}
    </>
  );
};
