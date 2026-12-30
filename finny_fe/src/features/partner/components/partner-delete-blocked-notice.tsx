import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import type { TPartnerDeleteBlock } from '../use-partner-delete-action';

interface IPartnerDeleteBlockedNoticeProps {
  block: TPartnerDeleteBlock;
}

/**
 * UC 4.8 3d, 3a, 3f and 3b, as design 4.8 step 4 draws them across the page under the title row: "Xóa"
 * was refused, and the partner can only be stopped. The spec asks before it deletes; the server
 * tells only when asked to delete, so this follows the question.
 */
export const PartnerDeleteBlockedNotice = ({ block }: IPartnerDeleteBlockedNoticeProps) => {
  const { t } = useTranslation('partner');

  return (
    <Callout title={t(`detail.deleteBlocked.${block}`)} tone="destructive">
      {t(block === 'walkIn' ? 'detail.deleteBlocked.walkInHint' : 'detail.deleteBlocked.hint')}
    </Callout>
  );
};
