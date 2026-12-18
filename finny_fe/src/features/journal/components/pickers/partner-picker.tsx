import { PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { cn, Lookup } from '@mindra-ui';

import { formatCodeAndName, keepEnterInOpenList } from './picker-lookup';
import styles from './picker.module.css';
import { usePartnerOptions } from './use-partner-options';

import type { ICodedRef, IPartnerListItem } from '@finny/shared';
import type { ComponentProps, KeyboardEvent } from 'react';

type TPartnerPickerProps = Omit<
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
  /** Id of the partner chosen, or `null`. */
  value: string | null;
  /** `partner`: the row chosen, as the list had it; left out when the choice is taken away. */
  onValueChange: (id: string | null, partner?: IPartnerListItem) => void;
  /**
   * The partner of `value` when the caller already has it, such as the partner of a saved line.
   * Without it the picker reads the partner by its id to show its code and name.
   */
  selected?: ICodedRef | null;
  /** Only partners "Đang dùng", as a new line takes (FIN-03 QT-11). Off: stopped ones too. */
  isActiveOnly?: boolean;
  /** Emptying the field takes the choice away, as a filter needs. Off: the choice stays. */
  isClearable?: boolean;
};

/**
 * "Đối tác" of the books, the balances and the entry form (Figma "Lookup"). The directory is
 * searched by the server on a code, a name, a short name, an alias or a tax code; merged partners
 * are not offered. The field shows "DT00150 · Công ty Sông Hồng". The label around it is the
 * caller's: `id` with a `FieldLabel`, or `aria-label` in a table.
 */
export const PartnerPicker = ({
  value,
  onValueChange,
  selected = null,
  isActiveOnly = false,
  isClearable = false,
  className,
  onKeyDown,
  ...props
}: TPartnerPickerProps) => {
  const { t } = useTranslation('journal');
  const partners = usePartnerOptions({ value, selected, isActiveOnly });

  const handleQueryChange = (text: string): void => {
    partners.setText(text);
    if (isClearable && text === '' && value !== null) onValueChange(null);
  };

  const handleValueChange = (next: string | null): void => {
    const partner = partners.take(next);
    if (partner && partner.id !== value) onValueChange(partner.id, partner);
  };

  const handleOpenChange = (isOpen: boolean): void => {
    // The lookup dropped what was typed. The search drops it too, so the list opens again on
    // every partner, not on a search the field no longer shows.
    if (!isOpen) partners.setText('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    keepEnterInOpenList(event);
    onKeyDown?.(event);
  };

  return (
    <Lookup
      className={cn(styles.picker, styles.partner, className)}
      codeLabel={t('pickers.partner.code')}
      filterOption={partners.isListed}
      formatSelected={formatCodeAndName}
      isLoading={partners.isLoading}
      loadingText={t('common:loading')}
      maxLength={PARTNER_SEARCH_MAX_LENGTH}
      nameLabel={t('pickers.partner.name')}
      onKeyDown={handleKeyDown}
      onOpenChange={handleOpenChange}
      onQueryChange={handleQueryChange}
      onValueChange={handleValueChange}
      options={partners.options}
      value={value}
      emptyText={
        partners.error
          ? t(getErrorTextKey(partners.error), { ns: 'common' })
          : t('pickers.partner.empty')
      }
      {...props}
    />
  );
};
