import { normalizePartnerCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { findMessageField } from './partner-form-errors';

import type { IPartnerFieldState, TPartnerFormField } from './partner-form-errors';
import type { TPartnerFormApi } from './use-partner-form';

/**
 * What each box of the partner form shows of the last check: every wrong one is marked, and the
 * first alone says why (BA-Q-085). The messages of the schema are i18n keys, some of which name a
 * limit (`max`) or the code taken.
 */
export const usePartnerFieldState = (form: TPartnerFormApi) => {
  const { t } = useTranslation(['partner', 'common']);
  const { errors } = form.formState;
  const messageField = findMessageField(errors);

  return (name: TPartnerFormField, max?: number): IPartnerFieldState => {
    const message = name === messageField ? errors[name]?.message : undefined;
    return {
      isInvalid: Boolean(errors[name]),
      error: message
        ? t(message, { max, code: normalizePartnerCode(form.getValues('code')) })
        : undefined,
    };
  };
};
