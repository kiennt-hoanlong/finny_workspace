import { foldSearchText } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnMomentText } from '@/lib';
import { Callout } from '@mindra-ui';

import type { IPayrollApproval } from '@finny/shared';

/**
 * The "Lưu ý" lines of the confirmation dialog, in the order of confirming step 2: the new holder
 * is not named as the employee is (QT-44.7a a), the new number is in use on another record
 * (QT-44.7b a), the account linked to the record changed in the last 90 days (QT-44.7b f), someone
 * else changed the sender's email in the 90 days before the request (QT-44.7b e). None of them keeps the request from being confirmed.
 */
export const ApprovalNotes = ({ approval }: { approval: IPayrollApproval }) => {
  const { t } = useTranslation('employee');
  const { employee, proposed, inUseBy, linkChangedAt, senderEmailChangedAt } = approval;
  const isHolderDifferent =
    proposed !== null && foldSearchText(proposed.holder) !== foldSearchText(employee.name);
  return (
    <>
      {isHolderDifferent ? <Callout title={t('approval.holderDiffers')} tone="warning" /> : null}
      {inUseBy ? (
        <Callout
          title={t('approval.inUse', { code: inUseBy.code, company: inUseBy.companyName })}
          tone="warning"
        />
      ) : null}
      {linkChangedAt ? (
        <Callout
          title={t('approval.linkChanged', { time: formatVnMomentText(linkChangedAt) })}
          tone="warning"
        />
      ) : null}
      {senderEmailChangedAt ? (
        <Callout
          tone="warning"
          title={t('approval.senderEmailChanged', {
            time: formatVnMomentText(senderEmailChangedAt),
          })}
        />
      ) : null}
    </>
  );
};
