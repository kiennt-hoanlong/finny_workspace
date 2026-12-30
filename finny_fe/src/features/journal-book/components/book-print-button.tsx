import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import { Button } from '@mindra-ui';

interface IBookPrintButtonProps {
  /** "In" when left out. */
  label?: string;
  isPending: boolean;
  onPrint: () => void;
}

/** "In" in the title row of a book, or "In phiếu kế toán" in that of an entry. */
export const BookPrintButton = ({ label, isPending, onPrint }: IBookPrintButtonProps) => {
  const { t } = useTranslation('journalBook');
  useFocusAfterSend(isPending);

  return (
    <Button disabled={isPending} onClick={onPrint} variant="outline">
      {isPending ? t('print.pending') : (label ?? t('print.open'))}
    </Button>
  );
};
