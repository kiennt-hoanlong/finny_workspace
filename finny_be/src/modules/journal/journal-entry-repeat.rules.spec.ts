import {
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryInputMode,
  EJournalEntryStatus,
  EJournalNoticeCode,
} from '@finny/shared';
import {
  findSplitResets,
  IDraftContent,
  isLastChangedBy,
  isSameCancellation,
  isSameDraft,
  isSameReversal,
} from './journal-entry-repeat.rules';

const LINE: IDraftContent['lines'][number] = {
  pairNo: null,
  accountId: 'a-331',
  debit: 12_700_000,
  credit: 0,
  partnerId: 'p-1',
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
  dueDate: '2027-02-11',
  foreignAmount: '500.00',
  rateType: EExchangeRateType.Actual,
  description: null,
};

const FILE = {
  storedFileId: 'f-1',
  purpose: EJournalAttachmentPurpose.Evidence,
  fileCategory: null,
  note: null,
};

const DRAFT: IDraftContent = {
  postingDate: '2027-01-12',
  documentDate: '2027-01-12',
  documentTypeId: 'pkt',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: null,
  description: 'Trả tiền nhập khẩu',
  currencyCode: 'USD',
  templateId: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: [LINE, { ...LINE, accountId: 'a-1122', debit: 0, credit: 12_700_000 }],
  attachments: [FILE, { ...FILE, storedFileId: 'f-2' }],
};

describe('isSameDraft (FIN-01 mục 6 dòng 7)', () => {
  it('takes what is saved and sent alike, however the column writes it', () => {
    const sent: IDraftContent = {
      ...DRAFT,
      lines: DRAFT.lines.map((line) => ({ ...line, id: 'of-the-form', foreignAmount: '500' })),
      attachments: [...DRAFT.attachments].reverse(),
    };
    expect(isSameDraft(DRAFT, sent)).toBe(true);
  });

  it('leaves out the number the posting gave, not one that was typed', () => {
    const posted = { ...DRAFT, documentNumber: 'PKT-2027-00004' };
    expect(isSameDraft(posted, DRAFT)).toBe(true);

    const typed = { ...posted, documentNumberSource: EDocumentNumberSource.Manual };
    expect(isSameDraft(typed, { ...typed, documentNumber: 'PKT-2027-00005' })).toBe(false);
  });

  it.each<[string, Partial<IDraftContent>]>([
    ['the order of the lines', { lines: [...DRAFT.lines].reverse() }],
    ['a line taken off', { lines: DRAFT.lines.slice(1) }],
    ['a file taken off', { attachments: [FILE] }],
  ])('tells another save by %s', (_part, change) => {
    expect(isSameDraft(DRAFT, { ...DRAFT, ...change })).toBe(false);
  });

  // Every box of the form with another value: one that is not compared would be a change lost,
  // and told as saved.
  it.each(
    Object.entries({
      postingDate: '2027-01-13',
      documentDate: null,
      documentTypeId: 'pc',
      documentNumberSource: EDocumentNumberSource.System,
      documentNumber: 'PKT-2027-00005',
      description: 'Trả tiền nhập khẩu tháng 1',
      currencyCode: 'VND',
      templateId: 't-1',
      inputMode: EJournalEntryInputMode.Pair,
    } satisfies Omit<IDraftContent, 'lines' | 'attachments'>),
  )('tells another save by %s', (box, value) => {
    const typed: IDraftContent = {
      ...DRAFT,
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: 'PKT-2027-00004',
    };
    expect(isSameDraft(typed, { ...typed })).toBe(true);
    expect(isSameDraft(typed, { ...typed, [box]: value })).toBe(false);
  });

  it.each(
    Object.entries({
      pairNo: 1,
      accountId: 'a-131',
      debit: 12_700_001,
      credit: 1,
      partnerId: 'p-2',
      employeeId: 'e-1',
      departmentId: 'd-1',
      expenseItemId: 'i-1',
      projectId: 'j-1',
      projectItemId: 's-1',
      fundSourceId: 'f-1',
      dueDate: null,
      foreignAmount: '500.01',
      rateType: EExchangeRateType.Book,
      description: 'Đợt 1',
    } satisfies IDraftContent['lines'][number]),
  )('tells another save by %s of a line', (box, value) => {
    const lines = [{ ...LINE, [box]: value }, ...DRAFT.lines.slice(1)];
    expect(isSameDraft(DRAFT, { ...DRAFT, lines })).toBe(false);
  });

  it.each(
    Object.entries({
      storedFileId: 'f-3',
      purpose: EJournalAttachmentPurpose.ReversalBasis,
      fileCategory: 'Hợp đồng',
      note: 'Bản chụp',
    } satisfies IDraftContent['attachments'][number]),
  )('tells another save by %s of a file', (box, value) => {
    const attachments = [{ ...FILE, [box]: value }, ...DRAFT.attachments.slice(1)];
    expect(isSameDraft(DRAFT, { ...DRAFT, attachments })).toBe(false);
  });
});

describe('isLastChangedBy', () => {
  const sent = { version: 3, leaves: EJournalEntryStatus.Posted };
  const entry = { status: EJournalEntryStatus.Posted, version: 4, updatedById: 'lan' };

  it('sees the one change made since the page read the entry, by the caller', () => {
    expect(isLastChangedBy(entry, 'lan', sent)).toBe(true);
  });

  it.each([
    ['another person made it', { updatedById: 'minh' }],
    ['nothing changed since', { version: 3 }],
    ['something else changed too', { version: 5 }],
    ['it left the entry otherwise', { status: EJournalEntryStatus.Reversed }],
  ])('does not when %s', (_why, change) => {
    expect(isLastChangedBy({ ...entry, ...change }, 'lan', sent)).toBe(false);
  });
});

describe('isSameCancellation', () => {
  const entry = {
    status: EJournalEntryStatus.Cancelled,
    version: 4,
    updatedById: 'lan',
    cancelReason: 'Nhập trùng',
  };

  it('takes the reason it was cancelled for, no other', () => {
    expect(isSameCancellation(entry, 'lan', { version: 3, reason: 'Nhập trùng' })).toBe(true);
    expect(isSameCancellation(entry, 'lan', { version: 3, reason: 'Lập nhầm' })).toBe(false);
    expect(isSameCancellation(entry, 'minh', { version: 3, reason: 'Nhập trùng' })).toBe(false);
  });
});

describe('isSameReversal', () => {
  const made = {
    postingDate: '2027-02-05',
    reversalBasis: 'Biên bản số 12',
    documentNumberSource: EDocumentNumberSource.System,
    documentNumber: 'PKT-2027-00002',
    basisFileIds: ['f-1', 'f-2'],
  };
  const asked = {
    version: 1,
    postingDate: '2027-02-05',
    reversalBasis: 'Biên bản số 12',
    basisFileIds: ['f-2', 'f-1'],
  };

  it('takes the same date, basis and files, in any order', () => {
    expect(isSameReversal(made, asked)).toBe(true);
  });

  it.each([
    ['the date', { postingDate: '2027-02-06' }],
    ['the basis', { reversalBasis: 'Biên bản số 13' }],
    ['a file more', { basisFileIds: ['f-1', 'f-2', 'f-3'] }],
  ])('tells another one by %s', (_part, change) => {
    expect(isSameReversal(made, { ...asked, ...change })).toBe(false);
  });

  it('compares the number only when it was typed (M-19)', () => {
    const typed = {
      ...made,
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: 'PKT-12',
    };
    expect(isSameReversal(made, { ...asked, documentNumber: 'PKT-99' })).toBe(true);
    expect(isSameReversal(typed, { ...asked, documentNumber: 'PKT-12' })).toBe(true);
    expect(isSameReversal(typed, { ...asked, documentNumber: 'PKT-13' })).toBe(false);
  });
});

describe('findSplitResets (QT-79)', () => {
  const lines = [
    { id: 'l-331', lineNo: 1, pairNo: null },
    { id: 'l-112', lineNo: 2, pairNo: null },
  ];
  /** The parts of one group of the line on 112. */
  const parts = (groupNo: number, contraAccountText: string, ...amounts: number[]) =>
    amounts.map((amount, index) => ({
      lineNo: 2,
      groupNo,
      partNo: index + 1,
      amount,
      contraAccountText,
    }));
  const split = { lines, cashFlowLines: parts(1, '331', 12_000_000, 5_000_000, 3_000_000) };

  it('says once each split put back together, on the line as it is numbered now', () => {
    const after = {
      lines: [
        { id: 'l-new', lineNo: 1, pairNo: null },
        ...lines.map((line) => ({ ...line, lineNo: line.lineNo + 1 })),
      ],
      cashFlowLines: parts(1, '331', 25_000_000).map((line) => ({ ...line, lineNo: 3 })),
    };
    expect(findSplitResets(split, after)).toEqual([
      { code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 3 },
    ]);
  });

  it('says nothing of a split still there, of cash lines never split or of a line taken away', () => {
    const whole = { lines, cashFlowLines: parts(1, '331', 20_000_000) };
    expect(findSplitResets(split, split)).toEqual([]);
    expect(findSplitResets(whole, { lines, cashFlowLines: [] })).toEqual([]);
    expect(findSplitResets(split, { lines: lines.slice(0, 1), cashFlowLines: [] })).toEqual([]);
  });

  it('says nothing of a line that moves no cash any more: there is nothing to split again', () => {
    expect(findSplitResets(split, { lines, cashFlowLines: [] })).toEqual([]);
  });

  it('says it on the other line of a pair turned around, where the cash is now', () => {
    const [debit, credit] = lines.map((line) => ({ ...line, pairNo: 1 }));
    const other = [
      { id: 'l-642', lineNo: 3, pairNo: 2 },
      { id: 'l-111', lineNo: 4, pairNo: 2 },
    ];
    if (debit === undefined || credit === undefined) throw new Error('No pair');
    const pairs = [debit, credit, ...other];
    const cashOn = (...lineNos: number[]) =>
      lineNos.map((lineNo) => ({
        lineNo,
        groupNo: 1,
        partNo: 1,
        amount: 20_000_000,
        contraAccountText: '331',
      }));
    const before = { lines: pairs, cashFlowLines: [...split.cashFlowLines, ...cashOn(4)] };
    const reset = { code: EJournalNoticeCode.CashFlowSplitReset };

    expect(findSplitResets(before, { lines: pairs, cashFlowLines: cashOn(1, 4) })).toEqual([
      { ...reset, lineNo: 1 },
    ]);
    // No cash is left in the pair: what the one below it moves now says nothing of the split.
    expect(findSplitResets(before, { lines: pairs, cashFlowLines: cashOn(3, 4) })).toEqual([]);
    // A move between two cash accounts had cash lines on both sides: the other one is no news.
    const move = { lines: pairs, cashFlowLines: [...split.cashFlowLines, ...cashOn(1)] };
    expect(findSplitResets(move, { lines: pairs, cashFlowLines: cashOn(1) })).toEqual([]);
  });

  it('knows a split by what it is made of, whatever number its group has now', () => {
    const fee = parts(1, '6427', 22_000);
    const second = { lines, cashFlowLines: [...fee, ...parts(2, '331', 12_000_000, 8_000_000)] };
    const first = { lines, cashFlowLines: parts(1, '331', 12_000_000, 8_000_000) };
    const other = { lines, cashFlowLines: parts(1, '331', 11_000_000, 8_000_000) };

    expect(findSplitResets(second, first)).toEqual([]);
    expect(findSplitResets(second, other)).toEqual([
      { code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 2 },
    ]);
  });

  it('counts two splits alike on one line, one of them put back together', () => {
    const twice = {
      lines,
      cashFlowLines: [
        ...parts(1, '331', 12_000_000, 8_000_000),
        ...parts(2, '331', 12_000_000, 8_000_000),
      ],
    };
    const once = {
      lines,
      cashFlowLines: [...parts(1, '331', 25_000_000), ...parts(2, '331', 12_000_000, 8_000_000)],
    };
    const neither = {
      lines,
      cashFlowLines: [...parts(1, '331', 25_000_000), ...parts(2, '331', 15_000_000)],
    };
    expect(findSplitResets(twice, twice)).toEqual([]);
    expect(findSplitResets(twice, once)).toHaveLength(1);
    // One sentence sends the accountant to the line, however many splits it lost.
    expect(findSplitResets(twice, neither)).toHaveLength(1);
  });
});
