import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import styles from './partner-attachment-card.module.css';

import type { IPartnerAttachment } from '@finny/shared';

interface IPartnerAttachmentNameProps {
  attachment: IPartnerAttachment;
  isReading: boolean;
  onOpen: () => void;
  onShowRecords: () => void;
}

/**
 * The name of a file, which opens it (FIN-21 UC-06 step 2), and under it, for a file more than one
 * record holds, how many do: pressed, that says which (step 4).
 */
export const PartnerAttachmentName = ({
  attachment: { fileName, recordCount },
  isReading,
  onOpen,
  onShowRecords,
}: IPartnerAttachmentNameProps) => {
  const { t } = useTranslation('partner');

  return (
    <div className={styles.names}>
      <button
        className={cn(styles.open, 'mindra-text-sm-medium')}
        disabled={isReading}
        onClick={onOpen}
        type="button"
      >
        {fileName}
      </button>
      {recordCount > 1 ? (
        <button
          className={cn(styles.records, 'mindra-text-xs-regular')}
          onClick={onShowRecords}
          type="button"
        >
          {t('attachment.heldBy', { total: recordCount })}
        </button>
      ) : null}
    </div>
  );
};
