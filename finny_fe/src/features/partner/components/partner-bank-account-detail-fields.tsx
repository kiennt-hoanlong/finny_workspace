import {
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import styles from './partner-bank-account-dialog.module.css';
import { PartnerCheckField } from './partner-check-field';
import { PartnerTextField } from './partner-text-field';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface IPartnerBankAccountDetailFieldsProps {
  /** Prefix of the field ids, unique to the dialog. */
  id: string;
  holder: UseFormRegisterReturn<'accountHolder'>;
  /** Translated message of what is wrong with the holder. */
  holderError?: string;
  branch: UseFormRegisterReturn<'branch'>;
  branchError?: string;
  isDefault: UseFormRegisterReturn<'isDefault'>;
  /**
   * Why "Mặc định" cannot change, if it cannot (QT-07): an inactive account cannot be the default,
   * and the partner's first account is the default anyway. The box is locked and its hint says why.
   */
  defaultLock?: 'inactive' | 'first';
}

const DEFAULT_HINT_KEYS = {
  none: 'bank.isDefaultHint',
  inactive: 'bank.isDefaultInactiveHint',
  first: 'bank.isDefaultFirstHint',
} as const;

/**
 * The fields of an account that still change once it is saved (design 4.5): the holder, the
 * branch and "Mặc định" with what ticking it does.
 */
export const PartnerBankAccountDetailFields = ({
  id,
  holder,
  holderError,
  branch,
  branchError,
  isDefault,
  defaultLock,
}: IPartnerBankAccountDetailFieldsProps) => {
  const { t } = useTranslation('partner');
  const defaultId = `${id}-default`;
  const defaultHintId = `${defaultId}-hint`;
  const defaultHint = t(DEFAULT_HINT_KEYS[defaultLock ?? 'none']);

  return (
    <>
      <PartnerTextField
        isRequired
        autoComplete="off"
        error={holderError}
        id={`${id}-holder`}
        label={t('bank.column.accountHolder')}
        maxLength={PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH}
        {...holder}
      />
      <PartnerTextField
        error={branchError}
        id={`${id}-branch`}
        label={t('bank.column.branch')}
        maxLength={PARTNER_BANK_BRANCH_MAX_LENGTH}
        {...branch}
      />
      <div className={styles.check}>
        <PartnerCheckField
          aria-describedby={defaultHintId}
          disabled={defaultLock !== undefined}
          id={defaultId}
          label={t('bank.isDefault')}
          {...isDefault}
        />
        <p className={cn(styles.checkHint, 'mindra-text-xs-regular')} id={defaultHintId}>
          {defaultHint}
        </p>
      </div>
    </>
  );
};
