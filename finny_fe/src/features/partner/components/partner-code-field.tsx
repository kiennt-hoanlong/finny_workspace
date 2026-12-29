import { PARTNER_CODE_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PartnerTextField } from './partner-text-field';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerCodeFieldProps extends IPartnerFieldState {
  form: TPartnerFormApi;
  id: string;
  /** The code of a saved partner changes only through an approved code change (design 4.10). */
  isLocked?: boolean;
  /** The line under the box, which the short form of design 4.4 leaves out. */
  hasHint?: boolean;
}

/**
 * "Mã đối tác" (table 4.2, field 1). Left empty, the backend gives the next DT code when it saves
 * (QT-02); a code typed, e.g. the one used in MISA, is checked for its characters and for being
 * taken.
 */
export const PartnerCodeField = ({
  form,
  id,
  isLocked = false,
  hasHint = true,
  isInvalid,
  error,
}: IPartnerCodeFieldProps) => {
  const { t } = useTranslation('partner');
  const hint = isLocked
    ? t('form.codeLockedHint')
    : t('form.codeHint', { max: PARTNER_CODE_MAX_LENGTH });

  return (
    <PartnerTextField
      autoComplete="off"
      disabled={isLocked}
      error={error}
      hint={hasHint ? hint : undefined}
      id={id}
      isInvalid={isInvalid}
      label={t('field.code')}
      maxLength={PARTNER_CODE_MAX_LENGTH}
      placeholder={isLocked ? undefined : t('form.codePlaceholder')}
      {...form.register('code')}
    />
  );
};
