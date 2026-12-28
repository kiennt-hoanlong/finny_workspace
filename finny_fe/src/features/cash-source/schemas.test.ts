import { ECashSourceKind } from '@finny/shared';

import { cashSourceOptionsFixture } from '@/test-utils';

import { toNewCashSourceValues } from './cash-source-view';
import { cashSourceFormSchema, cashSourceNameFormSchema } from './schemas';

import type { ICashSourceFormValues } from './schemas';

const EMPTY = toNewCashSourceValues(cashSourceOptionsFixture);
const FILLED: ICashSourceFormValues = {
  ...EMPTY,
  code: 'VCB-HL',
  name: 'Vietcombank Hoàn Long',
  currencyCode: 'VND',
  accountId: 'a-1121',
};

/** The first issue of each field: the one its sentence is about. */
const issuesOf = (values: Partial<ICashSourceFormValues>, base = FILLED): string[] => {
  const issues = cashSourceFormSchema.safeParse({ ...base, ...values }).error?.issues ?? [];
  return issues
    .filter(({ path }, index) => issues.findIndex((other) => other.path[0] === path[0]) === index)
    .map(({ path, message }) => `${path.join('.')}: ${message}`)
    .toSorted();
};

describe('cashSourceFormSchema (4.16 3c, 3d, 3e; FIN-01 mục 6 dòng 8)', () => {
  it('US-03 H123 tells what a bank asks for beside the other empty fields', () => {
    const values = { kind: ECashSourceKind.Bank, bankId: '', accountNumber: ' ' };
    expect(issuesOf({ ...values, accountId: '', currencyCode: 'VND' }, EMPTY)).toEqual([
      'accountId: error.CASH_SOURCE_ACCOUNT_REQUIRED',
      'accountNumber: error.CASH_SOURCE_BANK_REQUIRED',
      'bankId: error.CASH_SOURCE_BANK_REQUIRED',
      'code: error.codeRequired',
      'name: error.CASH_SOURCE_NAME_REQUIRED',
    ]);
  });

  it.each([null, 0])(
    'US-03 E130 tells a cash box with a maximum of %s beside a missing name',
    (max) => {
      const kind = ECashSourceKind.Cash;
      expect(issuesOf({ kind, maxCashBalance: max, name: '' })).toEqual([
        'maxCashBalance: error.CASH_SOURCE_MAX_BALANCE_REQUIRED',
        'name: error.CASH_SOURCE_NAME_REQUIRED',
      ]);
    },
  );

  it('asks nothing more of an e-wallet', () => {
    expect(issuesOf({ kind: ECashSourceKind.EWallet })).toEqual([]);
  });

  it('asks an inactive source, whose name only changes, nothing of its kind', () => {
    const values = { ...FILLED, kind: ECashSourceKind.Cash, maxCashBalance: null };
    expect(cashSourceNameFormSchema.safeParse(values).success).toBe(true);
    expect(cashSourceNameFormSchema.safeParse({ ...values, name: '' }).success).toBe(false);
  });

  it('tells each negative amount under its own field', () => {
    const kind = ECashSourceKind.EWallet;
    expect(issuesOf({ kind, minBalance: -1, maxCashBalance: -1 })).toEqual([
      'maxCashBalance: error.CASH_SOURCE_AMOUNT_NEGATIVE',
      'minBalance: error.CASH_SOURCE_AMOUNT_NEGATIVE',
    ]);
  });
});
