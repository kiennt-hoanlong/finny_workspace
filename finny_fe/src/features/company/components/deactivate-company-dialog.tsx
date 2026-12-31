import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice } from '@/features/approval';
import { getCompanyShortName } from '@/features/auth';
import { getErrorTextKey, useKeptRead } from '@/lib';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useToast,
} from '@mindra-ui';

import { formatPeriods } from '../format';
import { useCompanyDeactivationPreviewQuery, useDeactivateCompanyMutation } from '../hooks';
import { useCompanyRefusalToast } from '../use-company-refusal-toast';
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
  const { t } = useTranslation(['company', 'common']);
  const read = useKeptRead(useCompanyDeactivationPreviewQuery(company.id));
  const preview = read.data;
  const { showToast } = useToast();
  const showRefusal = useCompanyRefusalToast();
  const { mutate, isPending } = useDeactivateCompanyMutation();
  const name = getCompanyShortName(company);

  // The result and every refusal are toasts (Figma 823:12350, 823:13107); N1c takes the place
  // Figma draws for N1a.
  const handleConfirm = (): void =>
    mutate(company.id, {
      onSuccess: () => showToast(t('toast.deactivated', { code: company.code })),
      onError: showRefusal,
      onSettled: onClose,
    });

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('deactivate.title', { name })}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {preview
            ? t('deactivate.description', { sessions: preview.openSessionCount, name })
            : null}
        </DialogDescription>
      </DialogHeader>
      {preview && preview.openPeriods.length > 0 ? (
        <p className={cn(styles.wrapText, 'mindra-text-sm-regular')}>
          {t('deactivate.openPeriods', {
            name,
            total: preview.openPeriods.length,
            periods: formatPeriods(preview.openPeriods),
          })}
        </p>
      ) : null}
      <ChoiceReadNotice
        describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
        reads={[read]}
      />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('no')}
        </Button>
        <Button disabled={!preview || isPending} onClick={handleConfirm} variant="destructive">
          {t('action.deactivate')}
        </Button>
      </DialogFooter>
    </>
  );
};

/**
 * FIN-01 UC 4.6, step 1 of "deactivate" (Figma 739:96756): how many sessions end, what is left to
 * do there, and the periods that ended and are not locked.
 */
export const DeactivateCompanyDialog = ({ isOpen, ...props }: IDeactivateCompanyDialogProps) => (
  <Dialog onOpenChange={props.onClose} open={isOpen}>
    <DeactivateCompanyQuestion {...props} />
  </Dialog>
);
