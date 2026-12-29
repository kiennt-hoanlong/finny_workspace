import { useTranslation } from 'react-i18next';

import { getCompanyShortName } from '@/features/auth';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useToast,
} from '@mindra-ui';

import { useReactivateCompanyMutation } from '../hooks';
import { useCompanyRefusalToast } from '../use-company-refusal-toast';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';

interface IReactivateCompanyDialogProps {
  company: ICompanyDetail;
  isOpen: boolean;
  onClose: () => void;
  /** Answered, one way or the other: by then another dialog of the page may be open. */
  onDone: () => void;
}

/**
 * "Cho pháp nhân hoạt động lại?" (FIN-01 UC 4.6, reactivate flow; Figma 823:12597). The result is
 * a toast (823:12858); so is every refusal, as N3b is drawn (823:13356).
 */
export const ReactivateCompanyDialog = ({
  company,
  isOpen,
  onClose,
  onDone,
}: IReactivateCompanyDialogProps) => {
  const { t } = useTranslation('company');
  const { showToast } = useToast();
  const showRefusal = useCompanyRefusalToast();
  const { mutate, isPending } = useReactivateCompanyMutation();
  const name = getCompanyShortName(company);

  const handleConfirm = (): void =>
    mutate(company.id, {
      onSuccess: () => showToast(t('toast.reactivated', { code: company.code })),
      onError: showRefusal,
      onSettled: onDone,
    });

  return (
    <Dialog onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('reactivate.title', { code: company.code })}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {t('reactivate.description', { name })}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={isPending} onClick={handleConfirm}>
          {t('action.reactivate')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
