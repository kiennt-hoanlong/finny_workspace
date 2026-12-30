import { useTranslation } from 'react-i18next';

import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatFileSize, formatUpload } from '../attachment-format';
import { usePartnerFileOpening } from '../use-partner-file-opening';
import { PartnerAttachmentActions } from './partner-attachment-actions';
import styles from './partner-attachment-card.module.css';
import { PartnerAttachmentEditForm } from './partner-attachment-edit-form';
import { PartnerAttachmentName } from './partner-attachment-name';

import type { IPartnerAttachment } from '@finny/shared';

import type { IPartnerAttachmentRowActions } from '../types';

export interface IPartnerAttachmentListProps {
  partnerId: string;
  attachments: IPartnerAttachment[];
  actions: IPartnerAttachmentRowActions;
}

export interface IPartnerAttachmentRowProps extends Omit<
  IPartnerAttachmentListProps,
  'attachments'
> {
  attachment: IPartnerAttachment;
}

const COLUMN_COUNT = 7;

const PartnerAttachmentRow = ({ partnerId, attachment, actions }: IPartnerAttachmentRowProps) => {
  const { t } = useTranslation('partner');
  const { isReading, open, save } = usePartnerFileOpening(partnerId, attachment);
  const { category, note } = attachment;

  return (
    <GridRow>
      <GridCell>
        <PartnerAttachmentName
          attachment={attachment}
          isReading={isReading}
          onOpen={open}
          onShowRecords={() => actions.onShowRecords(attachment)}
        />
      </GridCell>
      <GridCell>{category ? t(`attachment.category.${category}`) : null}</GridCell>
      <GridCell>{note}</GridCell>
      <GridCell type="number">{formatFileSize(attachment.sizeBytes, t)}</GridCell>
      <GridCell>{formatUpload(attachment, t)}</GridCell>
      <GridCell>{t('attachment.keptForGood')}</GridCell>
      <GridCell className={styles.actions} type="actions">
        <PartnerAttachmentActions
          actions={actions}
          attachment={attachment}
          isReading={isReading}
          onSave={save}
        />
      </GridCell>
    </GridRow>
  );
};

/**
 * The files on a desktop (Figma 3426:1085198), in the order they were attached. A file of a partner
 * is kept for good (FIN-21, "Cách tính hạn"), whatever else holds it.
 */
export const PartnerAttachmentTable = ({
  partnerId,
  attachments,
  actions,
}: IPartnerAttachmentListProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('attachment.column.name')}</GridHeaderCell>
          <GridHeaderCell className={styles.category}>
            {t('attachment.column.category')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.note}>{t('attachment.column.note')}</GridHeaderCell>
          <GridHeaderCell className={styles.size} type="number">
            {t('attachment.column.size')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.upload}>{t('attachment.column.upload')}</GridHeaderCell>
          <GridHeaderCell className={styles.retention}>
            {t('attachment.column.retention')}
          </GridHeaderCell>
          <GridHeaderCell
            aria-label={t('attachment.column.actions')}
            className={styles.actionsColumn}
          />
        </GridRow>
      </GridHead>
      <GridBody>
        {attachments.map((attachment) =>
          attachment.id === actions.editingId ? (
            <GridRow key={attachment.id}>
              <GridCell className={styles.editing} colSpan={COLUMN_COUNT}>
                <PartnerAttachmentEditForm
                  attachment={attachment}
                  onClose={() => actions.onEditClose(attachment.id)}
                  partnerId={partnerId}
                />
              </GridCell>
            </GridRow>
          ) : (
            <PartnerAttachmentRow
              key={attachment.id}
              actions={actions}
              attachment={attachment}
              partnerId={partnerId}
            />
          ),
        )}
      </GridBody>
    </DataGrid>
  );
};
