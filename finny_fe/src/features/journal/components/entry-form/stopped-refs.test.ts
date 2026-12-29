import { EJournalEntryInputMode } from '@finny/shared';

import { makeAccount } from '@/test-utils';

import { EMPTY_ENTRY_LINE, EMPTY_ENTRY_PAIR, EMPTY_ENTRY_SIDE } from '../../form-schemas';
import { getLineUsage } from './line-usage';
import {
  getRefsToChoose,
  listStoppedRows,
  settleStoppedPair,
  settleStoppedRefs,
} from './stopped-refs';

import type { ICodedRef } from '@finny/shared';

import type { TEntryLineFormValues, TLineRef } from '../../form-schemas';

const ref = (id: string, code = id): ICodedRef => ({ id, code, name: `Tên ${code}` });

const RENT = makeAccount({ id: 'a-6427', code: '6427', requiresDepartment: false });
const PAYABLE = makeAccount({
  id: 'a-331',
  code: '331',
  tracksPartner: true,
  requiresDepartment: false,
  requiresExpenseItem: false,
});
const PROJECT_COST = ref('ei-project', 'CP-DUAN');

const getUsage = (account: ICodedRef | null) =>
  getLineUsage([RENT, PAYABLE].find(({ id }) => id === account?.id));

const makeLine = (patch: Partial<TEntryLineFormValues>): TEntryLineFormValues => ({
  ...EMPTY_ENTRY_LINE,
  debit: 1_000_000,
  ...patch,
});

describe('getRefsToChoose', () => {
  it('asks for the boxes the account of the row uses, and for the account whatever it is', () => {
    const line = makeLine({ stoppedRefs: ['account', 'expenseItem', 'fundSource'] });

    expect(getRefsToChoose(line, getLineUsage(undefined))).toEqual(['account']);
    expect(getRefsToChoose(line, getLineUsage(RENT))).toEqual(['account', 'expenseItem']);
  });

  it('asks for a project beside "Chi phí cho dự án", for its sub-item once there is one', () => {
    const line = makeLine({ stoppedRefs: ['project', 'projectItem'] });
    const usage = getLineUsage(RENT);

    expect(getRefsToChoose(line, usage)).toEqual([]);
    expect(getRefsToChoose({ ...line, expenseItem: PROJECT_COST }, usage)).toEqual(['project']);
    expect(getRefsToChoose({ ...line, project: ref('pj-ocean') }, usage)).toEqual(['projectItem']);
  });
});

describe('settleStoppedRefs', () => {
  const before = makeLine({ stoppedRefs: ['account', 'partner', 'employee', 'fundSource'] });

  it('takes off the box chosen in, and the one it stands for', () => {
    const withAccount = settleStoppedRefs(before, { ...before, account: ref('a-331') });
    const withPartner = settleStoppedRefs(withAccount, { ...withAccount, partner: ref('p-1') });

    expect(withAccount.stoppedRefs).toEqual(['partner', 'employee', 'fundSource']);
    expect(withPartner.stoppedRefs).toEqual(['fundSource']);
  });

  it('keeps the marks while something else of the row changes', () => {
    const changed = settleStoppedRefs(before, { ...before, debit: 5, department: null });

    expect(changed.stoppedRefs).toEqual(before.stoppedRefs);
  });

  it('asks for no sub-item of a project chosen again', () => {
    const line = makeLine({ expenseItem: PROJECT_COST, stoppedRefs: ['project', 'projectItem'] });

    expect(settleStoppedRefs(line, { ...line, project: ref('pj-sky') }).stoppedRefs).toEqual([]);
  });
});

describe('settleStoppedPair', () => {
  const pair = {
    ...EMPTY_ENTRY_PAIR,
    amount: 1_000_000,
    debit: { ...EMPTY_ENTRY_SIDE, stoppedRefs: ['account', 'partner'] satisfies TLineRef[] },
    credit: { ...EMPTY_ENTRY_SIDE, stoppedRefs: ['account', 'fundSource'] satisfies TLineRef[] },
  };

  it('takes off the account and the boxes chosen on a side, whatever else was put in place', () => {
    const { debit, credit } = settleStoppedPair(pair, {
      ...pair,
      debitAccount: ref('a-331'),
      debit: { ...pair.debit, partner: ref('p-1') },
      amount: 2_000_000,
    });

    expect(debit.stoppedRefs).toEqual([]);
    expect(credit.stoppedRefs).toEqual(['account', 'fundSource']);
  });
});

describe('listStoppedRows', () => {
  it('numbers the lines as the table does, a line with several boxes once', () => {
    const rows = listStoppedRows(
      {
        inputMode: EJournalEntryInputMode.Line,
        lines: [
          makeLine({ account: ref('a-331'), partner: ref('p-1') }),
          makeLine({ account: ref('a-6427'), stoppedRefs: ['expenseItem', 'department'] }),
          makeLine({ stoppedRefs: ['account'] }),
          { ...EMPTY_ENTRY_LINE, stoppedRefs: ['account'] },
        ],
        pairs: [{ ...EMPTY_ENTRY_PAIR, amount: 1, debit: { ...EMPTY_ENTRY_SIDE } }],
      },
      getUsage,
    );

    expect(rows).toEqual([
      { lineNo: 2, refs: ['expenseItem'] },
      { lineNo: 3, refs: ['account'] },
    ]);
  });

  it('counts a pair once for its two sides', () => {
    const rows = listStoppedRows(
      {
        inputMode: EJournalEntryInputMode.Pair,
        lines: [makeLine({ stoppedRefs: ['account'] })],
        pairs: [
          {
            ...EMPTY_ENTRY_PAIR,
            debitAccount: ref('a-6427'),
            amount: 1_000_000,
            debit: { ...EMPTY_ENTRY_SIDE, stoppedRefs: ['expenseItem'] },
            credit: { ...EMPTY_ENTRY_SIDE, stoppedRefs: ['account'] },
          },
        ],
      },
      getUsage,
    );

    expect(rows).toEqual([{ lineNo: 1, refs: ['expenseItem', 'account'] }]);
  });
});
