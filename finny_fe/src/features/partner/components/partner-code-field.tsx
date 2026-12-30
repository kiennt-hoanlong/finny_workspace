import { PARTNER_CODE_MAX_LENGTH, PARTNER_TYPED_CODE_PATTERN } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';

import { PartnerTextField } from './partner-text-field';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerCodeFieldProps extends IPartnerFieldState {
  form: TPartnerFormApi;
  id: string;
  /** The code of a saved partner changes only through an approved code change (design 4.10). */
  isLocked?: boolean;
  /** The short form of design 4.4 says less in the box, and nothing under it. */
  isShort?: boolean;
}

/**
 * "Mã đối tác" (table 4.2, field 1). Left empty, the backend gives the next DT code when it saves
 * (QT-02). The box takes only the characters of a code as they are typed; a code pasted in is
 * checked for them on "Lưu". Either is checked there for being taken.
 */
export const PartnerCodeField = ({
  form,
  id,
  isLocked = false,
  isShort = false,
  isInvalid,
  error,
}: IPartnerCodeFieldProps) => {
  const { t } = useTranslation('partner');
  const codeBox = form.register('code');
  const placeholder = isShort ? t('quickAdd.codePlaceholder') : t('form.codePlaceholder');
  const hint = isLocked
    ? t('form.codeLockedHint')
    : t('form.codeHint', { max: PARTNER_CODE_MAX_LENGTH });

  return (
    <PartnerTextField
      autoComplete="off"
      disabled={isLocked}
      error={error}
      hint={isShort ? undefined : hint}
      id={id}
      isInvalid={isInvalid}
      label={t('field.code')}
      maxLength={PARTNER_CODE_MAX_LENGTH}
      placeholder={isLocked ? undefined : placeholder}
      {...codeBox}
      onChange={(event) => {
        filterTypedCode(event, PARTNER_TYPED_CODE_PATTERN);
        void codeBox.onChange(event);
      }}
    />
  );
};
