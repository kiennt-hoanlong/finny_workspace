import { useId, useRef, useState } from 'react';

import { cn } from '../../utils';
import { SelectField } from './select-field';
import { getOptionsKey, getSelectOptions, resolveSelectedValue } from './select-options';
import styles from './select.module.css';
import { useNativeSelect } from './use-native-select';

import type { ComponentProps } from 'react';

interface ISelectProps extends Omit<ComponentProps<'select'>, 'multiple' | 'size'> {
  /** Shows its list as soon as it appears: the editor of a grid cell the user just clicked. */
  shouldOpenOnMount?: boolean;
}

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
  const triggerRef = useRef<HTMLButtonElement>(null);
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
  const selectedIndex = options.findIndex((option) => option.value === selectedValue);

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
      <SelectField
        ref={triggerRef}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        id={id ?? ownId}
        isSelected={(index) => index === selectedIndex}
        onBlur={reportBlur}
        options={options}
        shouldOpenOnMount={shouldOpenOnMount}
        startIndex={selectedIndex}
        onChoose={(chosen) => {
          if (chosen !== selectedValue) commitValue(chosen);
        }}
      >
        <span className={styles.value}>{options[selectedIndex]?.label}</span>
      </SelectField>
      {/* Widest label, invisible: the field is as wide as its longest option, like a native select. */}
      <span aria-hidden="true" className={styles.sizer}>
        {options.map((option, index) => (
          // Two options may share a value, as in a native select.
          // eslint-disable-next-line react/no-array-index-key
          <span key={index}>{option.label}</span>
        ))}
      </span>
    </div>
  );
};

/** One choice of a Select or MultiSelect; its text is the label shown in the field and the list. */
export const SelectOption = (props: ComponentProps<'option'>) => <option {...props} />;
