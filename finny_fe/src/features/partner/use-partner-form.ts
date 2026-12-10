import { EPartnerKind } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { toPartnerFormValues } from './format';
import { editPartnerFormSchema, partnerFormSchema } from './schemas';

import type { IPartner } from '@finny/shared';

import type { TPartnerFormInput, TPartnerFormValues } from './schemas';

/**
 * A new partner is an organization, every other box empty. The credit days stay empty too: table
 * 4.2 gives them no default, and an empty box means the partner sets no term (QT-09).
 */
const EMPTY_PARTNER_FORM: TPartnerFormValues = {
  code: '',
  name: '',
  shortName: '',
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: false,
  taxCode: '',
  address: '',
  phone: '',
  email: '',
  contactName: '',
  receivableCreditDays: '',
  payableCreditDays: '',
};

/**
 * The partner form of design 4.2: empty for a new partner, or filled with the one to edit. An
 * individual's tax code then comes masked (QT-34 a), and may stay so.
 */
export const usePartnerForm = (partner?: IPartner) =>
  useForm<TPartnerFormValues, unknown, TPartnerFormInput>({
    resolver: zodResolver(partner ? editPartnerFormSchema(partner) : partnerFormSchema),
    defaultValues: partner ? toPartnerFormValues(partner) : EMPTY_PARTNER_FORM,
  });

export type TPartnerFormApi = ReturnType<typeof usePartnerForm>;
