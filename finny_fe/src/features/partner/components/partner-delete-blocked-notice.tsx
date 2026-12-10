import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

/**
 * UC 4.8 3b, as design 4.8 step 4 draws it across the page under the title row: "Xóa" was refused
 * because the partner took part in a confirmed merge, and it can only be stopped. The spec asks
 * before it deletes; the server tells only when asked to delete, so this follows the question.
 */
export const PartnerDeleteBlockedNotice = () => {
  const { t } = useTranslation('partner');

  return (
    <Callout title={t('detail.deleteBlocked.title')} tone="destructive">
      {t('detail.deleteBlocked.hint')}
    </Callout>
  );
};
