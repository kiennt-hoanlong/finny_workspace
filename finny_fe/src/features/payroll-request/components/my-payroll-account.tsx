import { useState } from 'react';

import { useTranslation } from 'react-i18next';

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

/**
 * The payroll account of one record with what its owner may do (QT-44.2 a, QT-44.6): "Đề nghị
 * nhập", or "Đề nghị đổi" and "Đề nghị bỏ", or "Rút đề nghị" while a request waits. Each step ends
 * with its sentence of Bảng 3.6.
 */
export const MyPayrollAccount = ({ block, onChanged }: IMyPayrollAccountProps) => {
  const { t } = useTranslation('payrollRequest');
  const refreshRequests = useRefreshMyPayrollRequests();
  const [asked, setAsked] = useState<EPayrollRequestKind | null>(null);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const { kinds, withdrawable } = composePayrollAccountView(block);
  const code = block.employeeCode;

  const finish = (sentence: string): void => {
    setAsked(null);
    setIsWithdrawing(false);
    setDone(sentence);
    void refreshRequests();
    onChanged();
  };
  const handleSent = ({ request, confirmer }: ISubmittedPayrollRequest): void => {
    const { key, company } = composeSentNotice(confirmer);
    finish(t(key, { kind: t(`kindWord.${request.kind}`), code, company }));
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
              setAsked(kind);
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
              setIsWithdrawing(true);
            }}
          >
            {t('action.withdraw')}
          </Button>
        ) : null}
      </PayrollAccountSummary>
      {done ? <Callout title={done} tone="success" /> : null}
      {asked ? (
        <PayrollRequestDialog
          block={block}
          kind={asked}
          onClose={() => setAsked(null)}
          onSent={handleSent}
        />
      ) : null}
      {isWithdrawing && withdrawable ? (
        <WithdrawRequestDialog
          block={block}
          onClose={() => setIsWithdrawing(false)}
          request={withdrawable}
          onWithdrawn={() =>
            finish(t('withdrawn', { kind: t(`kindWord.${withdrawable.kind}`), code }))
          }
        />
      ) : null}
    </>
  );
};
