import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useWritePermission } from '@/features/access';
import { buttonVariants } from '@mindra-ui';

import { NEW_PARTNER_PATH } from '../config';
import { PartnerListEmpty } from './partner-list-empty';

interface IPartnerListNotFoundProps {
  /** "Xoá bộ lọc": the search, and any filter with it, may be what hides the partners. */
  onClearFilters: () => void;
}

/**
 * UC 4.1 3a, design 4.1 steps 3 and 4: no partner matches the search. Whoever may create
 * partners is offered "Thêm đối tác"; anyone else is told to ask an accountant.
 */
export const PartnerListNotFound = ({ onClearFilters }: IPartnerListNotFoundProps) => {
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
      message={canCreate ? t('list.notFoundTryOther') : t('list.notFoundAskAccountant')}
      onClearFilters={onClearFilters}
      title={t('list.notFound')}
    />
  );
};
