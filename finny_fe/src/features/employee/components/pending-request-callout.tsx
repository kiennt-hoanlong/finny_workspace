import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { useWithdrawPayrollRequestMutation } from '../use-payroll-requests';
import { ConfirmDialog } from './confirm-dialog';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';

import type { IEmployeeDetail } from '@finny/shared';

/**
 * "Chờ duyệt: đổi tài khoản nhận lương" (Đ1a, Figma 736:295904); its sender may withdraw it, with
 * the question the project owner approved (story question 4).
 */
export const PendingRequestCallout = ({ employee }: { employee: IEmployeeDetail }) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText();
  const [isAsking, setIsAsking] = useState(false);
  const withdraw = useWithdrawPayrollRequestMutation();
  const pending = employee.pendingRequest;
  if (!pending) return null;

  return (
    <div className={styles.pendingRow}>
      <Callout className={styles.pendingCallout} title={t('pending.title')} tone="info">
        {t('pending.detail', {
          name: pending.submittedBy,
          time: formatVnDateTime(new Date(pending.submittedAt)),
          role: t(`approverRole.${pending.approverRole}`),
        })}
      </Callout>
      {employee.actions.canWithdrawPayrollRequest ? (
        <Button onClick={() => setIsAsking(true)} type="button" variant="outline">
          {t('action.withdraw')}
        </Button>
      ) : null}
      <ConfirmDialog
        confirmLabel={t('action.withdraw')}
        error={refusal(withdraw.error)}
        isOpen={isAsking}
        isPending={withdraw.isPending}
        message={t('pending.withdrawConfirm', { code: employee.code })}
        onConfirm={() => withdraw.mutate(pending.id, { onSuccess: () => setIsAsking(false) })}
        title={t('pending.withdrawTitle')}
        onClose={() => {
          setIsAsking(false);
          withdraw.reset();
        }}
      />
    </div>
  );
};
