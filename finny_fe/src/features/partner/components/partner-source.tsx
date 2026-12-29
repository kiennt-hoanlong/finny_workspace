import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { usePermission } from '@/features/access';
import { formatVnDate } from '@/lib';

import { getPartnerImportRunPath } from '../import-search-params';
import { usePartnerProvenanceQuery } from '../use-partner-details';
import styles from './partner-info-card.module.css';

import type { IPartner, IPartnerImportOrigin } from '@finny/shared';

/**
 * The import that added the partner, "DanhBaDoiTac-MISA.xlsx, 05/01/2027": it leads to the result
 * of that import for whoever may open it, the holders of the Create cell.
 */
const PartnerImportName = ({ origin }: { origin: IPartnerImportOrigin }) => {
  const canOpen = usePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const label = `${origin.name}, ${formatVnDate(new Date(origin.createdAt))}`;

  if (!canOpen) return label;
  return (
    <Link className={styles.link} to={getPartnerImportRunPath(origin.id)}>
      {label}
    </Link>
  );
};

/** "Nguồn tạo" (UC 4.3 step 1): how the partner came into the directory, and by which import. */
export const PartnerSource = ({ partner }: { partner: Pick<IPartner, 'id' | 'source'> }) => {
  const { t } = useTranslation('partner');
  const { data } = usePartnerProvenanceQuery(partner.id);
  const source = t(`source.${partner.source}`);

  if (!data?.importedFrom) return source;
  return (
    <>
      {source} (<PartnerImportName origin={data.importedFrom} />)
    </>
  );
};
