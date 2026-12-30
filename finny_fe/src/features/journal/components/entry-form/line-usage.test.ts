import { EAccountDueDateSource } from '@finny/shared';

import { makeAccount } from '@/test-utils';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import {
  dropStrayProject,
  getDueDateOfPartner,
  getLineUsage,
  getShownBoxes,
  isAskedFor,
  keepUsedBoxes,
} from './line-usage';

import type { ILineUsage } from './line-usage';

const PAYABLE = makeAccount({
  code: '331',
  tracksPartner: true,
  requiresDepartment: false,
  requiresExpenseItem: false,
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
});
const PARTNER = { id: 'p-1', code: 'NCC001', name: 'Công ty Giấy Hoàng Long' };
const PROJECT_COST = { id: 'ei-project', code: 'CP-DUAN', name: 'Chi phí cho dự án' };
const PROJECT = { id: 'pj-ocean', code: 'DA001', name: 'Ocean Park' };
const SUB_ITEM = { id: 'pji-1', code: 'HM01', name: 'Thiết kế' };
const projectLine = {
  ...EMPTY_ENTRY_LINE,
  expenseItem: PROJECT_COST,
  project: PROJECT,
  projectItem: SUB_ITEM,
};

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

  it.each(['154', '6211', '622', '632'])(
    'gives %s an expense item it does not ask for: a line names its project through it',
    (code) => {
      const account = makeAccount({ code, requiresExpenseItem: false });

      expect(getLineUsage(account).expenseItem).toBe(true);
      expect(isAskedFor('expenseItem', account)).toBe(false);
    },
  );

  it('gives none to other accounts that do not ask for one', () => {
    expect(getLineUsage(makeAccount({ code: '635', requiresExpenseItem: false }))).toMatchObject({
      expenseItem: false,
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

describe('getShownBoxes', () => {
  it('is what the account uses, and nothing for one that takes no line any more', () => {
    expect(getShownBoxes(PAYABLE, PAYABLE)).toEqual(getLineUsage(PAYABLE));
    expect(Object.values(getShownBoxes(PAYABLE, undefined))).not.toContain(true);
  });

  it('has the due date of a line in the books on the account it was saved on, and no other', () => {
    const saved = { dueAccountId: PAYABLE.id, costItemId: null, isDeductible: null };
    const listShown = (boxes: ILineUsage) =>
      Object.entries(boxes).flatMap(([box, isShown]) => (isShown ? [box] : []));

    expect(listShown(getShownBoxes(PAYABLE, undefined, saved))).toEqual(['dueDate']);
    expect(getShownBoxes(PAYABLE, PAYABLE, saved)).toEqual(getLineUsage(PAYABLE));
    const other = makeAccount({ id: 'a-6427', code: '6427' });
    expect(getShownBoxes(other, other, saved)).toEqual(getLineUsage(other));
  });

  it('is the partner alone before the row has an account, and does not ask for one', () => {
    const boxes = getShownBoxes(null, undefined);

    expect(Object.entries(boxes).filter(([, isShown]) => isShown)).toEqual([['partner', true]]);
    expect(isAskedFor('partner', undefined)).toBe(false);
  });
});

describe('isAskedFor', () => {
  it('leaves the due date to the user, and asks for the item of an account that has to have one', () => {
    expect(isAskedFor('dueDate', PAYABLE)).toBe(false);
    expect(isAskedFor('partner', PAYABLE)).toBe(true);
    expect(isAskedFor('expenseItem', makeAccount({ requiresExpenseItem: true }))).toBe(true);
    // A project is named through "Chi phí cho dự án" only.
    expect(
      isAskedFor('expenseItem', makeAccount({ requiresExpenseItem: false, requiresProject: true })),
    ).toBe(true);
  });
});

describe('dropStrayProject', () => {
  it('keeps the project beside "Chi phí cho dự án" only', () => {
    const rent = { id: 'ei-rent', code: 'CP012', name: 'Thuê văn phòng' };

    expect(dropStrayProject(projectLine)).toEqual(projectLine);
    expect(dropStrayProject({ ...projectLine, expenseItem: rent })).toMatchObject({
      expenseItem: rent,
      project: null,
      projectItem: null,
    });
  });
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

  it('empties the project with the expense item', () => {
    expect(keepUsedBoxes(projectLine, getLineUsage(PAYABLE))).toMatchObject({
      expenseItem: null,
      project: null,
      projectItem: null,
    });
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
