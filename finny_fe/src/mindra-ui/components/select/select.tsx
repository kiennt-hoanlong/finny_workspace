import { useId, useLayoutEffect, useState } from 'react';

import { usePopup } from '../../hooks';
import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import { SelectListbox } from './select-listbox';
import {
  getOptionsKey,
  getSelectOptions,
  getSelectTargetIndex,
  getStartIndex,
  resolveSelectedValue,
} from './select-options';
import styles from './select.module.css';
import { useNativeSelect } from './use-native-select';

import type { ComponentProps, KeyboardEvent, MouseEvent, RefObject } from 'react';

interface ISelectProps extends Omit<ComponentProps<'select'>, 'multiple' | 'size'> {
  /** Shows its list as soon as it appears: the editor of a grid cell the user just clicked. */
  shouldOpenOnMount?: boolean;
}

/** Name of the field from aria-label, aria-labelledby or its <label>, to name the list too. */
const getFieldLabel = (field: HTMLElement | null): string | undefined => {
  if (!field) return undefined;
  const ariaLabel = field.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel;
  const labelledBy = field.getAttribute('aria-labelledby');
  const labels = labelledBy
    ? labelledBy.split(' ').map((labelId) => document.getElementById(labelId))
    : [...((field as HTMLButtonElement).labels ?? [])];
  return labels.map((label) => label?.textContent.trim() ?? '').join(' ') || undefined;
};

/** Keys that open a closed Select at the selected option. */
const OPEN_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Enter', ' ']);

/**
 * Select-Only Combobox (WAI-ARIA) with its own list instead of the browser one, styled like
 * the Figma "Input" and "Menu / Số dòng" (Figma has no Select design yet). Used like a native
 * <select>: SelectOption children, value/defaultValue, onChange, name and ref, which reach a
 * hidden native <select> so forms and react-hook-form `register` keep working.
 */
export const Select = ({
  className,
  children,
  id,
  disabled,
  value,
  defaultValue,
  ref,
  'aria-invalid': ariaInvalid,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  shouldOpenOnMount = false,
  ...nativeProps
}: ISelectProps) => {
  const ownId = useId();
  const triggerId = id ?? ownId;
  const listboxId = useId();
  const options = getSelectOptions(children);
  // Before the native select mounts, React applies value/defaultValue with the same fallback.
  const { attachSelect, nativeValue, adoptValue, commitValue, reportBlur } = useNativeSelect(
    resolveSelectedValue(options, String(value ?? defaultValue ?? '')),
    ref,
  );
  // When the options change (loaded later, selected one removed) the browser falls back to the
  // first enabled option if the selected one is gone or nothing was selected; follow it.
  const optionsKey = getOptionsKey(options);
  const [seenOptionsKey, setSeenOptionsKey] = useState(optionsKey);
  if (optionsKey !== seenOptionsKey) {
    setSeenOptionsKey(optionsKey);
    if (value === undefined) adoptValue(resolveSelectedValue(options, nativeValue));
  }
  // The field shows what the form sends: React re-applies a controlled value on every commit
  // with the fallback; otherwise the native selection, empty when no option is selected.
  const selectedValue =
    value === undefined ? nativeValue : resolveSelectedValue(options, String(value));
  const [listLabel, setListLabel] = useState(ariaLabel);
  const selectedIndex = options.findIndex((option) => option.value === selectedValue);
  const {
    triggerRef,
    popupRef,
    openState: activeIndex,
    isOpen,
    open: setActiveIndex,
    close,
  } = usePopup<number>({
    side: 'bottom',
    align: 'start',
    initialOpenState: shouldOpenOnMount ? getStartIndex(options, selectedIndex) : undefined,
  });
  const getOptionId = (index: number) => `${listboxId}-${index}`;

  useLayoutEffect(() => {
    if (activeIndex === null) return;
    document.getElementById(`${listboxId}-${activeIndex}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, listboxId]);

  const openAt = (index: number) => {
    setListLabel(getFieldLabel(triggerRef.current));
    setActiveIndex(getStartIndex(options, index));
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.isDisabled) return;
    close(true);
    if (option.value !== selectedValue) commitValue(option.value);
  };

  // Opens on mouse down like a native select. A click on the field's <label> reaches the
  // field as a click without a mouse down, so it only focuses the field.
  const handleMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus();
    if (isOpen) close(false);
    else openAt(selectedIndex);
  };

  const handleClosedKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const typedIndex =
      event.key.length === 1 && event.key !== ' '
        ? getSelectTargetIndex(event.key, options, selectedIndex)
        : undefined;
    if (typedIndex === undefined && !OPEN_KEYS.has(event.key)) return;
    event.preventDefault();
    openAt(typedIndex ?? selectedIndex);
  };

  const handleOpenKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: number) => {
    if (event.key === 'Tab') {
      close(false);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ' || (event.altKey && event.key === 'ArrowUp')) {
      event.preventDefault();
      choose(current);
      return;
    }
    const target = getSelectTargetIndex(event.key, options, current);
    if (target === undefined) return;
    event.preventDefault();
    setActiveIndex(target);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.ctrlKey || event.metaKey) return;
    if (event.altKey && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (activeIndex === null) handleClosedKeyDown(event);
    else handleOpenKeyDown(event, activeIndex);
  };

  return (
    <div className={cn(styles.wrapper, className)}>
      <select
        ref={attachSelect}
        aria-hidden="true"
        className={styles.native}
        defaultValue={defaultValue}
        disabled={disabled}
        tabIndex={-1}
        value={value}
        {...nativeProps}
        // Code can still focus the hidden select (react-hook-form on a failed submit, a dialog
        // opening on its first field): the focus belongs on the field the user sees, and moving
        // it there is not leaving the field.
        onBlur={(event) => {
          if (event.relatedTarget !== triggerRef.current) nativeProps.onBlur?.(event);
        }}
        onFocus={(event) => {
          nativeProps.onFocus?.(event);
          triggerRef.current?.focus();
        }}
      >
        {children}
      </select>
      <button
        ref={triggerRef as RefObject<HTMLButtonElement>}
        aria-activedescendant={activeIndex === null ? undefined : getOptionId(activeIndex)}
        aria-controls={isOpen ? listboxId : undefined}
        aria-describedby={ariaDescribedBy}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={styles.trigger}
        disabled={disabled}
        id={triggerId}
        onBlur={reportBlur}
        onClick={(event) => event.currentTarget.focus()}
        onKeyDown={handleKeyDown}
        onMouseDown={handleMouseDown}
        role="combobox"
        type="button"
      >
        <span className={styles.value}>{options[selectedIndex]?.label}</span>
        <ChevronDownIcon />
      </button>
      {/* Widest label, invisible: the field is as wide as its longest option, like a native select. */}
      <span aria-hidden="true" className={styles.sizer}>
        {options.map((option, index) => (
          // Two options may share a value, as in a native select.
          // eslint-disable-next-line react/no-array-index-key
          <span key={index}>{option.label}</span>
        ))}
      </span>
      {activeIndex === null ? null : (
        <SelectListbox
          ref={popupRef}
          activeIndex={activeIndex}
          getOptionId={getOptionId}
          id={listboxId}
          label={listLabel}
          onChoose={choose}
          options={options}
          selectedIndex={selectedIndex}
          onActivate={(index) => {
            if (!options[index]?.isDisabled) setActiveIndex(index);
          }}
        />
      )}
    </div>
  );
};

/** One choice of a Select; its text is the label shown in the field and the list. */
export const SelectOption = (props: ComponentProps<'option'>) => <option {...props} />;
