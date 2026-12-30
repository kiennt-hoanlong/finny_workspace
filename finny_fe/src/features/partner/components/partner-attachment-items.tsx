import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatFileSize, formatUpload } from '../attachment-format';
import { usePartnerFileOpening } from '../use-partner-file-opening';
import { PartnerAttachmentActions } from './partner-attachment-actions';
import styles from './partner-attachment-card.module.css';
import { PartnerAttachmentEditForm } from './partner-attachment-edit-form';
import { PartnerAttachmentName } from './partner-attachment-name';

import type {
  IPartnerAttachmentListProps,
  IPartnerAttachmentRowProps,
} from './partner-attachment-table';

const PartnerAttachmentItem = ({ partnerId, attachment, actions }: IPartnerAttachmentRowProps) => {
  const { t } = useTranslation('partner');
  const { isReading, open, save } = usePartnerFileOpening(partnerId, attachment);
  const { category, note } = attachment;
  const details = [
    ...(category ? [t(`attachment.category.${category}`)] : []),
    formatFileSize(attachment.sizeBytes, t),
    formatUpload(attachment, t),
    t('attachment.retentionOf', { retention: t('attachment.keptForGood') }),
  ];

  return (
    <li className={styles.item}>
      <div className={styles.text}>
        <PartnerAttachmentName
          attachment={attachment}
          isReading={isReading}
          onOpen={open}
          onShowRecords={() => actions.onShowRecords(attachment)}
        />
        <p className={cn(styles.details, 'mindra-text-xs-regular')}>{details.join(' · ')}</p>
        {note ? <p className={cn(styles.details, 'mindra-text-xs-regular')}>{note}</p> : null}
      </div>
      <PartnerAttachmentActions
        actions={actions}
        attachment={attachment}
        isReading={isReading}
        onSave={save}
      />
    </li>
  );
};

/** The files on a tablet and a phone (not drawn): an item each, what the grid has in its columns. */
export const PartnerAttachmentItems = ({
  partnerId,
  attachments,
  actions,
}: IPartnerAttachmentListProps) => (
  <ul className={styles.list}>
    {attachments.map((attachment) =>
      attachment.id === actions.editingId ? (
        <li key={attachment.id} className={cn(styles.item, styles.editing)}>
          <PartnerAttachmentEditForm
            attachment={attachment}
            onClose={() => actions.onEditClose(attachment.id)}
            partnerId={partnerId}
          />
        </li>
      ) : (
        <PartnerAttachmentItem
          key={attachment.id}
          actions={actions}
          attachment={attachment}
          partnerId={partnerId}
        />
      ),
    )}
  </ul>
);
