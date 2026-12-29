import { ACCOUNT_TRACKING_FIELDS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Switch } from '@mindra-ui';

import { isCashGroupCode } from '../account-view';
import { AccountUnlockField } from './account-unlock-field';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

import type { TAccountFormApi } from '../use-account-form';

interface IAccountSwitchFieldsProps<TOutput> {
  form: TAccountFormApi<TOutput>;
  parent: IAccountView | undefined;
  /** "Sửa" of an account locked when the form opened: lifting the lock needs a regulation (3a). */
  isLockKept: boolean;
}

/**
 * Bảng 4.2 rows 11 to 19. A dimension the parent tracks shows on and cannot be turned off
 * (QT-08); "Nguồn tiền" shows in the cash groups only (row 17). Turning off a lock already set shows
 * the regulation it rests on (QT-11 c).
 */
export const AccountSwitchFields = <TOutput,>({
  form,
  parent,
  isLockKept,
}: IAccountSwitchFieldsProps<TOutput>) => {
  const { t } = useTranslation('account');
  const isUnlocking = isLockKept && !form.watch('postingLocked');
  const isCash = isCashGroupCode(parent?.code ?? form.getValues('code'));
  const fields = ACCOUNT_TRACKING_FIELDS.filter(
    (field) => isCash || field !== 'requiresCashSource',
  );

  return (
    <>
      <fieldset className={cn(styles.switches, styles.wide)}>
        <legend>{t('field.tracking')}</legend>
        {fields.map((field) => (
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
        <Switch
          {...form.register('postingLocked', {
            // The regulation is asked for afresh each time the lock is lifted.
            onChange: () => form.clearErrors('unlockRegulationId'),
          })}
        />
        {t('field.postingLocked')}
      </label>
      {isUnlocking ? <AccountUnlockField form={form} /> : null}
    </>
  );
};
