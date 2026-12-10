import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, LimitedInput } from '@mindra-ui';

import type { ComponentProps } from 'react';

interface IPasswordInputProps extends Omit<ComponentProps<'input'>, 'type'> {
  maxLength: number;
  /** The label of the box, as the note of a cut paste names it (NFR 8). */
  fieldName: string;
}

export const PasswordInput = ({ id, fieldName, maxLength, ...props }: IPasswordInputProps) => {
  const { t } = useTranslation('common');
  const [isShown, setIsShown] = useState(false);

  return (
    <LimitedInput
      cutNote={t('input.cut', { field: fieldName, max: maxLength })}
      id={id}
      maxLength={maxLength}
      type={isShown ? 'text' : 'password'}
      suffix={
        <Button
          aria-controls={id}
          aria-pressed={isShown}
          onClick={() => setIsShown((shown) => !shown)}
          type="button"
          variant="outline"
        >
          {isShown ? t('auth.hidePassword') : t('auth.showPassword')}
        </Button>
      }
      {...props}
    />
  );
};
