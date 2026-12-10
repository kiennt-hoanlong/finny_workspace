import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, Input } from '@mindra-ui';

import styles from './login-form.module.css';

import type { ComponentProps } from 'react';

export const PasswordInput = ({ id, ...props }: Omit<ComponentProps<'input'>, 'type'>) => {
  const { t } = useTranslation('common');
  const [isShown, setIsShown] = useState(false);

  return (
    <div className={styles.passwordRow}>
      <Input id={id} type={isShown ? 'text' : 'password'} {...props} />
      <Button
        aria-controls={id}
        aria-pressed={isShown}
        onClick={() => setIsShown((shown) => !shown)}
        type="button"
        variant="outline"
      >
        {isShown ? t('auth.hidePassword') : t('auth.showPassword')}
      </Button>
    </div>
  );
};
