import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import type { IPartner } from '@finny/shared';

import type { IPartnerConfirmDialogError } from './partner-confirm-dialog';

interface IPartnerInactiveNoticeProps {
  partner: Pick<IPartner, 'status'>;
  /** Whether "Dùng lại" is offered: the notice points to it, or to an accountant. */
  canActivate: boolean;
  /**
   * Why "Dùng lại" failed. It has no dialog to show it, and it stays once the partner is read again
   * and found in use: someone else may have pressed first.
   */
  activateError: IPartnerConfirmDialogError | null;
}

/**
 * UC 4.3, design 4.8 step 2: under the title row of a partner not in use, what that means and the
 * way back. Nothing for another partner, unless "Dùng lại" just failed.
 */
export const PartnerInactiveNotice = ({
  partner,
  canActivate,
  activateError,
}: IPartnerInactiveNoticeProps) => {
  const { t } = useTranslation('partner');

  return (
    <>
      {activateError ? (
        <Callout title={activateError.title} tone="destructive">
          {activateError.text}
        </Callout>
      ) : null}
      {partner.status === EPartnerStatus.Inactive ? (
        <Callout title={t('detail.inactiveTitle')} tone="info">
          {canActivate ? t('detail.inactiveBody') : t('detail.inactiveBodyAskAccountant')}
        </Callout>
      ) : null}
    </>
  );
};
