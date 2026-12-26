import { useTranslation } from 'react-i18next';

import { getErrorTextKey, showBlob } from '@/lib';
import { Button, useToast } from '@mindra-ui';

import { useOpenPayrollDocumentMutation } from '../hooks';

interface IPayrollDocumentButtonProps {
  requestId: string;
  fileName: string;
}

/**
 * "Mở" on the bank document of a request (QT-44.2 g): the file shows in a new tab. Whoever draws
 * the button shows it only to the three people who may open the document; the backend refuses
 * anyone else and logs each opening.
 */
export const PayrollDocumentButton = ({ requestId, fileName }: IPayrollDocumentButtonProps) => {
  const { t } = useTranslation(['payrollRequest', 'common']);
  const { showToast } = useToast();
  const { mutate, isPending } = useOpenPayrollDocumentMutation();

  // The tab opens with the click: one opened once the file is here would be blocked.
  const handleOpen = (): void => {
    const tab = window.open('', '_blank');
    mutate(requestId, {
      onSuccess: (file) => showBlob(file, fileName, tab),
      onError: (error) => {
        tab?.close();
        showToast(t(getErrorTextKey(error), { ns: 'common' }), 'destructive');
      },
    });
  };

  return (
    <Button
      aria-label={t('action.openFile', { name: fileName })}
      disabled={isPending}
      onClick={handleOpen}
      size="sm"
      type="button"
      variant="outline"
    >
      {t('action.open')}
    </Button>
  );
};
