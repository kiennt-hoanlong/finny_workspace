import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { useRefreshMyPayrollRequests } from '../hooks';
import { composePayrollAccountView, composeSentNotice } from '../payroll-account-view';
import { PayrollAccountSummary } from './payroll-account-summary';
import { PayrollRequestDialog } from './payroll-request-dialog';
import { WithdrawRequestDialog } from './withdraw-request-dialog';

import type {
  EPayrollRequestKind,
  IProfilePersonalData,
  ISubmittedPayrollRequest,
} from '@finny/shared';

interface IMyPayrollAccountProps {
  block: IProfilePersonalData;
  /** A request was sent or withdrawn: the page reads the record again. */
  onChanged: () => void;
}

/** The request being filled in, or the question about taking the waiting one back. */
type TOpenDialog = { name: 'request'; kind: EPayrollRequestKind } | { name: 'withdraw' };

/**
 * The payroll account of one record with what its owner may do (QT-44.2 a, QT-44.6): "Đề nghị
 * nhập", or "Đề nghị đổi" and "Đề nghị bỏ", or "Rút đề nghị" while a request waits. Each step ends
 * with its sentence of Bảng 3.6.
 */
export const MyPayrollAccount = ({ block, onChanged }: IMyPayrollAccountProps) => {
  const { t } = useTranslation('payrollRequest');
  const refreshRequests = useRefreshMyPayrollRequests();
  const { dialog, open, close, finish } = useOpenDialog<TOpenDialog>();
  const [done, setDone] = useState<string | null>(null);
  const { kinds, withdrawable } = composePayrollAccountView(block);
  const code = block.employeeCode;

  const tell = (sentence: string): void => {
    // Answered once its dialog was left, it is told all the same, and closes no other.
    finish();
    setDone(sentence);
    void refreshRequests();
    onChanged();
  };
  const handleSent = ({ request, confirmer }: ISubmittedPayrollRequest): void => {
    const { key, company } = composeSentNotice(confirmer);
    tell(t(key, { kind: t(`kindWord.${request.kind}`), code, company }));
  };

  return (
    <>
      <PayrollAccountSummary block={block}>
        {kinds.map((kind) => (
          <Button
            key={kind}
            size="sm"
            type="button"
            variant="outline"
            onClick={() => {
              setDone(null);
              open({ name: 'request', kind });
            }}
          >
            {t(`action.${kind}`)}
          </Button>
        ))}
        {withdrawable ? (
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() => {
              setDone(null);
              open({ name: 'withdraw' });
            }}
          >
            {t('action.withdraw')}
          </Button>
        ) : null}
      </PayrollAccountSummary>
      {done ? <Callout title={done} tone="success" /> : null}
      {dialog?.name === 'request' ? (
        <PayrollRequestDialog
          block={block}
          kind={dialog.kind}
          onClose={close}
          onSent={handleSent}
        />
      ) : null}
      {dialog?.name === 'withdraw' && withdrawable ? (
        <WithdrawRequestDialog
          block={block}
          onClose={close}
          request={withdrawable}
          onWithdrawn={() =>
            tell(t('withdrawn', { kind: t(`kindWord.${withdrawable.kind}`), code }))
          }
        />
      ) : null}
    </>
  );
};
