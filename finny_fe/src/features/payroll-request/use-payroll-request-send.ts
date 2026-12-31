import { useRef, useState } from 'react';

import { EPayrollRequestKind } from '@finny/shared';
import { useMutation } from '@tanstack/react-query';

import { usePasswordConfirmation } from '@/features/auth';
import { isLeaveAsked } from '@/lib';

import { checkPayrollRequest, submitPayrollRequest, uploadPayrollDocument } from './api';
import { readSendWarning } from './format';

import type {
  EEmployeeWarning,
  ISubmitPayrollRequestInput,
  ISubmittedPayrollRequest,
} from '@finny/shared';

import type { TPayrollRequestFormValues } from './schemas';

interface IPayrollRequestSendOptions {
  employeeId: string;
  kind: EPayrollRequestKind;
  onSent: (submitted: ISubmittedPayrollRequest) => void;
}

interface ICheckVariables {
  values: TPayrollRequestFormValues;
  acknowledged: EEmployeeWarning[];
}

/**
 * Sending a request (UC 4.8, sending step 2): the document is uploaded, once for a file however
 * often the form is sent; the backend checks Đ2a to Đ2h and answers a warning to accept (Đ2f, Đ2g);
 * only then the password is asked for, once, and the request goes.
 */
export const usePayrollRequestSend = ({ employeeId, kind, onSent }: IPayrollRequestSendOptions) => {
  const kept = useRef<{ file: File; storedFileId: string } | null>(null);
  const [acknowledged, setAcknowledged] = useState<EEmployeeWarning[]>([]);
  /** What the backend answered the request itself with, once the password was right. */
  const [refusal, setRefusal] = useState<unknown>(null);

  const keepDocument = async (file: File | null): Promise<string | null> => {
    if (!file) return null;
    if (kept.current?.file !== file) {
      const { storedFileId } = await uploadPayrollDocument(file);
      kept.current = { file, storedFileId };
    }
    return kept.current.storedFileId;
  };

  const confirmation = usePasswordConfirmation({
    mutationFn: async (input: ISubmitPayrollRequestInput, password: string) =>
      submitPayrollRequest({ input, password }),
    onSuccess: onSent,
    onRefusal: (error) => {
      setRefusal(error);
      return true;
    },
  });

  const check = useMutation({
    mutationFn: async (variables: ICheckVariables): Promise<ISubmitPayrollRequestInput> => {
      const { values } = variables;
      const isRemoval = kind === EPayrollRequestKind.Remove;
      const input: ISubmitPayrollRequestInput = {
        employeeId,
        kind,
        bankId: isRemoval ? null : values.bankId,
        accountNo: isRemoval ? null : values.accountNo,
        holder: isRemoval ? null : values.holder.trim(),
        reason: values.reason.trim(),
        documentId: await keepDocument(values.document),
        acknowledged: variables.acknowledged,
      };
      await checkPayrollRequest(input);
      return input;
    },
    // Asked meanwhile whether to leave the form, the user sends again if they stay.
    onSuccess: (input) => {
      if (!isLeaveAsked()) confirmation.ask(input);
    },
  });

  const run = (values: TPayrollRequestFormValues, accepted: EEmployeeWarning[]): void => {
    setAcknowledged(accepted);
    setRefusal(null);
    check.mutate({ values, acknowledged: accepted });
  };
  const failure = refusal ?? check.error;
  const warning = readSendWarning(failure);

  return {
    /** "Gửi đề nghị". */
    start: (values: TPayrollRequestFormValues) => run(values, []),
    /** "Vẫn gửi": the same request, the warning shown accepted. */
    sendAnyway: (values: TPayrollRequestFormValues) =>
      run(values, warning ? [...acknowledged, warning.code] : acknowledged),
    /** "Sửa lại": back to the form, nothing accepted. */
    fixAgain: () => {
      setAcknowledged([]);
      setRefusal(null);
      check.reset();
    },
    warning,
    /** The last failure that is not a warning. */
    failure: warning ? null : failure,
    /** The document the failed step was sent with: a sentence about a file is about this one. */
    sentDocument: check.variables?.values.document ?? null,
    /** "Vẫn gửi" is on its way: its button stays the one shown. */
    isSendingAnyway: check.isPending && check.variables.acknowledged.length > 0,
    isPending: check.isPending || confirmation.dialog.isPending,
    passwordDialog: confirmation.dialog,
  };
};
