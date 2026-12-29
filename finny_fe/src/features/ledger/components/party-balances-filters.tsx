import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { AccountPicker } from '@/features/journal';
import { cn, Field, FieldError, FieldLabel } from '@mindra-ui';

import { CurrencySelect, PeriodRangeSelects } from './balance-filter-fields';
import styles from './balances.module.css';
import { BooksVersionField } from './books-version-field';

import type { EBooksVersion, IAccountingOverviewPeriod } from '@finny/shared';

import type { IPeriodRange } from '../search-params';

export interface IPartyBalancesPatch {
  version?: EBooksVersion;
  account?: string | null;
  fromPeriod?: string;
  toPeriod?: string;
}

interface IPartyBalancesFiltersProps {
  periods: readonly IAccountingOverviewPeriod[];
  range: IPeriodRange;
  version: EBooksVersion;
  accountId: string | null;
  /** UC 4.8, 5b: why the chosen account has no table. */
  accountError?: string;
  onChange: (patch: IPartyBalancesPatch) => void;
}

/**
 * The filter row of "Số dư theo đối tượng" (Figma 745:26368): the version of the books, the
 * account, the two periods and the currency, each under its label. Emptying the account takes the
 * table away.
 */
export const PartyBalancesFilters = ({
  periods,
  range,
  version,
  accountId,
  accountError,
  onChange,
}: IPartyBalancesFiltersProps) => {
  const { t } = useTranslation('ledger');
  const accountFieldId = useId();
  const accountErrorId = useId();

  return (
    <div className={cn(styles.filters, styles.labelledFilters)}>
      <BooksVersionField
        className={cn(styles.field, styles.versionField)}
        onVersionChange={(chosen) => onChange({ version: chosen })}
        version={version}
      />
      <Field className={cn(styles.field, styles.accountField)}>
        <FieldLabel htmlFor={accountFieldId}>{t('filter.account')}</FieldLabel>
        <AccountPicker
          isClearable
          aria-describedby={accountError ? accountErrorId : undefined}
          aria-invalid={accountError ? true : undefined}
          id={accountFieldId}
          onValueChange={(id) => onChange({ account: id })}
          placeholder={t('filter.chooseAccount')}
          value={accountId}
        />
        <FieldError id={accountErrorId}>{accountError}</FieldError>
      </Field>
      <PeriodRangeSelects onChange={onChange} periods={periods} range={range} />
      <CurrencySelect />
    </div>
  );
};
