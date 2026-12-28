import { useEffect, useId, useRef, useState } from 'react';

import { useAnchoredPosition, useControllableState } from '../../hooks';
import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import groupStyles from '../input/input-group.module.css';
import { LookupMenu } from './lookup-menu';
import { getNextActiveIndex, getVisibleOptions } from './lookup-view';

import type { ComponentProps, KeyboardEvent, MouseEvent, ReactNode } from 'react';

import type { TPopupAlign } from '../../utils';
import type { ILookupOption, TLookupFilter, TLookupRank } from './lookup-view';

type TLookupProps = Omit<
  ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'role' | 'type'
> & {
  options: ILookupOption[];
  /** `value` of the selected option, or null. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null, option?: ILookupOption) => void;
  /** Column headers of the menu, e.g. "Mã" and "Tên". */
  codeLabel: string;
  nameLabel: string;
  /** Header of a third column, between the code and the name, filled from `option.detail`. */
  detailLabel?: string;
  emptyText: ReactNode;
  /** Set while the caller loads options for the typed query (server search). */
  isLoading?: boolean;
  loadingText?: ReactNode;
  onQueryChange?: (query: string) => void;
  /** Defaults to: code starts with the query, or name contains it (accents ignored). */
  filterOption?: TLookupFilter;
  /** Orders the matches of the typed query, e.g. an exact code before a word of a name. */
  rankOption?: TLookupRank;
  /**
   * What the field shows of the selected option while its list is closed, e.g. "331 · Phải trả cho
   * người bán"; its code by default. With the list open the field shows the code: what is typed
   * goes over a code, not over a sentence.
   */
  formatSelected?: (option: ILookupOption) => string;
  /**
   * Told each time the list opens, and each time it closes: a pick, Escape, a press on the ▾, the
   * focus leaving. Closing drops what was typed, so a caller that searches the server drops it too.
   */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * Set (to '' when there is none) for a field that also takes a text of its own: what is typed is
   * kept when the list closes instead of dropped. A row or a text, never both: typing lets go of
   * the row picked, picking a row empties the text.
   */
  typedText?: string;
  /** Told the text at each change of the field, and '' once a row is picked. */
  onTypedTextChange?: (text: string) => void;
  /** Edge of the field the menu lines up with (Figma Align): `start` (default) or `end`. */
  align?: TPopupAlign;
};

/**
 * Figma "Lookup": pick a code (account, partner, warehouse…) by typing or with the keyboard.
 * WAI-ARIA combobox: the focus stays in the field, rows are announced through
 * aria-activedescendant.
 */
export const Lookup = ({
  options,
  value,
  defaultValue = null,
  onValueChange,
  codeLabel,
  nameLabel,
  detailLabel,
  emptyText,
  isLoading = false,
  loadingText,
  onQueryChange,
  filterOption,
  rankOption,
  formatSelected,
  onOpenChange,
  typedText,
  onTypedTextChange,
  align = 'start',
  className,
  onBlur,
  onClick,
  onKeyDown,
  ...props
}: TLookupProps) => {
  const listboxId = useId();
  const [current, setCurrent] = useControllableState({ value, defaultValue });
  const [query, setQuery] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const fieldRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useAnchoredPosition({ isOpen, anchorRef: fieldRef, popupRef: menuRef, side: 'bottom', align });

  const selected = options.find((option) => option.value === current);
  const getSelectedText = (option: ILookupOption): string =>
    isOpen || !formatSelected ? option.code : formatSelected(option);
  const takesText = typedText !== undefined;
  // With a row picked the text is not shown, so it filters nothing either.
  const keptText = takesText && current === null ? typedText : '';
  const visible = getVisibleOptions(options, query ?? keptText, filterOption, rankOption);
  const getOptionId = (index: number) => `${listboxId}-option-${index}`;
  const activeOption = isOpen ? visible[activeIndex] : undefined;

  useEffect(() => {
    if (isOpen)
      document.getElementById(getOptionId(activeIndex))?.scrollIntoView({ block: 'nearest' });
  });

  const setOpen = (next: boolean) => {
    setIsOpen(next);
    if (next !== isOpen) onOpenChange?.(next);
  };

  const close = () => {
    setOpen(false);
    setQuery(null);
  };

  const open = () => {
    const selectedIndex = visible.findIndex((option) => option.value === current);
    setActiveIndex(Math.max(selectedIndex, 0));
    setOpen(true);
  };

  const select = (option: ILookupOption) => {
    setCurrent(option.value);
    onValueChange?.(option.value, option);
    if (takesText) onTypedTextChange?.('');
    close();
  };

  const keepText = (text: string) => {
    if (current !== null) {
      setCurrent(null);
      onValueChange?.(null);
    }
    onTypedTextChange?.(text);
  };

  // A press on the field around the text box (its edge, the ▾) works as on a Select: the text box
  // takes the focus and the list opens or closes. A press in the list keeps the focus in the field
  // and leaves the choice to the rows.
  const handleFieldMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const input = event.currentTarget.querySelector('input');
    if (event.button !== 0 || !input || input.disabled || event.target === input) return;
    event.preventDefault();
    if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
    input.focus();
    if (isOpen) close();
    else open();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) open();
      else
        setActiveIndex(
          getNextActiveIndex(activeIndex, event.key === 'ArrowDown' ? 1 : -1, visible.length),
        );
    } else if (event.key === 'Enter' && activeOption) {
      event.preventDefault();
      select(activeOption);
    } else if (event.key === 'Enter' && isOpen && takesText) {
      event.preventDefault();
      close();
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      close();
    }
    // The caller runs after the lookup and can skip keys it handled (event.defaultPrevented).
    onKeyDown?.(event);
  };

  const status = isLoading ? loadingText : visible.length === 0 && emptyText;

  return (
    <div
      ref={fieldRef}
      className={cn(groupStyles.group, className)}
      onMouseDown={handleFieldMouseDown}
      role="presentation"
    >
      <input
        aria-activedescendant={activeOption ? getOptionId(activeIndex) : undefined}
        aria-autocomplete="list"
        aria-controls={isOpen ? listboxId : undefined}
        aria-expanded={isOpen}
        autoComplete="off"
        className={groupStyles.control}
        onKeyDown={handleKeyDown}
        role="combobox"
        value={query ?? (selected ? getSelectedText(selected) : keptText)}
        onBlur={(event) => {
          close();
          onBlur?.(event);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setOpen(true);
          onQueryChange?.(event.target.value);
          if (takesText) keepText(event.target.value);
        }}
        onClick={(event) => {
          // Opens only: clicking again must not throw away what is being typed.
          if (!isOpen) open();
          onClick?.(event);
        }}
        {...props}
      />
      <ChevronDownIcon className={groupStyles.adornment} />
      {isOpen ? (
        <LookupMenu
          ref={menuRef}
          activeIndex={activeIndex}
          codeLabel={codeLabel}
          detailLabel={detailLabel}
          getOptionId={getOptionId}
          listboxId={listboxId}
          nameLabel={nameLabel}
          onActivate={setActiveIndex}
          onSelect={select}
          options={isLoading ? [] : visible}
          selectedValue={current}
          status={status}
        />
      ) : null}
    </div>
  );
};
