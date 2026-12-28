import { ECashSourceKind, ECatalogStatus } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { CashSourceAccountField } from './cash-source-account-field';
import { CashSourceAmountField } from './cash-source-amount-field';
import styles from './cash-source.module.css';
import { ReadOnlyField } from './read-only-field';

import type { ICashSourceFieldsProps } from '../types-form';

/**
 * "Loại tiền", "Tài khoản kế toán", "Người giữ quỹ" and the two amounts (Bảng 4.16 rows 8 to 12).
 * The accounts list every postable one, 111 and 112 first under "Gợi ý" (bước 2); the custodians
 * only the eligible users, the chief accountant filled in (QT-80). On "Sửa" the custodian is shown
 * only: changing it is its own request (luồng sửa bước 2).
 */
export const CashSourceMoneyFields = ({
  form,
  rules,
  errorOf,
  source,
  options,
  lists,
}: ICashSourceFieldsProps) => {
  const { t } = useTranslation('cashSource');
  const kind = useWatch({ control: form.control, name: 'kind' });
  const isLocked = rules.areConfirmedFieldsLocked || rules.isOnlyNameEditable;
  // Until the list is read, the one the source has: an edit shows what is saved.
  const saved = source ? [source.currencyCode] : [];
  const currencyCodes =
    lists.currencies.data
      ?.filter(({ status }) => status === ECatalogStatus.Active)
      .map(({ code }) => code) ?? saved;

  return (
    <>
      {isLocked ? (
        <ReadOnlyField
          id="cash-source-currency"
          label={t('field.currency')}
          value={source?.currencyCode ?? ''}
        />
      ) : (
        <Field data-invalid={Boolean(errorOf('currencyCode'))}>
          <FieldLabel className={styles.required} htmlFor="cash-source-currency">
            {t('field.currency')}
          </FieldLabel>
          <Select id="cash-source-currency" {...form.register('currencyCode')}>
            {currencyCodes.map((code) => (
              <SelectOption key={code} value={code}>
                {code}
              </SelectOption>
            ))}
          </Select>
          <FieldError>{errorOf('currencyCode')}</FieldError>
        </Field>
      )}
      {isLocked ? (
        <ReadOnlyField
          id="cash-source-account"
          label={t('field.account')}
          value={source ? t('accountLabel', source.account) : ''}
        />
      ) : (
        <CashSourceAccountField errorText={errorOf('accountId')} form={form} options={options} />
      )}
      {rules.isEdit ? (
        <ReadOnlyField
          id="cash-source-custodian"
          label={t('field.custodian')}
          value={source?.custodian.fullName ?? ''}
        />
      ) : (
        <Field data-invalid={Boolean(errorOf('custodianUserId'))}>
          <FieldLabel className={styles.required} htmlFor="cash-source-custodian">
            {t('field.custodian')}
          </FieldLabel>
          <Select id="cash-source-custodian" {...form.register('custodianUserId')}>
            <SelectOption value="">{t('form.noCustodian')}</SelectOption>
            {(options?.custodians ?? []).map(({ id, fullName }) => (
              <SelectOption key={id} value={id}>
                {fullName}
              </SelectOption>
            ))}
          </Select>
          <FieldError>{errorOf('custodianUserId')}</FieldError>
        </Field>
      )}
      <CashSourceAmountField
        errorText={errorOf('maxCashBalance')}
        form={form}
        hint={t('form.maxCashBalanceHint')}
        id="cash-source-max"
        isReadOnly={rules.isOnlyNameEditable}
        isRequired={kind === ECashSourceKind.Cash}
        label={t('field.maxCashBalance')}
        name="maxCashBalance"
      />
      <CashSourceAmountField
        errorText={errorOf('minBalance')}
        form={form}
        id="cash-source-min"
        isReadOnly={rules.isOnlyNameEditable}
        isRequired={false}
        label={t('field.minBalance')}
        name="minBalance"
      />
    </>
  );
};
