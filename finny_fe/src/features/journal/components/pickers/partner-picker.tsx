import { PARTNER_NAME_MAX_LENGTH, PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { cn, Lookup } from '@mindra-ui';

import { formatCodeAndName, keepEnterInOpenList } from './picker-lookup';
import styles from './picker.module.css';
import { usePartnerOptions } from './use-partner-options';

import type { ICodedRef, IPartnerListItem } from '@finny/shared';
import type { ComponentProps, KeyboardEvent } from 'react';

import type { ILookupOption } from '@mindra-ui';

/** The values of "Theo mã gốc" and "+ Thêm đối tác" among the partners, whose values are ids. */
const ORIGINAL_CODE_OPTION = 'original-code';
const ADD_OPTION = 'add';
/** Before "Theo mã gốc" while it is on, in the column of the codes. */
const ON_MARK = '✓';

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
  /**
   * Adds "Theo mã gốc (không quy về đối tác giữ lại)" at the end of the list (FIN-13 UC 4.7, 4d);
   * taking it turns it on or off and leaves the partner chosen. While it is on the list offers the
   * merged partners themselves. Left out: no such row.
   */
  originalCode?: { isOn: boolean; onChange: (isOn: boolean) => void };
  /**
   * Shows "+ Thêm đối tác "Cty Minh An"" where a search finds no partner (FIN-03 UC 4.4); taking it
   * hands over the text typed and leaves the partner chosen. Only for a user who may add partners.
   * Left out: the list says that nothing matches.
   */
  onAdd?: (typedName: string) => void;
};

/**
 * "Đối tác" of the books, the balances and the entry form (Figma "Lookup"). The directory is
 * searched by the server on a code, a name, a short name, an alias or a tax code, and on the codes
 * a partner had before, which its row then says. Merged partners are not offered, unless
 * `originalCode` is on. The field shows "DT00150 · Công ty Sông Hồng". The label around it is the
 * caller's: `id` with a `FieldLabel`, or `aria-label` in a table.
 */
export const PartnerPicker = ({
  value,
  onValueChange,
  selected = null,
  isActiveOnly = false,
  isClearable = false,
  originalCode,
  onAdd,
  className,
  onKeyDown,
  ...props
}: TPartnerPickerProps) => {
  const { t } = useTranslation('journal');
  const partners = usePartnerOptions({
    value,
    selected,
    isActiveOnly,
    isMergedOnly: originalCode?.isOn ?? false,
  });
  // Not while it would be the only row under a search: Enter would take it for a mistyped code.
  const originalCodeOptions: ILookupOption[] =
    originalCode && !partners.isLoading && !partners.isWithoutMatch
      ? [
          {
            value: ORIGINAL_CODE_OPTION,
            code: originalCode.isOn ? ON_MARK : '',
            name: t('pickers.partner.originalCode'),
          },
        ]
      : [];
  const { unmatched } = partners;
  const addOptions: ILookupOption[] =
    onAdd && unmatched !== null
      ? [
          {
            value: ADD_OPTION,
            code: '',
            name: [
              t('pickers.partner.add', { name: unmatched }),
              t('pickers.partner.addHint'),
            ].join('\n'),
          },
        ]
      : [];

  const handleQueryChange = (text: string): void => {
    partners.setText(text);
    if (isClearable && text === '' && value !== null) onValueChange(null);
  };

  const handleValueChange = (next: string | null): void => {
    if (originalCode && next === ORIGINAL_CODE_OPTION) {
      originalCode.onChange(!originalCode.isOn);
      return;
    }
    if (onAdd && unmatched !== null && next === ADD_OPTION) {
      onAdd(unmatched);
      return;
    }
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
      codeLabel={t('pickers.partner.code')}
      formatSelected={formatCodeAndName}
      isLoading={partners.isLoading}
      loadingText={t('common:loading')}
      // What is typed may become the name of a partner; the search sends as much as it takes.
      maxLength={onAdd ? PARTNER_NAME_MAX_LENGTH : PARTNER_SEARCH_MAX_LENGTH}
      nameLabel={t('pickers.partner.name')}
      onKeyDown={handleKeyDown}
      onOpenChange={handleOpenChange}
      onQueryChange={handleQueryChange}
      onValueChange={handleValueChange}
      options={[...partners.options, ...originalCodeOptions, ...addOptions]}
      value={value}
      className={cn(
        styles.picker,
        styles.partner,
        addOptions.length > 0 && styles.adding,
        className,
      )}
      emptyText={
        partners.error
          ? t(getErrorTextKey(partners.error), { ns: 'common' })
          : t('pickers.partner.empty')
      }
      filterOption={(option, query) =>
        [ORIGINAL_CODE_OPTION, ADD_OPTION].includes(option.value) ||
        partners.isListed(option, query)
      }
      {...props}
    />
  );
};
