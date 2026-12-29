import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import { Button } from '@mindra-ui';

interface IBookPrintButtonProps {
  isPending: boolean;
  onPrint: () => void;
}

/** "In" at the end of the title row of a book (Figma 1475:254875). */
export const BookPrintButton = ({ isPending, onPrint }: IBookPrintButtonProps) => {
  const { t } = useTranslation('journalBook');
  useFocusAfterSend(isPending);

  return (
    <Button disabled={isPending} onClick={onPrint} variant="outline">
      {isPending ? t('print.pending') : t('print.open')}
    </Button>
  );
};
