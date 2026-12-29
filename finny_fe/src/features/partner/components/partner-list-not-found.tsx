import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useWritePermission } from '@/features/access';
import { buttonVariants, SearchIcon } from '@mindra-ui';

import { NEW_PARTNER_PATH } from '../config';
import { PartnerListEmpty } from './partner-list-empty';

/** Pixel size of the icon over the sentence (Figma 738:9969). */
const ICON_SIZE = 24;

/**
 * UC 4.1 3a: no partner matches the search and the filters. Everyone reads the same sentence; whoever
 * may create partners is offered "Thêm đối tác" with it.
 */
export const PartnerListNotFound = () => {
  const { t } = useTranslation('partner');
  const canCreate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const addPartner = canCreate ? (
    <Link className={buttonVariants({ size: 'sm' })} to={NEW_PARTNER_PATH}>
      {t('list.create')}
    </Link>
  ) : undefined;

  return (
    <PartnerListEmpty
      action={addPartner}
      icon={<SearchIcon size={ICON_SIZE} />}
      title={t('list.notFound')}
    />
  );
};
