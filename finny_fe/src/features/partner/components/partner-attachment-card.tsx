import { useState } from 'react';

import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { BREAKPOINT_QUERIES, Button, useMediaQuery } from '@mindra-ui';

import { getAttachmentEditId } from '../attachment-format';
import { useCardRemoval } from '../use-card-removal';
import { usePartnerAttachmentsQuery } from '../use-partner-attachments';
import { AddPartnerFilesDialog } from './add-partner-files-dialog';
import { PartnerAttachmentItems } from './partner-attachment-items';
import { PartnerAttachmentTable } from './partner-attachment-table';
import { PartnerFileRecordsDialog } from './partner-file-records-dialog';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSectionRows } from './partner-section-rows';
import { RemovePartnerAttachmentDialog } from './remove-partner-attachment-dialog';

import type { IPartner, IPartnerAttachment } from '@finny/shared';

import type { IPartnerAttachmentRowActions } from '../types';

interface IPartnerAttachmentCardProps {
  partner: Pick<IPartner, 'id' | 'status'>;
}

/**
 * Card "Tệp đính kèm" of the partner page (UC 4.3 step 1; FIN-21 UC-05 to UC-07; Figma 3426:1085198):
 * whoever views the partner opens and saves its files; "Thêm tệp", "Sửa" and "Gỡ" show to the
 * holders of the Update cell. A merged partner only reads. One row is edited at a time.
 */
export const PartnerAttachmentCard = ({ partner }: IPartnerAttachmentCardProps) => {
  const { t } = useTranslation('partner');
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const query = usePartnerAttachmentsQuery(partner.id);
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const { titleRef, removing, ask, close } = useCardRemoval<IPartnerAttachment>();
  const [isAdding, setIsAdding] = useState(false);
  const [askedId, setAskedId] = useState<string | null>(null);
  const [recordsOf, setRecordsOf] = useState<IPartnerAttachment | null>(null);
  const canChange = canUpdate && partner.status !== EPartnerStatus.Merged;
  // Somebody took that file off meanwhile: its row went, and "Sửa" of the others is free again.
  const isListed = query.data?.some(({ id }) => id === askedId) ?? false;
  const editingId = isListed ? askedId : null;
  const total = query.data?.length;
  const PartnerAttachmentList = isDesktop ? PartnerAttachmentTable : PartnerAttachmentItems;

  // The form went, and with it the button pressed: the keyboard goes on from "Sửa" of the row.
  const handleEditClose = (id: string): void => {
    flushSync(() => setAskedId(null));
    document.getElementById(getAttachmentEditId(id))?.focus();
  };
  const actions: IPartnerAttachmentRowActions = {
    canChange,
    editingId,
    onEdit: ({ id }) => setAskedId(id),
    onEditClose: handleEditClose,
    onRemove: ask,
    onShowRecords: setRecordsOf,
  };

  return (
    <PartnerSectionCard
      isFlush
      title={total === undefined ? t('attachment.title') : t('attachment.titleCount', { total })}
      titleRef={titleRef}
      actions={
        canChange ? (
          <Button onClick={() => setIsAdding(true)} size="sm" variant="outline">
            {t('attachment.add.title')}
          </Button>
        ) : null
      }
    >
      <PartnerSectionRows emptyText={t('attachment.empty')} query={query}>
        {(attachments) => (
          <PartnerAttachmentList
            actions={actions}
            attachments={attachments}
            partnerId={partner.id}
          />
        )}
      </PartnerSectionRows>
      {isAdding ? (
        <AddPartnerFilesDialog onClose={() => setIsAdding(false)} partnerId={partner.id} />
      ) : null}
      {removing ? (
        <RemovePartnerAttachmentDialog
          attachment={removing}
          onClose={close}
          onRemoved={close}
          partnerId={partner.id}
        />
      ) : null}
      {recordsOf ? (
        <PartnerFileRecordsDialog
          attachment={recordsOf}
          onClose={() => setRecordsOf(null)}
          partnerId={partner.id}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
