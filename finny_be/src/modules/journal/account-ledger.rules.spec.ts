import { EEntrySide, EJournalEntryOrigin, EMisaEntryLabel, EMisaEntryState } from '@finny/shared';
import { composeLedgerRows, ILedgerSourceLine, toSidedAmount } from './account-ledger.rules';

const { Manual, PayrollImport } = EJournalEntryOrigin;
const debit = (amount: number) => ({ side: EEntrySide.Debit, amount });
const credit = (amount: number) => ({ side: EEntrySide.Credit, amount });

const lineOf = (over: Partial<ILedgerSourceLine> = {}): ILedgerSourceLine => {
  const entryId = over.entryId ?? 'e1';
  return {
    id: `${entryId}-${over.lineNo ?? 1}`,
    entryId,
    entryOrigin: Manual,
    lineNo: 1,
    account: { id: 'a-331', code: '331', name: 'Phải trả người bán' },
    isPayrollItem: false,
    debit: 0,
    credit: 0,
    entry: { id: entryId, entryNumber: 'BT-2027-00001', documentNumber: 'PKT-2027-00001' },
    postingDate: '2027-01-12',
    description: 'Chi phí tư vấn',
    contraAccountText: '6427',
    partner: null,
    employeeId: null,
    employee: null,
    foreign: null,
    misa: null,
    ...over,
  };
};

const payable = { id: 'a-334', code: '334', name: 'Phải trả người lao động' };
const nam = { id: 'nv1', code: 'NV001', name: 'Nam' };
const payLine = (over: Partial<ILedgerSourceLine>): ILedgerSourceLine =>
  lineOf({
    account: payable,
    employeeId: nam.id,
    employee: nam,
    description: 'Lương Nam',
    ...over,
  });

describe('toSidedAmount', () => {
  it('says which side a balance is on, never a signed number', () => {
    expect(toSidedAmount(5)).toEqual(debit(5));
    expect(toSidedAmount(-5)).toEqual(credit(5));
    expect(toSidedAmount(0)).toEqual(debit(0));
  });
});

describe('composeLedgerRows', () => {
  const lines = [
    lineOf({ credit: 33 }),
    lineOf({
      entryId: 'e2',
      debit: 20,
      entry: { id: 'e2', entryNumber: 'BT-2027-00002', documentNumber: null },
      description: 'Trả tiền Minh An',
    }),
  ];

  it('runs the balance over the lines and adds both sides up', () => {
    const ledger = composeLedgerRows({ lines, canSeePayroll: true, openingNet: -120 });

    expect(ledger.openingBalance).toEqual(credit(120));
    expect(ledger.lines.map(({ balance }) => balance)).toEqual([credit(153), credit(133)]);
    expect(ledger).toMatchObject({ lineCount: 2, totalDebit: 20, totalCredit: 33 });
    expect(ledger.closingBalance).toEqual(credit(133));
  });

  it('has no balance anywhere when it only has movements', () => {
    const ledger = composeLedgerRows({ lines, canSeePayroll: true, openingNet: null });

    expect(ledger.openingBalance).toBeNull();
    expect(ledger.lines.map(({ balance }) => balance)).toEqual([null, null]);
    expect(ledger.closingBalance).toBeNull();
    expect(ledger).toMatchObject({ totalDebit: 20, totalCredit: 33 });
  });

  it.each([
    ['tra tien minh', ['e2']],
    ['bt-2027-00002', ['e2']],
    ['PKT-2027', ['e1']],
    ['  ', ['e1', 'e2']],
    ['không có', []],
  ])('hides the lines "%s" does not find, and no figure', (q, entryIds) => {
    const ledger = composeLedgerRows({ lines, canSeePayroll: true, openingNet: -120, q });

    expect(ledger.lines.map(({ entry }) => entry.id)).toEqual(entryIds);
    expect(ledger).toMatchObject({ lineCount: 2, totalDebit: 20, totalCredit: 33 });
    expect(ledger.closingBalance).toEqual(credit(133));
    expect(ledger.lines.at(-1)?.balance).toEqual(
      entryIds.length === 0 ? undefined : entryIds.at(-1) === 'e2' ? credit(133) : credit(153),
    );
  });

  it('says how the entry of each row stands in the MISA version, a row of hidden pay too', () => {
    const edited = { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.Edited] };
    const closed = { state: EMisaEntryState.Closed, labels: [] };

    const ledger = composeLedgerRows({
      lines: [payLine({ credit: 9, misa: edited }), lineOf({ entryId: 'e2', misa: closed })],
      canSeePayroll: false,
      openingNet: 0,
    });

    expect(ledger.lines.map(({ payrollMasked, misa }) => [payrollMasked, misa])).toEqual([
      [true, edited],
      [false, closed],
    ]);
  });

  describe('for a reader who may not see pay (QT-59 d)', () => {
    const pay = [
      payLine({ lineNo: 1, credit: 100, contraAccountText: '6421' }),
      payLine({ lineNo: 2, credit: 50, employeeId: 'nv2', contraAccountText: '6427' }),
      payLine({ lineNo: 3, debit: 30, contraAccountText: '3383' }),
      lineOf({ entryId: 'e2', debit: 7, account: payable, isPayrollItem: true }),
    ];
    const read = (q?: string) =>
      composeLedgerRows({ lines: pay, canSeePayroll: false, openingNet: 0, q });

    it('makes one row of the lines of an entry, both sides in it, naming nobody', () => {
      const ledger = read();

      expect(ledger.lines).toHaveLength(2);
      expect(ledger.lines[0]).toEqual({
        id: 'e1-1',
        entry: pay[0]?.entry,
        postingDate: '2027-01-12',
        description: null,
        contraAccountText: '3383, 6421, 6427',
        debit: 30,
        credit: 150,
        balance: credit(120),
        partner: null,
        employee: null,
        foreign: null,
        payrollMasked: true,
        misa: null,
      });
      expect(JSON.stringify(ledger)).not.toMatch(/Nam|NV001|nv1/);
    });

    it('keeps the totals and the closing balance of whoever sees every line', () => {
      const detailed = composeLedgerRows({ lines: pay, canSeePayroll: true, openingNet: 0 });
      const masked = read();

      expect(detailed.lineCount).toBe(4);
      expect(masked.lineCount).toBe(2);
      expect(masked).toMatchObject({
        totalDebit: detailed.totalDebit,
        totalCredit: detailed.totalCredit,
        closingBalance: detailed.closingBalance,
      });
    });

    it('is not told by the search whose pay a row holds', () => {
      expect(read('luong nam').lines).toEqual([]);
      expect(read('BT-2027-00001').lines).toHaveLength(2);
    });

    it('hides every line of an entry of a payroll import, on any account', () => {
      const ledger = composeLedgerRows({
        lines: [
          lineOf({ entryOrigin: PayrollImport, credit: 9, employee: nam, employeeId: nam.id }),
          lineOf({ entryId: 'e2', credit: 1 }),
        ],
        canSeePayroll: false,
        openingNet: 0,
      });

      expect(ledger.lines.map(({ payrollMasked }) => payrollMasked)).toEqual([true, false]);
      expect(ledger.lines[0]?.employee).toBeNull();
    });
  });
});
