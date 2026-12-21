import { useTranslation } from 'react-i18next';

import { Callout, formatVnNumber } from '@mindra-ui';

import type { IPartnerDeleteBlock } from '../use-partner-delete-action';

/**
 * UC 4.8 3a and 3b, as design 4.8 step 4 draws them across the page under the title row: "Xóa" was
 * refused because entries name the partner, or because it took part in a confirmed merge, and it
 * can only be stopped. The spec asks
 * before it deletes; the server tells only when asked to delete, so this follows the question.
 */
export const PartnerDeleteBlockedNotice = ({ entryCount }: IPartnerDeleteBlock) => {
  const { t } = useTranslation('partner');
  const title =
    entryCount === null
      ? t('detail.deleteBlocked.title')
      : t('detail.deleteBlocked.entriesTitle', {
          count: entryCount,
          total: formatVnNumber(entryCount, 0),
        });

  return (
    <Callout title={title} tone="destructive">
      {t('detail.deleteBlocked.hint')}
    </Callout>
  );
};
