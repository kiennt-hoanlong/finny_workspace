import { createElement } from 'react';

import {
  getOptionsKey,
  getSelectOptions,
  getSelectTargetIndex,
  resolveSelectedValue,
} from './select-options';

import type { ISelectOptionData } from './select-options';

const option = (value: string, label: string, disabled = false) =>
  createElement('option', { key: value, value, disabled }, label);

describe('getSelectOptions', () => {
  it('reads the value, label and disabled state of each option, lists included', () => {
    const children = [option('draft', 'Chưa ghi sổ'), [option('posted', 'Đã ghi sổ', true)]];
    expect(getSelectOptions(children)).toEqual([
      { value: 'draft', label: 'Chưa ghi sổ', isDisabled: false },
      { value: 'posted', label: 'Đã ghi sổ', isDisabled: true },
    ]);
  });

  it('uses the label as the value when an option has none, like a native option', () => {
    expect(getSelectOptions(createElement('option', null, 'Quý ', 1))).toEqual([
      { value: 'Quý 1', label: 'Quý 1', isDisabled: false },
    ]);
  });

  it('skips children that are not elements', () => {
    expect(getSelectOptions(['text', null, false])).toEqual([]);
  });
});

describe('getSelectTargetIndex', () => {
  const OPTIONS: ISelectOptionData[] = [
    { value: 'a', label: 'Sửa', isDisabled: false },
    { value: 'b', label: 'Ghi sổ', isDisabled: true },
    { value: 'c', label: 'Sao chép', isDisabled: false },
    { value: 'd', label: 'In', isDisabled: false },
    { value: 'e', label: 'Xoá', isDisabled: true },
  ];

  it('moves down and up to the next enabled option, skipping disabled ones', () => {
    expect([
      getSelectTargetIndex('ArrowDown', OPTIONS, 0),
      getSelectTargetIndex('ArrowUp', OPTIONS, 2),
    ]).toEqual([2, 0]);
  });

  it('stops at the first and last enabled options instead of wrapping', () => {
    expect([
      getSelectTargetIndex('ArrowDown', OPTIONS, 3),
      getSelectTargetIndex('ArrowUp', OPTIONS, 0),
    ]).toEqual([3, 0]);
  });

  it('starts from the first or last enabled option when none is active', () => {
    expect([
      getSelectTargetIndex('ArrowDown', OPTIONS, -1),
      getSelectTargetIndex('ArrowUp', OPTIONS, -1),
    ]).toEqual([0, 3]);
  });

  it('goes to the first and last enabled options with Home and End', () => {
    expect([
      getSelectTargetIndex('Home', OPTIONS, 3),
      getSelectTargetIndex('End', OPTIONS, 0),
    ]).toEqual([0, 3]);
  });

  it('jumps to the next enabled option starting with a typed letter', () => {
    expect([getSelectTargetIndex('s', OPTIONS, 0), getSelectTargetIndex('g', OPTIONS, 0)]).toEqual([
      2, 0,
    ]);
  });

  it('ignores keys it does not handle', () => {
    expect(getSelectTargetIndex('Enter', OPTIONS, 0)).toBeUndefined();
  });
});

describe('resolveSelectedValue', () => {
  const OPTIONS: ISelectOptionData[] = [
    { value: 'a', label: 'A', isDisabled: true },
    { value: 'b', label: 'B', isDisabled: false },
  ];

  it('keeps a value one of the options has, even a disabled one', () => {
    expect(resolveSelectedValue(OPTIONS, 'a')).toBe('a');
  });

  it('falls back to the first enabled option like a native select', () => {
    expect(resolveSelectedValue(OPTIONS, 'z')).toBe('b');
  });

  it('is null when there is no option', () => {
    expect(resolveSelectedValue([], 'z')).toBeNull();
  });

  it('picks the first enabled option when nothing was selected', () => {
    expect(resolveSelectedValue(OPTIONS, null)).toBe('b');
  });
});

describe('getOptionsKey', () => {
  const OPTIONS: ISelectOptionData[] = [{ value: 'a', label: 'A', isDisabled: false }];

  it('changes when a value or a disabled state changes', () => {
    expect([
      getOptionsKey([{ value: 'b', label: 'A', isDisabled: false }]),
      getOptionsKey([{ value: 'a', label: 'A', isDisabled: true }]),
    ]).not.toContain(getOptionsKey(OPTIONS));
  });

  it('stays the same when only a label changes', () => {
    expect(getOptionsKey([{ value: 'a', label: 'Khác', isDisabled: false }])).toBe(
      getOptionsKey(OPTIONS),
    );
  });
});
