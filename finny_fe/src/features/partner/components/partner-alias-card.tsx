import { useRef, useState } from 'react';

import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { usePartnerAliasesQuery } from '../use-partner-details';
import { PartnerAliasItems } from './partner-alias-items';
import { PartnerAliasTable } from './partner-alias-table';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSectionRows } from './partner-section-rows';
import { RemovePartnerAliasDialog } from './remove-partner-alias-dialog';

import type { IPartner, IPartnerAlias } from '@finny/shared';

interface IPartnerAliasCardProps {
  partner: Pick<IPartner, 'id' | 'status'>;
}

/**
 * Card "Tên gọi khác" of the partner page (UC 4.3 step 5, design 4.3): the names a search finds the
 * partner by besides its own, newest first, and how it came by each. "Xóa" shows to the holders of
 * the Update cell, on a name "Dùng đối tác này" added: one a merge or a new name brought stays
 * (QT-26 c). A merged partner only reads.
 */
export const PartnerAliasCard = ({ partner }: IPartnerAliasCardProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const query = usePartnerAliasesQuery(partner.id);
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [removing, setRemoving] = useState<IPartnerAlias | null>(null);
  const canRemove = canUpdate && partner.status !== EPartnerStatus.Merged;
  const PartnerAliasList = isTablet ? PartnerAliasTable : PartnerAliasItems;

  // The row went, and with it the button the dialog would give the focus back to. Once the dialog
  // has closed, the title of the card takes the focus instead of the page.
  const handleRemoved = (): void => {
    flushSync(() => setRemoving(null));
    titleRef.current?.focus();
  };

  return (
    <PartnerSectionCard isFlush note={t('alias.note')} title={t('alias.title')} titleRef={titleRef}>
      <PartnerSectionRows emptyText={t('alias.empty')} query={query}>
        {(aliases) => (
          <PartnerAliasList aliases={aliases} onRemove={canRemove ? setRemoving : undefined} />
        )}
      </PartnerSectionRows>
      {removing ? (
        <RemovePartnerAliasDialog
          name={removing.name}
          onClose={() => setRemoving(null)}
          onRemoved={handleRemoved}
          partnerId={partner.id}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
