import { useId } from 'react';

import { EPayrollRequestKind } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { ConfirmPasswordDialog } from '@/features/auth';
import { getLostFile, getUploadRefusal } from '@/features/stored-file';
import { useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { composeWarningText, readFieldRefusals } from '../format';
import { composePayrollRequestFormSchema } from '../schemas';
import { usePayrollRefusalText } from '../use-payroll-refusal-text';
import { usePayrollRequestSend } from '../use-payroll-request-send';
import { BankDocumentField } from './bank-document-field';
import { PayrollAccountPairs } from './payroll-account-pairs';
import { PayrollAccountFields, PayrollReasonField } from './payroll-request-fields';
import styles from './payroll-request.module.css';

import type {
  IPayrollAccount,
  IProfilePersonalData,
  ISubmittedPayrollRequest,
} from '@finny/shared';

import type { TPayrollRequestField, TPayrollRequestFormValues } from '../schemas';

interface IPayrollRequestDialogProps {
  block: IProfilePersonalData;
  kind: EPayrollRequestKind;
  onClose: () => void;
  onSent: (submitted: ISubmittedPayrollRequest) => void;
}

/** What a removal is about, above its form (Bảng 4.8b row 2): the account in use, to read only. */
const PayrollAccountInUse = ({ account }: { account: IPayrollAccount | null }) => {
  const { t } = useTranslation('payrollRequest');
  const titleId = useId();
  return account ? (
    <div aria-labelledby={titleId} className={styles.accountInUse} role="group">
      <p className="mindra-text-sm-semibold" id={titleId}>
        {t('dialog.accountInUse')}
      </p>
      <PayrollAccountPairs account={account} />
    </div>
  ) : null;
};

const EMPTY: TPayrollRequestFormValues = {
  bankId: '',
  accountNo: '',
  holder: '',
  reason: '',
  document: null,
};

/**
 * "Đề nghị nhập / đổi / bỏ tài khoản nhận lương" (UC 4.8, sending steps 1 and 2; Figma 739:101901
 * drew it for HR, the owner now sends it). Every broken field shows at once (Đ2a to Đ2c, Đ2h); a
 * number another record has asks "Vẫn gửi" or "Sửa lại" (Đ2f, Đ2g); the password comes last.
 */
export const PayrollRequestDialog = ({
  block,
  kind,
  onClose,
  onSent,
}: IPayrollRequestDialogProps) => {
  const { t, i18n } = useTranslation('payrollRequest');
  const refusal = usePayrollRefusalText(block.companyName, { isForm: true });
  const send = usePayrollRequestSend({ employeeId: block.employeeId, kind, onSent });
  const form = useForm<TPayrollRequestFormValues>({
    resolver: zodResolver(composePayrollRequestFormSchema(kind)),
    defaultValues: EMPTY,
  });
  const document = useWatch({ control: form.control, name: 'document' });
  // A file alone is input too. "Sửa lại" goes back to the form: it leaves nothing.
  const leaving = useFormLeave({ isDirty: form.formState.isDirty || document !== null, onClose });

  // A sentence about the file sent is about that file only: another one picked starts clean.
  const isAboutHeldFile = document !== null && document === send.sentDocument;
  const upload = isAboutHeldFile ? getUploadRefusal(send.failure) : null;
  const refused = readFieldRefusals(send.failure, (code) =>
    i18n.exists(`payrollRequest:error.${code}`),
  );
  const sentence = (code: string, field: TPayrollRequestField): string =>
    t(`error.${code}`, { label: t(`field.${field}`), name: upload?.fileName });
  const errorOf = (field: TPayrollRequestField): string | null => {
    const typed = form.formState.errors[field]?.message;
    if (typed) return sentence(typed, field);
    if (field === 'document' && !isAboutHeldFile) return null;
    const code = refused[field];
    return code ? sentence(code, field) : null;
  };
  const uploadText =
    upload && upload.kind !== 'connectionLost'
      ? sentence(
          upload.kind === 'tooLarge' ? 'UPLOAD_FILE_TOO_LARGE' : 'UPLOAD_FILE_NOT_STORED',
          'document',
        )
      : null;
  const warning = send.warning ? composeWarningText(send.warning) : null;
  // The warning is a choice of its own: its way back, Esc included, is "Sửa lại" (dòng 19 f).
  const goBack = warning ? send.fixAgain : leaving.requestClose;
  const isSaidElsewhere =
    Object.keys(refused).length > 0 || getUploadRefusal(send.failure) !== null;
  const refusalText = isSaidElsewhere ? null : refusal(send.failure);
  const fields = { form, errorOf };
  /** Beside the words of the button pressed, which stay (dòng 17). */
  const waitingSign = send.isPending ? (
    <span aria-hidden="true" className={styles.waiting} />
  ) : null;

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={goBack}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(send.start)}>
          <DialogHeader>
            <DialogTitle>{t('dialog.title', { kind: t(`kindWord.${kind}`) })}</DialogTitle>
            <DialogDescription>
              {t('dialog.description', { code: block.employeeCode, company: block.companyName })}
            </DialogDescription>
          </DialogHeader>
          <div className={styles.dialogBody}>
            {kind === EPayrollRequestKind.Remove ? (
              <PayrollAccountInUse account={block.payrollAccount} />
            ) : (
              <PayrollAccountFields {...fields} />
            )}
            <PayrollReasonField {...fields} />
            <BankDocumentField
              control={form.control}
              errorText={errorOf('document') ?? uploadText}
              isLost={document !== null && document === getLostFile(send.failure)}
            />
            {warning ? <Callout title={t(warning.key, warning)} tone="warning" /> : null}
            {refusalText ? <Callout title={refusalText} tone="destructive" /> : null}
          </div>
          <DialogFooter className={styles.dialogFooter}>
            <Button onClick={goBack} type="button" variant="outline">
              {warning ? t('action.fixAgain') : t('action.cancel')}
            </Button>
            {warning || send.isSendingAnyway ? (
              <Button
                aria-busy={send.isPending}
                disabled={send.isPending}
                onClick={form.handleSubmit(send.sendAnyway)}
                type="button"
              >
                {waitingSign}
                {t('action.sendAnyway')}
              </Button>
            ) : (
              <Button aria-busy={send.isPending} disabled={send.isPending} type="submit">
                {waitingSign}
                {t('action.send')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </Dialog>
      <ConfirmPasswordDialog {...send.passwordDialog} />
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
