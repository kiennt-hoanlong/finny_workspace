import { EApiErrorCode, EPartnerKind, normalizePartnerCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { hasErrorCode, pickDrawnFieldErrors } from '@/lib';

import { toPartnerFormValues } from './format';
import { CODE_TAKEN, findMessageField, keepFirstStep } from './partner-form-errors';
import { editPartnerFormSchema, partnerFormSchema } from './schemas';

import type { IPartner } from '@finny/shared';
import type { FieldPath, Resolver } from 'react-hook-form';

import type { TDrawnFieldErrors } from '@/lib';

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
  groups: [],
  note: '',
  reason: '',
};

type TPartnerFormResolver = Resolver<TPartnerFormValues, unknown, TPartnerFormInput>;

/** Whether the backend said that a code, in its stored form, is taken. */
type TIsCodeTaken = (code: string) => boolean;

/** Checks the form step by step (UC 4.2 step 5): only the errors of the first step that fails. */
const stopAtFirstStep =
  (check: TPartnerFormResolver, isCodeTaken: TIsCodeTaken): TPartnerFormResolver =>
  async (values, context, options) => {
    const checked = await check(values, context, options);
    const errors = isCodeTaken(normalizePartnerCode(values.code))
      ? { code: { type: 'server', message: CODE_TAKEN }, ...checked.errors }
      : checked.errors;
    return Object.keys(errors).length === 0
      ? checked
      : { values: {}, errors: keepFirstStep(errors) };
  };

const NO_CODE_TAKEN: TIsCodeTaken = () => false;

interface IPartnerFormOptions {
  /** The partner to edit. Left out, the form adds a new one. */
  partner?: IPartner;
  /** An entry in the books names the partner: some changes take a reason (QT-26 a). */
  isInBooks?: boolean;
  /**
   * What the form of a new partner opens with, e.g. the name searched for (UC 4.4 bước 2). The
   * user typed none of it here, so closing the form does not ask about it.
   */
  preset?: Partial<TPartnerFormValues>;
  /** The code of a partner being edited is locked: only a new one is asked about. */
  isCodeTaken?: TIsCodeTaken;
}

/**
 * The partner form of design 4.2: empty for a new partner, but for its preset, or filled with the
 * one to edit. An individual's tax code and "Số giấy tờ" then come masked (QT-34 a), and may stay
 * so.
 */
export const usePartnerForm = ({
  partner,
  isInBooks = false,
  preset,
  isCodeTaken = NO_CODE_TAKEN,
}: IPartnerFormOptions) =>
  useForm<TPartnerFormValues, unknown, TPartnerFormInput>({
    resolver: stopAtFirstStep(
      zodResolver(partner ? editPartnerFormSchema(partner, isInBooks) : partnerFormSchema),
      isCodeTaken,
    ),
    defaultValues: partner ? toPartnerFormValues(partner) : { ...EMPTY_PARTNER_FORM, ...preset },
    // `submitPartnerForm` moves the focus: the first box registered need not be the one that says why.
    shouldFocusError: false,
  });

export type TPartnerFormApi = ReturnType<typeof usePartnerForm>;

/** "Lưu": hands over a valid form. Of a refused one, the box that says why takes the focus. */
export const submitPartnerForm = (
  form: TPartnerFormApi,
  onValid: (input: TPartnerFormInput) => void,
): void => {
  const submit = form.handleSubmit(onValid, (errors) => {
    const field = findMessageField(errors);
    if (field) form.setFocus(field);
  });
  void submit();
};

interface IPartnerFieldError {
  field: FieldPath<TPartnerFormValues>;
  /** I18n key with its namespace, as the schema gives its messages. */
  message: string;
}

/** Refusals of the backend about one box of the form (UC 4.2 5a, 5c, 5d; QT-06, 35), and its text. */
const PARTNER_FIELD_ERRORS: (IPartnerFieldError & { code: EApiErrorCode })[] = [
  { code: EApiErrorCode.PartnerCodeTaken, field: 'code', message: CODE_TAKEN },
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
  {
    code: EApiErrorCode.PartnerGroupUnavailable,
    field: 'groups',
    message: 'partner:form.error.groupUnavailable',
  },
];

/** The refusal of an edit whose reason the form did not ask for (UC 4.2 S3a). */
const REASON_ERRORS: TDrawnFieldErrors<'reason'> = {
  reason: { [EApiErrorCode.FieldRequired]: 'partner:reason.required' },
};

/** Whether the backend asks for "Lý do": an entry in the books names the partner after all. */
export const isPartnerReasonAsked = (error: unknown): boolean =>
  pickDrawnFieldErrors(error, REASON_ERRORS).length > 0;

const findPartnerFieldError = (error: unknown): IPartnerFieldError | undefined => {
  const [reason] = pickDrawnFieldErrors(error, REASON_ERRORS);
  return reason
    ? { field: reason.field, message: reason.key }
    : PARTNER_FIELD_ERRORS.find(({ code }) => hasErrorCode(error, code));
};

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
