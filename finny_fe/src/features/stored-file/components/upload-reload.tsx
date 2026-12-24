import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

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

  const handleReload = (): void => {
    // The box shows only in an empty field, and opens only within the press of the user.
    flushSync(onClear);
    const box = document.getElementById(inputId);
    if (!(box instanceof HTMLInputElement)) return;
    // Without this the browser reports no change when the same file is picked.
    box.value = '';
    // The button pressed is gone: the keyboard goes on from the field, a file picked or not.
    box.focus();
    box.click();
  };

  return (
    <div className={styles.reload} role="alert">
      <p className="mindra-text-xs-regular">{t('error.connectionLost')}</p>
      <Button onClick={handleReload} size="sm" type="button" variant="outline">
        {t('error.reload')}
      </Button>
    </div>
  );
};
