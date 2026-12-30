import { useTranslation } from 'react-i18next';

import { reopenFileBox } from '@/lib';
import { Button } from '@mindra-ui';

import styles from './upload-reload.module.css';

interface IUploadReloadProps {
  /** The file box of the field, on the page once the field is empty. */
  inputId: string;
  /** Empties the field. */
  onClear: () => void;
}

/**
 * Under a file field whose upload got no answer (MSG-CHUNG-35). "Tải lại" empties the field and
 * opens the file box again: a file is never sent again on its own.
 */
export const UploadReload = ({ inputId, onClear }: IUploadReloadProps) => {
  const { t } = useTranslation('common');

  return (
    <div className={styles.reload} role="alert">
      <p className="mindra-text-xs-regular">{t('error.connectionLost')}</p>
      <Button
        onClick={() => reopenFileBox(inputId, onClear)}
        size="sm"
        type="button"
        variant="outline"
      >
        {t('error.reload')}
      </Button>
    </div>
  );
};
