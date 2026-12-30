import { useTranslation } from 'react-i18next';

import { DownloadIcon, IconButton, PencilIcon, XIcon } from '@mindra-ui';

import { getAttachmentEditId } from '../attachment-format';
import styles from './partner-attachment-card.module.css';

import type { IPartnerAttachment } from '@finny/shared';

import type { IPartnerAttachmentRowActions } from '../types';

interface IPartnerAttachmentActionsProps {
  attachment: IPartnerAttachment;
  actions: IPartnerAttachmentRowActions;
  isReading: boolean;
  onSave: () => void;
}

/**
 * "Tải về", "Sửa" and "Gỡ" of a file, an icon each (Figma 3426:1085774). While a row is edited the
 * "Sửa" of the others waits: what was typed there is not dropped by a press here.
 */
export const PartnerAttachmentActions = ({
  attachment,
  actions: { canChange, editingId, onEdit, onRemove },
  isReading,
  onSave,
}: IPartnerAttachmentActionsProps) => {
  const { t } = useTranslation('partner');
  const { id, fileName: name } = attachment;

  return (
    <div className={styles.buttons}>
      <IconButton
        aria-label={t('attachment.downloadOf', { name })}
        disabled={isReading}
        onClick={onSave}
        size="sm"
        tooltip={t('attachment.download')}
        variant="ghost"
      >
        <DownloadIcon />
      </IconButton>
      {canChange ? (
        <>
          <IconButton
            aria-label={t('attachment.editOf', { name })}
            disabled={editingId !== null}
            id={getAttachmentEditId(id)}
            onClick={() => onEdit(attachment)}
            size="sm"
            tooltip={t('attachment.edit')}
            variant="ghost"
          >
            <PencilIcon />
          </IconButton>
          <IconButton
            aria-label={t('attachment.removeOf', { name })}
            className={styles.remove}
            onClick={() => onRemove(attachment)}
            size="sm"
            tooltip={t('attachment.remove')}
            variant="ghost"
          >
            <XIcon />
          </IconButton>
        </>
      ) : null}
    </div>
  );
};
