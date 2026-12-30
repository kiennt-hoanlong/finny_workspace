import { EJournalEntryStatus, EPayrollImportSkipReason } from '@finny/shared';
import {
  findPaidEmployees,
  findPayInForce,
  IPayEntry,
  IPayrollMonthEntry,
} from './payroll-import-paid.rules';

const { Draft, Posted, Reversed, Cancelled } = EJournalEntryStatus;
const { EmployeeAlreadyPaid, EntryReversed } = EPayrollImportSkipReason;

const entry = (over: Partial<IPayrollMonthEntry> = {}): IPayrollMonthEntry => ({
  id: 'bt-1',
  employeeId: 'nv012',
  status: Posted,
  isImportInForce: true,
  madeAgain: [],
  ...over,
});

const reasonOf = (...entries: IPayrollMonthEntry[]) => findPaidEmployees(entries).get('nv012');

const madeAs = (status: EJournalEntryStatus, index: number): IPayEntry => ({
  id: `again-${index}`,
  status,
});

describe('findPaidEmployees (UC 4.16, 2i; 1307-q1)', () => {
  it.each([
    ['a draft', { status: Draft }, EmployeeAlreadyPaid],
    ['one in the books', { status: Posted }, EmployeeAlreadyPaid],
    ['one reversed', { status: Reversed }, EntryReversed],
    ['one cancelled by itself', { status: Cancelled }, undefined],
    ['one of a cancelled import', { status: Cancelled, isImportInForce: false }, undefined],
    [
      'one reversed, of an import cancelled since',
      { status: Reversed, isImportInForce: false },
      undefined,
    ],
  ])('reads %s', (_case, over, reason) => {
    expect(reasonOf(entry(over))).toBe(reason);
  });

  it.each([
    ['reversed', { status: Reversed }],
    ['cancelled', { status: Cancelled }],
    ['reversed, of an import cancelled since', { status: Reversed, isImportInForce: false }],
  ])('counts what one %s was made again as', (_case, over) => {
    const reasonFor = (...statuses: EJournalEntryStatus[]) =>
      reasonOf(entry({ ...over, madeAgain: statuses.map(madeAs) }));
    expect(reasonFor(Draft)).toBe(EmployeeAlreadyPaid);
    expect(reasonFor(Posted)).toBe(EmployeeAlreadyPaid);
    // It comes back to the books when its own reversal is cancelled.
    expect(reasonFor(Reversed)).toBe(EntryReversed);
    expect(reasonFor(Reversed, Draft)).toBe(EmployeeAlreadyPaid);
  });

  it('tells of the entry that counts, in whatever order they come', () => {
    const cancelled = entry({ status: Cancelled });
    const reversed = entry({ status: Reversed });
    const draft = entry({ status: Draft });
    expect(reasonOf(reversed, draft)).toBe(EmployeeAlreadyPaid);
    expect(reasonOf(draft, reversed)).toBe(EmployeeAlreadyPaid);
    expect(reasonOf(cancelled, reversed, cancelled)).toBe(EntryReversed);
  });

  it('keeps the employees apart', () => {
    const paid = findPaidEmployees([entry(), entry({ employeeId: 'nv015', status: Cancelled })]);
    expect([...paid.keys()]).toEqual(['nv012']);
    expect(findPaidEmployees([])).toEqual(new Map());
  });
});

describe('findPayInForce (UC 4.16, 2i)', () => {
  it('is the entry of a file, or what it was made again as, in the books rather than a draft', () => {
    const draft = entry({ id: 'draft', status: Draft });
    const again = entry({
      status: Reversed,
      madeAgain: [Reversed, Draft, Posted].map(madeAs),
    });
    expect(findPayInForce([draft])).toEqual({ id: 'draft', status: Draft });
    expect(findPayInForce([again])).toEqual({ id: 'again-2', status: Posted });
    expect(findPayInForce([draft, again])).toEqual({ id: 'again-2', status: Posted });
  });

  it.each([
    ['nothing', []],
    ['one reversed', [entry({ status: Reversed })]],
    ['one of a cancelled import', [entry({ isImportInForce: false })]],
    ['one made again and reversed', [entry({ madeAgain: [madeAs(Reversed, 0)] })]],
  ])('is none for %s', (_case, entries) => {
    expect(findPayInForce(entries)).toBeUndefined();
  });
});
