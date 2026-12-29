import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { readFieldMessages } from '../format';

import type { FieldErrors } from 'react-hook-form';

import type { TRehireFormValues } from '../schemas';

const CITIZEN_ID_REQUIRED = `error.${EApiErrorCode.FieldRequired}`;

/** The sentence under each box of "Làm việc lại": what the form sees itself, then the backend's. */
export const useRehireErrors = (own: FieldErrors<TRehireFormValues>, saveError: unknown) => {
  const { t } = useTranslation('employee');
  const messages = readFieldMessages(saveError);
  const messageOf = (field: string, label: string): string | null => {
    const found = messages.find((message) => message.field === field);
    return found ? t(found.key, { label, mention: found.mentions.join(', ') }) : null;
  };
  // MSG-CHUNG-16, told by the form; any other sentence is the backend's.
  const dateError = own.date?.message
    ? t(own.date.message, { field: t('rehire.date') })
    : messageOf('date', t('rehire.date'));
  const composeCitizenError = (): string | null => {
    const ownError = own.citizenId?.message;
    // L1c: an erased number is asked for with its own sentence.
    const isMissing =
      ownError === CITIZEN_ID_REQUIRED ||
      messages.some(({ field, key }) => field === 'citizenId' && key === CITIZEN_ID_REQUIRED);
    if (isMissing) return t('rehire.citizenIdErased');
    const label = t('rehire.citizenId');
    return ownError ? t(ownError, { label }) : messageOf('citizenId', label);
  };
  return { dateError, citizenError: composeCitizenError(), hasFieldErrors: messages.length > 0 };
};
