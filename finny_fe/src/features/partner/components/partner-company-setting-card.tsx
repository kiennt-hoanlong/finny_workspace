import { useState } from 'react';

import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { getErrorTextKey } from '@/lib';
import { BREAKPOINT_QUERIES, Button, Callout, cn, Skeleton, useMediaQuery } from '@mindra-ui';

import { usePartnerCompanySettingsQuery } from '../use-partner-company-settings';
import { EditPartnerCompanySettingDialog } from './edit-partner-company-setting-dialog';
import styles from './partner-company-setting-card.module.css';
import { PartnerCompanySettingItems } from './partner-company-setting-items';
import { PartnerCompanySettingTable } from './partner-company-setting-table';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartner, IPartnerCompanySetting } from '@finny/shared';

interface IPartnerCompanySettingListProps {
  settings: IPartnerCompanySetting[];
  /** The company of the row the dialog edits. */
  editingId?: string;
  /** Left out when the user may edit no row here. */
  onEdit?: (setting: IPartnerCompanySetting) => void;
}

/** The rows as a grid from a tablet up and as items on a phone, or that there is none. */
const PartnerCompanySettingList = ({
  settings,
  editingId,
  onEdit,
}: IPartnerCompanySettingListProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);

  if (settings.length === 0) {
    return (
      <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('companySetting.empty')}</p>
    );
  }
  if (!isTablet) return <PartnerCompanySettingItems onEdit={onEdit} settings={settings} />;
  return <PartnerCompanySettingTable editingId={editingId} onEdit={onEdit} settings={settings} />;
};

interface IPartnerCompanySettingContentProps extends Omit<
  IPartnerCompanySettingListProps,
  'settings'
> {
  partnerId: string;
}

/**
 * What the card holds under its header: the rows, or why they could not be read. When reading
 * them again fails, the rows already on screen stay under the notice.
 */
const PartnerCompanySettingContent = ({
  partnerId,
  editingId,
  onEdit,
}: IPartnerCompanySettingContentProps) => {
  const { t } = useTranslation('partner');
  const query = usePartnerCompanySettingsQuery(partnerId);

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.isPending) {
    return (
      <div aria-busy="true" className={styles.loading}>
        <Skeleton className={styles.skeleton} />
        <Skeleton className={styles.skeleton} />
      </div>
    );
  }
  const notice = query.isError ? (
    <Callout
      className={styles.notice}
      title={t(getErrorTextKey(query.error), { ns: 'common' })}
      tone="destructive"
    >
      <Button onClick={handleRetry} size="sm" variant="outline">
        {t('error.retry', { ns: 'common' })}
      </Button>
    </Callout>
  ) : null;
  if (query.isLoadingError) return notice;
  return (
    <>
      {notice}
      <PartnerCompanySettingList editingId={editingId} onEdit={onEdit} settings={query.data} />
    </>
  );
};

interface IPartnerCompanySettingCardProps {
  partner: IPartner;
}

/**
 * Card "Thiết lập theo pháp nhân" of the partner page (UC 4.3 step 2, UC 4.7, design 4.7): a row
 * per company where the user may view the directory, with what applies to the partner there.
 * "Sửa" of a row needs the Update cell at the row's own company, which the row's `canUpdate`
 * says (QT-19 b), and the View cell at an active working company, which the request is checked
 * against. A merged partner only reads.
 */
export const PartnerCompanySettingCard = ({ partner }: IPartnerCompanySettingCardProps) => {
  const { t } = useTranslation('partner');
  const canWrite =
    useWritePermission(EAuditModule.Fin03, EPermissionAction.View) &&
    partner.status !== EPartnerStatus.Merged;
  const [editing, setEditing] = useState<IPartnerCompanySetting | null>(null);

  return (
    <PartnerSectionCard isFlush note={t('companySetting.note')} title={t('companySetting.title')}>
      <PartnerCompanySettingContent
        editingId={editing?.company.id}
        onEdit={canWrite ? setEditing : undefined}
        partnerId={partner.id}
      />
      {editing ? (
        <EditPartnerCompanySettingDialog
          onClose={() => setEditing(null)}
          partner={partner}
          setting={editing}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
