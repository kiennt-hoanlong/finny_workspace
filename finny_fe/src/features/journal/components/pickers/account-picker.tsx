import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { cn, Lookup } from '@mindra-ui';

import { formatCodeAndName, keepEnterInOpenList } from './picker-lookup';
import styles from './picker.module.css';
import { useAccountOptions } from './use-account-options';

import type { IAccountListFilter, IAccountView, ICodedRef } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { ComponentProps, KeyboardEvent } from 'react';

import type { ILookupOption } from '@mindra-ui';

/** An account is typed by its number, unlike a name to search by. */
const ACCOUNT_NUMBER = /^\d+$/;

/** Why the list is empty: the chart could not be read, or it has nothing like what is typed. */
const getEmptyText = (t: TFunction<'journal'>, error: Error | null, typed: string): string => {
  if (error) return t(getErrorTextKey(error), { ns: 'common' });
  return ACCOUNT_NUMBER.test(typed)
    ? t('pickers.account.emptyNumber', { number: typed })
    : t('pickers.account.empty');
};

type TAccountPickerProps = Omit<
  ComponentProps<typeof Lookup>,
  | 'options'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'onQueryChange'
  | 'onOpenChange'
  | 'codeLabel'
  | 'nameLabel'
  | 'detailLabel'
  | 'emptyText'
  | 'isLoading'
  | 'loadingText'
  | 'filterOption'
  | 'rankOption'
  | 'formatSelected'
> & {
  /** Id of the account chosen, or `null`. */
  value: string | null;
  /** The account chosen as its holder has it: shown while the list is not read, or lacks it. */
  selected?: ICodedRef | null;
  /** `account`: the row chosen, for what it tracks; left out when the choice is taken away. */
  onValueChange: (id: string | null, account?: IAccountView) => void;
  /** Which accounts the list offers. Left out: every account in use. */
  filter?: IAccountListFilter;
  /** Emptying the field takes the choice away, as a filter needs. Off: the choice stays. */
  isClearable?: boolean;
};

/**
 * "Tài khoản" of the books, the balances and the entry form (Figma "Lookup"): typing the start of
 * a number or part of a name narrows the chart, and the field shows "331 · Phải trả cho người bán".
 * The label around it is the caller's: `id` with a `FieldLabel`, or `aria-label` in a table.
 */
export const AccountPicker = ({
  value,
  selected = null,
  onValueChange,
  filter,
  isClearable = false,
  className,
  onKeyDown,
  ...props
}: TAccountPickerProps) => {
  const { t } = useTranslation('journal');
  const { options, findAccount, isLoading, error } = useAccountOptions(filter);
  const [typed, setTyped] = useState('');
  const isListed = options.some((option) => option.value === selected?.id);
  const kept: ILookupOption[] =
    selected && !isListed ? [{ value: selected.id, code: selected.code, name: selected.name }] : [];

  const handleQueryChange = (text: string): void => {
    setTyped(text.trim());
    if (isClearable && text === '' && value !== null) onValueChange(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    keepEnterInOpenList(event);
    onKeyDown?.(event);
  };

  return (
    <Lookup
      className={cn(styles.picker, className)}
      codeLabel={t('pickers.account.code')}
      emptyText={getEmptyText(t, error, typed)}
      formatSelected={formatCodeAndName}
      isLoading={isLoading}
      loadingText={t('common:loading')}
      nameLabel={t('pickers.account.name')}
      onKeyDown={handleKeyDown}
      onQueryChange={handleQueryChange}
      onValueChange={(next) => onValueChange(next, findAccount(next))}
      options={[...kept, ...options]}
      value={value}
      {...props}
    />
  );
};
