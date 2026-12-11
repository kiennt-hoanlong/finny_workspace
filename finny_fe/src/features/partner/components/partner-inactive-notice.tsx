import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import type { IPartnerConfirmDialogError } from './partner-confirm-dialog';

interface IPartnerInactiveNoticeProps {
  /** Why "Dùng lại", the way back this notice points to, failed. It has no dialog to show it. */
  activateError?: IPartnerConfirmDialogError | null;
}

/**
 * Design 4.8 step 2, under the title row of a partner not in use: it cannot be picked on a new
 * voucher until "Dùng lại". A failed "Dùng lại" shows above it.
 */
export const PartnerInactiveNotice = ({ activateError }: IPartnerInactiveNoticeProps) => {
  const { t } = useTranslation('partner');

  return (
    <>
      {activateError ? (
        <Callout title={activateError.title} tone="destructive">
          {activateError.text}
        </Callout>
      ) : null}
      <Callout title={t('detail.inactiveTitle')} tone="info">
        {t('detail.inactiveBody')}
      </Callout>
    </>
  );
};
