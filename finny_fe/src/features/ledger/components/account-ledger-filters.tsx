import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { AccountPicker, PartnerPicker } from '@/features/journal';
import { BookSearchInput } from '@/features/journal-book';
import { cn, Field, FieldLabel } from '@mindra-ui';

import { PARTNER_CODE_MODES } from '../search-params';
import styles from './account-ledger.module.css';
import { FilterSelect } from './balance-filter-fields';
import { BooksVersionField } from './books-version-field';
import { CashSourceFilter } from './cash-source-filter';
import { LedgerDayFields } from './ledger-day-fields';

import type { EBooksVersion, ICodedRef, ILedgerDayRange } from '@finny/shared';

import type { TAccountLedgerKind } from '../ledger-trace';
import type { TPartnerCodeMode, TPartnerScope } from '../search-params';

/** A change of the filters. Every change forgets the row a trace brought out. */
export interface IAccountLedgerPatch {
  q?: string | null;
  version?: EBooksVersion;
  account?: string | null;
  partner?: string | null;
  partnerCode?: TPartnerCodeMode;
  partnerScope?: TPartnerScope;
  cashSource?: string | null;
  from?: string;
  to?: string;
  line?: null;
}

interface IAccountLedgerFiltersProps {
  kind: TAccountLedgerKind;
  q: string;
  version: EBooksVersion;
  accountId: string | null;
  partnerId: string | null;
  /** The partner of the ledger on screen, so the field shows it without asking again. */
  partner: ICodedRef | null;
  partnerCode: TPartnerCodeMode;
  partnerScope: TPartnerScope;
  cashSourceId: string | null;
  /** The cash source of the ledger on screen, one out of use too. */
  cashSource: ICodedRef | null;
  isLoading: boolean;
  days: ILedgerDayRange;
  onChange: (patch: IAccountLedgerPatch) => void;
}

/**
 * The filter row of a ledger (design 4.7 "Sổ cái không phát sinh", 4.9-03): the search, then the
 * labelled fields, the version of the books first. "Sổ chi tiết" adds the partner, with "Theo mã
 * gốc" in its list (UC 4.7, 4d), and which of its codes the rows show, then the cash source. A cash
 * source has one account: another account forgets it.
 */
export const AccountLedgerFilters = ({
  kind,
  q,
  version,
  accountId,
  partnerId,
  partner,
  partnerCode,
  partnerScope,
  cashSourceId,
  cashSource,
  isLoading,
  days,
  onChange,
}: IAccountLedgerFiltersProps) => {
  const { t } = useTranslation('ledger');
  const accountFieldId = useId();
  const partnerFieldId = useId();
  const change = (patch: IAccountLedgerPatch): void => onChange({ ...patch, line: null });

  return (
    <div className={cn(styles.filters, kind === 'sub' && styles.subFilters)}>
      <BookSearchInput
        className={styles.search}
        label={t('filter.search')}
        onSearch={(text) => change({ q: text || null })}
        value={q}
      />
      <BooksVersionField
        className={styles.version}
        onVersionChange={(chosen) => change({ version: chosen })}
        version={version}
      />
      <Field className={styles.account}>
        <FieldLabel htmlFor={accountFieldId}>{t('filter.account')}</FieldLabel>
        <AccountPicker
          isClearable
          id={accountFieldId}
          onValueChange={(id) => change({ account: id, cashSource: null })}
          placeholder={t('filter.chooseAccount')}
          value={accountId}
        />
      </Field>
      {kind === 'sub' ? (
        <>
          <Field className={styles.partner}>
            <FieldLabel htmlFor={partnerFieldId}>{t('filter.partner')}</FieldLabel>
            <PartnerPicker
              isClearable
              id={partnerFieldId}
              onValueChange={(id) => change({ partner: id })}
              placeholder={t('filter.choosePartner')}
              selected={partner}
              value={partnerId}
              originalCode={{
                isOn: partnerScope === 'original',
                onChange: (isOn) => change({ partnerScope: isOn ? 'original' : 'kept' }),
              }}
            />
          </Field>
          <FilterSelect
            className={styles.codeMode}
            label={t('filter.partnerCode')}
            value={partnerCode}
            onChange={(value) =>
              change({ partnerCode: PARTNER_CODE_MODES.find((mode) => mode === value) })
            }
            options={PARTNER_CODE_MODES.map((mode) => ({
              value: mode,
              text: t(`filter.partnerCodeMode.${mode}`),
            }))}
          />
          <CashSourceFilter
            className={styles.cashSource}
            isLoading={isLoading}
            onChange={(id) => change({ cashSource: id })}
            selected={cashSource}
            value={cashSourceId}
          />
        </>
      ) : null}
      <LedgerDayFields days={days} onChange={(next) => change(next)} />
    </div>
  );
};
