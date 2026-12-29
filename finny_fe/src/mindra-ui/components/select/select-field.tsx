import { useImperativeHandle } from 'react';

import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import { SelectListbox } from './select-listbox';
import styles from './select.module.css';
import { useSelectList } from './use-select-list';

import type { ComponentProps, RefObject } from 'react';

import type { ISelectOptionData } from './select-options';

/** Props of the <button> a field may take: the list has its own keys and presses. */
export type TSelectFieldProps = Omit<
  ComponentProps<'button'>,
  'value' | 'defaultValue' | 'onChange' | 'onClick' | 'onKeyDown' | 'onMouseDown' | 'role' | 'type'
>;

interface IOwnProps {
  options: ISelectOptionData[];
  /** Option the list opens at, the selected one; -1 opens at the first that can be chosen. */
  startIndex: number;
  isSelected: (index: number) => boolean;
  /** Several options can be chosen: the list stays open after each one. */
  isMultiple?: boolean;
  /** Shows its list as soon as it appears. */
  shouldOpenOnMount?: boolean;
  /** Told the value of the option pressed, or picked with the keys. */
  onChoose: (value: string) => void;
}

/**
 * The field of a Select or a MultiSelect and the list it opens (WAI-ARIA select-only combobox):
 * the focus stays on the field and the keys move the active option. Its children are what it
 * shows of the choice.
 */
export const SelectField = ({
  ref,
  options,
  startIndex,
  isSelected,
  isMultiple = false,
  shouldOpenOnMount = false,
  onChoose,
  className,
  children,
  ...props
}: IOwnProps & TSelectFieldProps) => {
  const {
    triggerRef,
    popupRef,
    activeIndex,
    listboxId,
    listLabel,
    getOptionId,
    activate,
    choose,
    handleKeyDown,
    handleMouseDown,
  } = useSelectList({
    options,
    startIndex,
    isMultiple,
    shouldOpenOnMount,
    label: props['aria-label'],
    onChoose,
  });
  const isOpen = activeIndex !== null;

  // The caller (e.g. react-hook-form) still receives the field, to focus it.
  useImperativeHandle(ref, () => {
    if (!triggerRef.current) throw new Error('Select field is not mounted');
    return triggerRef.current as HTMLButtonElement;
  }, [triggerRef]);

  return (
    <>
      <button
        ref={triggerRef as RefObject<HTMLButtonElement>}
        {...props}
        aria-activedescendant={isOpen ? getOptionId(activeIndex) : undefined}
        aria-controls={isOpen ? listboxId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={cn(styles.trigger, className)}
        onClick={(event) => event.currentTarget.focus()}
        onKeyDown={handleKeyDown}
        onMouseDown={handleMouseDown}
        role="combobox"
        type="button"
      >
        {children}
        <ChevronDownIcon />
      </button>
      {isOpen ? (
        <SelectListbox
          ref={popupRef}
          activeIndex={activeIndex}
          getOptionId={getOptionId}
          id={listboxId}
          isMultiple={isMultiple}
          isSelected={isSelected}
          label={listLabel}
          onActivate={activate}
          onChoose={choose}
          options={options}
        />
      ) : null}
    </>
  );
};
