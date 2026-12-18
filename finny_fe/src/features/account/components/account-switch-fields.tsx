import { ACCOUNT_TRACKING_FIELDS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Switch } from '@mindra-ui';

import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

import type { TAccountFormApi } from '../use-account-form';

interface IAccountSwitchFieldsProps<TOutput> {
  form: TAccountFormApi<TOutput>;
  parent: IAccountView | undefined;
  /** "Sửa" of a locked account: unlocking needs a regulation (3a, story of regulations). */
  isLockKept: boolean;
}

/**
 * Bảng 4.2 rows 11 to 19. A dimension the parent tracks shows on and cannot be turned off
 * (QT-08), nor can a lock already set: such a switch is not a field of the form, which keeps the
 * value it started with.
 */
export const AccountSwitchFields = <TOutput,>({
  form,
  parent,
  isLockKept,
}: IAccountSwitchFieldsProps<TOutput>) => {
  const { t } = useTranslation('account');

  return (
    <>
      <fieldset className={cn(styles.switches, styles.wide)}>
        <legend>{t('field.tracking')}</legend>
        {ACCOUNT_TRACKING_FIELDS.map((field) => (
          <label key={field} className={styles.check}>
            {parent?.[field] === true ? (
              <Switch checked disabled readOnly />
            ) : (
              <Switch {...form.register(field)} />
            )}
            {t(`tracking.${field}`)}
          </label>
        ))}
        <p className={cn(styles.muted, styles.wide, 'mindra-text-xs-regular')}>
          {t('field.trackingInherited')}
        </p>
      </fieldset>
      <label className={styles.check}>
        <Switch {...form.register('isForeignMonetaryItem')} />
        {t('field.isForeignMonetaryItem')}
      </label>
      <label className={styles.check}>
        {isLockKept ? (
          <Switch checked disabled readOnly />
        ) : (
          <Switch {...form.register('postingLocked')} />
        )}
        {t('field.postingLocked')}
      </label>
    </>
  );
};
