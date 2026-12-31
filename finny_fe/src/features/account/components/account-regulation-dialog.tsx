import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './account.module.css';

interface IAccountRegulationDialogProps {
  isOpen: boolean;
  isPending: boolean;
  onSaveAnyway: () => void;
  onDeclare: () => void;
}

/**
 * UC 4.2 nhánh 4e (QT-12): a choice between two ways to save (FIN-01 mục 6 dòng 19 d, f). Both
 * save the account, so there is no way out without saving and Esc does not close it.
 */
export const AccountRegulationDialog = ({
  isOpen,
  isPending,
  onSaveAnyway,
  onDeclare,
}: IAccountRegulationDialogProps) => {
  const { t } = useTranslation('account');
  useFocusAfterSend(isPending);

  return (
    <Dialog className={styles.dialog} onOpenChange={() => undefined} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('regulationMissing.title')}</DialogTitle>
        <DialogDescription>{t('regulationMissing.description')}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button disabled={isPending} onClick={onSaveAnyway} variant="outline">
          {t('regulationMissing.saveAnyway')}
        </Button>
        <Button disabled={isPending} onClick={onDeclare}>
          {t('regulationMissing.declare')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
