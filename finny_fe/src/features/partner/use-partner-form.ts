import { EApiErrorCode, EPartnerKind } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { hasErrorCode } from '@/lib';

import { toPartnerFormValues } from './format';
import { editPartnerFormSchema, partnerFormSchema } from './schemas';

import type { IPartner } from '@finny/shared';
import type { FieldPath } from 'react-hook-form';

import type { TPartnerFormInput, TPartnerFormValues } from './schemas';

/**
 * A new partner is an organization in Vietnam, every other box empty. The credit days stay empty
 * too: table 4.2 gives them no default, and an empty box means the partner sets no term (QT-09).
 */
const EMPTY_PARTNER_FORM: TPartnerFormValues = {
  code: '',
  name: '',
  shortName: '',
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: false,
  isForeign: false,
  taxCode: '',
  identityNo: '',
  isInternal: false,
  internalCompanyId: '',
  savedInternalCompany: null,
  address: '',
  phone: '',
  email: '',
  contactName: '',
  receivableCreditDays: '',
  payableCreditDays: '',
};

/**
 * The partner form of design 4.2: empty for a new partner, or filled with the one to edit. An
 * individual's tax code and "Số giấy tờ" then come masked (QT-34 a), and may stay so.
 */
export const usePartnerForm = (partner?: IPartner) =>
  useForm<TPartnerFormValues, unknown, TPartnerFormInput>({
    resolver: zodResolver(partner ? editPartnerFormSchema(partner) : partnerFormSchema),
    defaultValues: partner ? toPartnerFormValues(partner) : EMPTY_PARTNER_FORM,
  });

export type TPartnerFormApi = ReturnType<typeof usePartnerForm>;

interface IPartnerFieldError {
  code: EApiErrorCode;
  field: FieldPath<TPartnerFormValues>;
  /** I18n key with its namespace, as the schema gives its messages. */
  message: string;
}

/** Refusals of the backend about one box of the form (UC 4.2 5a, 5c, 5d; QT-06), and its text. */
const PARTNER_FIELD_ERRORS: IPartnerFieldError[] = [
  { code: EApiErrorCode.PartnerCodeTaken, field: 'code', message: 'partner:form.error.codeTaken' },
  {
    code: EApiErrorCode.PartnerTaxCodeRequired,
    field: 'taxCode',
    message: 'partner:form.error.taxCodeRequired',
  },
  {
    code: EApiErrorCode.PartnerTaxCodeInvalid,
    field: 'taxCode',
    message: 'partner:form.error.taxCodeFormat',
  },
  {
    code: EApiErrorCode.PartnerCompanyUnavailable,
    field: 'internalCompanyId',
    message: 'partner:form.error.companyUnavailable',
  },
];

const findPartnerFieldError = (error: unknown): IPartnerFieldError | undefined =>
  PARTNER_FIELD_ERRORS.find(({ code }) => hasErrorCode(error, code));

/** Whether the backend refused one box of the form: the box says it, not a failed save. */
export const isPartnerFieldError = (error: unknown): boolean =>
  findPartnerFieldError(error) !== undefined;

/**
 * Puts a refusal of the backend at the box it is about, which takes the focus, as the form's own
 * checks do. `false`: the error is about no box.
 */
export const setPartnerServerError = (form: TPartnerFormApi, error: unknown): boolean => {
  const fieldError = findPartnerFieldError(error);
  if (!fieldError) return false;
  form.setError(
    fieldError.field,
    { type: 'server', message: fieldError.message },
    { shouldFocus: true },
  );
  return true;
};
