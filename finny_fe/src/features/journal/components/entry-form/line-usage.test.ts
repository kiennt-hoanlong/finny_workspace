import { EAccountDueDateSource } from '@finny/shared';

import { makeAccount } from '@/test-utils';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import { getDueDateOfPartner, getLineUsage, keepUsedBoxes } from './line-usage';

const PAYABLE = makeAccount({
  code: '331',
  tracksPartner: true,
  requiresDepartment: false,
  requiresExpenseItem: false,
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
});
const PARTNER = { id: 'p-1', code: 'NCC001', name: 'Công ty Giấy Hoàng Long' };

describe('getLineUsage', () => {
  it('opens nothing on a row without an account', () => {
    expect(Object.values(getLineUsage(undefined))).not.toContain(true);
  });

  it('gives 331 a partner, an employee and a due date', () => {
    expect(getLineUsage(PAYABLE)).toEqual({
      partner: true,
      employee: true,
      department: false,
      expenseItem: false,
      fundSource: false,
      dueDate: true,
    });
  });

  it.each([
    ['411', { tracksPartner: true, dueDateSource: null }, { partner: true, dueDate: false }],
    [
      '1282',
      { tracksPartner: false, dueDateSource: EAccountDueDateSource.PaymentTermManual },
      { partner: false, dueDate: true },
    ],
    [
      '1281',
      { tracksPartner: false, dueDateSource: EAccountDueDateSource.TermDepositList },
      { partner: false, dueDate: false },
    ],
  ])(
    'goes by the source of the account for the due date, not by its partners: %s',
    (code, flags, usage) => {
      expect(getLineUsage(makeAccount({ code, ...flags }))).toMatchObject(usage);
    },
  );
});

describe('keepUsedBoxes', () => {
  it('empties what the new account does not use and keeps the rest', () => {
    const line = {
      ...EMPTY_ENTRY_LINE,
      partner: PARTNER,
      department: { id: 'd-1', code: 'PKD', name: 'Phòng kinh doanh' },
      dueDate: '2027-02-11',
    };

    const kept = keepUsedBoxes(line, getLineUsage(PAYABLE));

    expect(kept.partner).toEqual(PARTNER);
    expect(kept.dueDate).toBe('2027-02-11');
    expect(kept.department).toBeNull();
  });
});

describe('getDueDateOfPartner', () => {
  const terms = { receivableCreditDays: 15, payableCreditDays: 30 };

  it('adds the days of the side the account is on to the document date', () => {
    expect(getDueDateOfPartner(EAccountDueDateSource.PaymentTermPayable, '2027-01-12', terms)).toBe(
      '2027-02-11',
    );
    expect(
      getDueDateOfPartner(EAccountDueDateSource.PaymentTermReceivable, '2027-01-12', terms),
    ).toBe('2027-01-27');
  });

  it('brings nothing for manual, no source, without a term or a document date', () => {
    expect(
      getDueDateOfPartner(EAccountDueDateSource.PaymentTermManual, '2027-01-12', terms),
    ).toBeNull();
    expect(getDueDateOfPartner(null, '2027-01-12', terms)).toBeNull();
    expect(
      getDueDateOfPartner(EAccountDueDateSource.PaymentTermPayable, '2027-01-12', {
        ...terms,
        payableCreditDays: null,
      }),
    ).toBeNull();
    expect(getDueDateOfPartner(EAccountDueDateSource.PaymentTermPayable, null, terms)).toBeNull();
    // FIN-02 US-02 E35: a text that is no day brings nothing, and does not throw.
    expect(
      getDueDateOfPartner(EAccountDueDateSource.PaymentTermPayable, '31/06/2027', terms),
    ).toBeNull();
  });
});
