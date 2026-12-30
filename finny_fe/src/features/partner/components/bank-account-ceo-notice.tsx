import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { usePartnerUsageQuery } from '../use-partner-details';

interface IBankAccountCeoNoticeProps {
  partnerId: string;
}

/**
 * The reminder at the top of "Thêm tài khoản" and "Sửa tài khoản" for a partner that an entry in
 * the books names (UC 4.5 step 2): the CEOs are told of what is saved here (QT-27.3 a), and the
 * partner is to be called first. Nothing for another partner, nor while it is not known.
 */
export const BankAccountCeoNotice = ({ partnerId }: IBankAccountCeoNoticeProps) => {
  const { t } = useTranslation('partner');
  const { data: usage } = usePartnerUsageQuery(partnerId);
  if (!usage?.hasPostedEntry) return null;

  return (
    <Callout title={t('bank.ceoNotice.title')} tone="warning">
      {t('bank.ceoNotice.description')}
    </Callout>
  );
};
