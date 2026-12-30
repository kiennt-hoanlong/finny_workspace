import {
  cashFlowIndicatorFixtures,
  cashFlowLineDetailFixture,
  splitCashFlowLineDetailFixture,
  unclassifiedCashFlowLineDetailFixture,
} from '@/test-utils';

import { EMPTY_PART, hasTypedChange, isWrongAmount, openingParts } from './edit-values';

const { supplierPaid, otherPaid, loanRepaid } = cashFlowIndicatorFixtures;

/** 20.000.000 on 02, never split. */
const whole = cashFlowLineDetailFixture;
const unclassified = unclassifiedCashFlowLineDetailFixture;
const split = splitCashFlowLineDetailFixture;

describe('openingParts', () => {
  it('leaves "Chỉ tiêu mới" to be chosen on a line never split', () => {
    expect(openingParts(whole)).toEqual([{ choice: '', amount: 20_000_000 }]);
    expect(openingParts(unclassified)).toEqual([{ choice: '', amount: 5_000_000 }]);
  });

  it('starts from the parts of a line split before', () => {
    expect(openingParts(split)).toEqual([
      { choice: supplierPaid.id, amount: 12_000_000 },
      { choice: loanRepaid.id, amount: 8_000_000 },
    ]);
  });
});

describe('hasTypedChange (UC 4.14 bước 4)', () => {
  const current = { choice: supplierPaid.id, amount: 20_000_000 };

  it.each([
    ['a line as it opened', whole, false, openingParts(whole), ''],
    ['"Chia thành nhiều chỉ tiêu" just pressed', whole, true, [current, EMPTY_PART], ''],
    [
      'the same on a line Chưa phân loại',
      unclassified,
      true,
      [{ choice: '', amount: 5_000_000 }, EMPTY_PART],
      '',
    ],
    ['a line split before, as it opened', split, true, openingParts(split), ''],
    ['the same, with a part added', split, true, [...openingParts(split), EMPTY_PART], ''],
  ])('is false for %s', (_case, line, isSplitting, parts, reason) => {
    expect(hasTypedChange({ line, isSplitting, values: { parts, reason } })).toBe(false);
  });

  it.each([
    ['an indicator chosen', whole, false, [{ choice: otherPaid.id, amount: 20_000_000 }], ''],
    ['the indicator it has, chosen again', whole, false, [current], ''],
    ['a reason typed', whole, false, openingParts(whole), 'Phân loại lại'],
    [
      'the amount of the first part',
      whole,
      true,
      [{ ...current, amount: 12_000_000 }, EMPTY_PART],
      '',
    ],
    [
      'the amount alone of a part added',
      whole,
      true,
      [current, { choice: '', amount: 8_000_000 }],
      '',
    ],
    [
      'the indicator alone of a part added',
      whole,
      true,
      [current, { choice: loanRepaid.id, amount: null }],
      '',
    ],
    ['a part of a split taken out', split, false, [current], ''],
  ])('is true for %s', (_case, line, isSplitting, parts, reason) => {
    expect(hasTypedChange({ line, isSplitting, values: { parts, reason } })).toBe(true);
  });
});

describe('isWrongAmount (UC 4.14, 4d)', () => {
  it.each([
    [{ choice: supplierPaid.id, amount: null }, true],
    [{ choice: supplierPaid.id, amount: 0 }, true],
    [{ choice: '', amount: 0 }, true],
    [{ choice: supplierPaid.id, amount: 1 }, false],
    [EMPTY_PART, false],
  ])('of %j is %s', (part, expected) => {
    expect(isWrongAmount(part)).toBe(expected);
  });
});
