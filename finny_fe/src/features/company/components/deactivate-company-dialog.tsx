import { useTranslation } from 'react-i18next';

import { getCompanyShortName } from '@/features/auth';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { useCompanyDeactivationPreviewQuery, useDeactivateCompanyMutation } from '../hooks';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';

interface IDeactivateCompanyDialogProps {
  company: ICompanyDetail;
  isOpen: boolean;
  onClose: () => void;
}

/** Lives only while the dialog is open: the count of sessions is read each time it opens. */
const DeactivateCompanyQuestion = ({
  company,
  onClose,
}: Omit<IDeactivateCompanyDialogProps, 'isOpen'>) => {
  const { t } = useTranslation('company');
  const preview = useCompanyDeactivationPreviewQuery(company.id).data;
  const { mutate, isPending } = useDeactivateCompanyMutation();
  const name = getCompanyShortName(company);

  // A refusal (N1a, N1c) has no sentence yet: the dialog stays as it is (plan B1).
  const handleConfirm = (): void => mutate(company.id, { onSuccess: onClose });

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('deactivate.title', { code: company.code })}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {preview
            ? t('deactivate.description', { sessions: preview.openSessionCount, name })
            : null}
        </DialogDescription>
      </DialogHeader>
      <p className={cn(styles.cardNote, 'mindra-text-xs-regular')}>{t('deactivate.reactivate')}</p>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={!preview || isPending} onClick={handleConfirm} variant="destructive">
          {t('action.deactivate')}
        </Button>
      </DialogFooter>
    </>
  );
};

/**
 * FIN-01 UC 4.6, step 1 of "deactivate" (Figma 739:96756): how many sessions end and what is
 * blocked. The block on open accounting periods needs FIN-02 and is not shown.
 */
export const DeactivateCompanyDialog = ({ isOpen, ...props }: IDeactivateCompanyDialogProps) => (
  <Dialog onOpenChange={props.onClose} open={isOpen}>
    <DeactivateCompanyQuestion {...props} />
  </Dialog>
);
