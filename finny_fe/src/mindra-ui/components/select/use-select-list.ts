import { useId, useLayoutEffect, useState } from 'react';

import { usePopup } from '../../hooks';
import { getSelectTargetIndex, getStartIndex } from './select-options';

import type { KeyboardEvent, MouseEvent } from 'react';

import type { ISelectOptionData } from './select-options';

interface ISelectListOptions {
  options: ISelectOptionData[];
  /** Option the list opens at, the selected one; -1 opens at the first that can be chosen. */
  startIndex: number;
  /** Several options can be chosen: the list stays open after each one. */
  isMultiple: boolean;
  /** Shows the list as soon as the field appears. */
  shouldOpenOnMount: boolean;
  /** The aria-label of the field: names a list open before the field is on the page to be asked. */
  label: string | undefined;
  /** Told the value of the option pressed, or picked with the keys. */
  onChoose: (value: string) => void;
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

/** Keys that open a closed list at the selected option. */
const OPEN_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Enter', ' ']);

/** State and keys of the list a SelectField opens. */
export const useSelectList = ({
  options,
  startIndex,
  isMultiple,
  shouldOpenOnMount,
  label,
  onChoose,
}: ISelectListOptions) => {
  const listboxId = useId();
  const [listLabel, setListLabel] = useState(label);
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
    initialOpenState: shouldOpenOnMount ? getStartIndex(options, startIndex) : undefined,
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

  const activate = (index: number) => {
    if (!options[index]?.isDisabled) setActiveIndex(index);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.isDisabled) return;
    if (!isMultiple) close(true);
    onChoose(option.value);
  };

  // Opens on mouse down like a native select. A click on the field's <label> reaches the
  // field as a click without a mouse down, so it only focuses the field.
  const handleMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus();
    if (isOpen) close(false);
    else openAt(startIndex);
  };

  const handleClosedKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const typedIndex =
      event.key.length === 1 && event.key !== ' '
        ? getSelectTargetIndex(event.key, options, startIndex)
        : undefined;
    if (typedIndex === undefined && !OPEN_KEYS.has(event.key)) return;
    event.preventDefault();
    openAt(typedIndex ?? startIndex);
  };

  const handleOpenKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: number) => {
    if (event.key === 'Tab') {
      close(false);
      return;
    }
    const isAltArrowUp = event.altKey && event.key === 'ArrowUp';
    if (event.key === 'Enter' || event.key === ' ' || isAltArrowUp) {
      event.preventDefault();
      // Alt+Arrow Up picks and closes. Where several can be chosen each press already chose.
      if (isMultiple && isAltArrowUp) close(true);
      else choose(current);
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

  return {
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
  };
};
