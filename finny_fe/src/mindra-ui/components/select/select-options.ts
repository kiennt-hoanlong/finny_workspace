import { Children, isValidElement } from 'react';

import { findTypeaheadIndex } from '../../utils';

import type { ReactNode } from 'react';

/** One choice of a Select, read from its SelectOption child. */
export interface ISelectOptionData {
  value: string;
  label: string;
  isDisabled: boolean;
}

interface IOptionElementProps {
  value?: string | number | readonly string[];
  disabled?: boolean;
  children?: ReactNode;
}

/** Text of a node made of strings and numbers; an <option> can only hold text. */
const getNodeText = (node: ReactNode): string =>
  Children.toArray(node)
    .map((child) => (typeof child === 'string' || typeof child === 'number' ? String(child) : ''))
    .join('');

/** The options a Select shows, in order. Without a value, an option's value is its label. */
export const getSelectOptions = (children: ReactNode): ISelectOptionData[] =>
  Children.toArray(children)
    .filter((child) => isValidElement<IOptionElementProps>(child))
    .map(({ props }) => {
      const label = getNodeText(props.children);
      return {
        value: props.value === undefined ? label : String(props.value),
        label,
        isDisabled: Boolean(props.disabled),
      };
    });

/**
 * The option a native select falls back to for `value` when React or the browser picks one
 * (the options change, a controlled or default value is applied): that option when one has
 * it, otherwise the first enabled option; null when there is none.
 */
export const resolveSelectedValue = (
  options: ISelectOptionData[],
  value: string | null,
): string | null =>
  options.some((option) => option.value === value)
    ? value
    : (options.find((option) => !option.isDisabled)?.value ?? null);

/** Identity of the option list, to notice when the options change. */
export const getOptionsKey = (options: ISelectOptionData[]): string =>
  JSON.stringify(options.map((option) => [option.value, option.isDisabled]));

const getEnabledIndexes = (options: ISelectOptionData[]): number[] =>
  options.flatMap((option, index) => (option.isDisabled ? [] : [index]));

/**
 * Index of the option a key makes active (Select-Only Combobox, WAI-ARIA), or undefined for
 * keys the list does not handle. Disabled options are skipped and the arrows do not wrap.
 */
export const getSelectTargetIndex = (
  key: string,
  options: ISelectOptionData[],
  current: number,
): number | undefined => {
  const enabled = getEnabledIndexes(options);
  const first = enabled[0] ?? current;
  const last = enabled.at(-1) ?? current;
  if (key === 'Home') return first;
  if (key === 'End') return last;
  if (key === 'ArrowDown')
    return current < 0 ? first : (enabled.find((index) => index > current) ?? current);
  if (key === 'ArrowUp')
    return current < 0 ? last : (enabled.findLast((index) => index < current) ?? current);
  if (key.length === 1 && key !== ' ') {
    // Disabled options get an empty label so typing never lands on them.
    const labels = options.map((option) => (option.isDisabled ? '' : option.label));
    return findTypeaheadIndex(labels, current, key);
  }
  return undefined;
};

/** The option a list opens on: the one asked for, else the first that can be chosen. */
export const getStartIndex = (options: ISelectOptionData[], index: number): number =>
  index < 0 ? (getSelectTargetIndex('Home', options, -1) ?? -1) : index;
