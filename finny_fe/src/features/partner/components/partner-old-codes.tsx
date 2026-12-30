import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { getReadError } from '@/lib';
import { Button, Skeleton } from '@mindra-ui';

import { getPartnerCodeChangeHash, getPartnerPath } from '../config';
import { usePartnerProvenanceQuery } from '../use-partner-details';
import styles from './partner-info-card.module.css';

import type { IPartnerOldCode } from '@finny/shared';

interface IPartnerOldCodesProps {
  partnerId: string;
  /** "Xóa" of the code of an Excel row. Left out when the codes only read. */
  onRemove?: (code: string) => void;
}

interface IPartnerOldCodeProps extends Pick<IPartnerOldCodesProps, 'onRemove'> {
  oldCode: IPartnerOldCode;
}

/**
 * An old code and where it leads (UC 4.3 step 1): one a merge brought to the page of the partner
 * merged, one a code change left to that request in "Yêu cầu đổi mã" of the same page, as it has no
 * page of its own. The code of an Excel row leads nowhere, and is the only one with "Xóa" (step 7).
 */
const PartnerOldCode = ({ oldCode, onRemove }: IPartnerOldCodeProps) => {
  const { t } = useTranslation('partner');
  const { code, codeChangeId, mergedPartner } = oldCode;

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
  if (codeChangeId !== null) {
    return (
      <Link className={styles.link} to={{ hash: getPartnerCodeChangeHash(codeChangeId) }}>
        {code}
      </Link>
    );
  }
  if (!onRemove) return code;
  return (
    <span className={styles.oldCode}>
      {code}
      <Button
        aria-label={t('oldCode.removeOf', { code })}
        className={styles.remove}
        onClick={() => onRemove(code)}
        size="sm"
        variant="link"
      >
        {t('oldCode.remove')}
      </Button>
    </span>
  );
};

/**
 * "Mã cũ" of the partner, a line each: those of its code changes first, then those of the partners
 * merged into it, then those of Excel rows.
 */
export const PartnerOldCodes = ({ partnerId, onRemove }: IPartnerOldCodesProps) => {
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
            <li key={oldCode.code}>
              <PartnerOldCode oldCode={oldCode} onRemove={onRemove} />
            </li>
          ))}
        </ul>
      ) : (
        t('companySetting.none')
      )}
    </>
  );
};
