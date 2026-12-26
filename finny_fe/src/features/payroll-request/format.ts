import { BANK_DOCUMENT_TYPE_BY_EXTENSION, EEmployeeWarning } from '@finny/shared';

import { getFieldErrors, hasErrorCode, isApiError } from '@/lib';

import type { EApiErrorCode } from '@finny/shared';

import type { TPayrollRequestField } from './schemas';

/** A warning the sender accepts before the request goes (Đ2f, Đ2g). */
export interface ISendWarning {
  code: EEmployeeWarning;
  /** The other record and its company; empty when the sender may not see that record. */
  mentions: string[];
}

const { PayrollAccountInUse, PayrollAccountPending } = EEmployeeWarning;

export const readSendWarning = (error: unknown): ISendWarning | null => {
  if (hasErrorCode(error, PayrollAccountInUse)) {
    return { code: PayrollAccountInUse, mentions: error.mentions };
  }
  if (hasErrorCode(error, PayrollAccountPending)) {
    return { code: PayrollAccountPending, mentions: error.mentions };
  }
  return null;
};

/** The field of the form each field of the two request bodies shows under. */
const FORM_FIELDS: Readonly<Record<string, TPayrollRequestField>> = {
  bankId: 'bankId',
  accountNo: 'accountNo',
  holder: 'holder',
  reason: 'reason',
  // The upload names its part `file`; the request names the kept document `documentId`.
  file: 'document',
  documentId: 'document',
};

/**
 * The code the backend refused each field of the form with (Đ2a to Đ2c, Đ2h). Only a code the
 * form has a sentence for (`isDrawn`) is said under its field; any other refusal is said by the
 * form as a whole.
 */
export const readFieldRefusals = (
  error: unknown,
  isDrawn: (code: EApiErrorCode) => boolean,
): Partial<Record<TPayrollRequestField, EApiErrorCode>> => {
  const refusals: Partial<Record<TPayrollRequestField, EApiErrorCode>> = {};
  getFieldErrors(error).forEach(({ field, code }) => {
    const formField = FORM_FIELDS[field];
    if (formField && isDrawn(code)) refusals[formField] ??= code;
  });
  return refusals;
};

/** The code of a refusal the feature may have a sentence for; `null` for a failure of the call. */
export const readRefusalCode = (error: unknown): EApiErrorCode | null =>
  isApiError(error) ? error.code : null;

/** Đ2h: a bank document is a PDF or a photo, by the end of its name. */
export const isBankDocumentName = (fileName: string): boolean => {
  const extension = fileName.includes('.') ? (fileName.split('.').pop() ?? '') : '';
  return extension.toLowerCase() in BANK_DOCUMENT_TYPE_BY_EXTENSION;
};

/** What the file box offers: the endings a bank document may have. */
export const BANK_DOCUMENT_ACCEPT = Object.keys(BANK_DOCUMENT_TYPE_BY_EXTENSION)
  .map((extension) => `.${extension}`)
  .join(',');

/** The sentence of a warning in the `payrollRequest` namespace, and what it names. */
export const composeWarningText = ({
  code,
  mentions,
}: ISendWarning): { key: string; code: string; company: string } => {
  const [record, company] = mentions;
  // Đ2f, Đ2g: a sender who may not see the other record is told "một hồ sơ khác".
  return record && company
    ? { key: `warning.${code}`, code: record, company }
    : { key: `warning.${code}_HIDDEN`, code: '', company: '' };
};
