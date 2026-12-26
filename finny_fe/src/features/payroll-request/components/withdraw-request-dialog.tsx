import { useTranslation } from 'react-i18next';

import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { useWithdrawMyPayrollRequestMutation } from '../hooks';
import { usePayrollRefusalText } from '../use-payroll-refusal-text';
import styles from './payroll-request.module.css';

import type { IProfilePendingRequest, IProfilePersonalData } from '@finny/shared';

interface IWithdrawRequestDialogProps {
  block: IProfilePersonalData;
  request: IProfilePendingRequest;
  onClose: () => void;
  onWithdrawn: () => void;
}

/**
 * "Rút đề nghị" (UC 4.8, sending step 3): asks first, naming the record and the kind. A request
 * decided meanwhile (Đ3a) or a company gone inactive (D3c) is said here and nothing changes.
 */
export const WithdrawRequestDialog = ({
  block,
  request,
  onClose,
  onWithdrawn,
}: IWithdrawRequestDialogProps) => {
  const { t } = useTranslation('payrollRequest');
  const refusal = usePayrollRefusalText(block.companyName);
  const withdraw = useWithdrawMyPayrollRequestMutation();
  const refusalText = refusal(withdraw.error);

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('withdraw.title')}</DialogTitle>
      </DialogHeader>
      <div className={styles.dialogBody}>
        <p className="mindra-text-sm-regular">
          {t('withdraw.question', {
            kind: t(`kindWord.${request.kind}`),
            code: block.employeeCode,
          })}
        </p>
        {refusalText ? <Callout title={refusalText} tone="destructive" /> : null}
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('action.keep')}
        </Button>
        <Button
          disabled={withdraw.isPending}
          onClick={() => withdraw.mutate(request.id, { onSuccess: onWithdrawn })}
          type="button"
        >
          {t('action.withdraw')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
