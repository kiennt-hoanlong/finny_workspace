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
    ['the general part', { description: 'Trả tiền nhập khẩu tháng 1' }],
    ['a line', { lines: [{ ...LINE, dueDate: null }, ...DRAFT.lines.slice(1)] }],
    ['the order of the lines', { lines: [...DRAFT.lines].reverse() }],
    ['the files', { attachments: [FILE] }],
    [
      'what is said of a file',
      { attachments: [{ ...FILE, note: 'Bản chụp' }, ...DRAFT.attachments.slice(1)] },
    ],
  ])('tells another save by %s', (_part, change) => {
    expect(isSameDraft(DRAFT, { ...DRAFT, ...change })).toBe(false);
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
    { id: 'l-331', lineNo: 1 },
    { id: 'l-112', lineNo: 2 },
  ];
  const whole = { lineNo: 2, groupNo: 1, partNo: 1 };
  const split = { lines, cashFlowLines: [whole, { ...whole, partNo: 2 }, { ...whole, partNo: 3 }] };

  it('says once each split put back together, on the line as it is numbered now', () => {
    const after = {
      lines: [
        { id: 'l-new', lineNo: 1 },
        ...lines.map((line) => ({ ...line, lineNo: line.lineNo + 1 })),
      ],
      cashFlowLines: [{ ...whole, lineNo: 3 }],
    };
    expect(findSplitResets(split, after)).toEqual([
      { code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 3 },
    ]);
  });

  it('says nothing of a split still there, of cash lines never split or of a line taken away', () => {
    expect(findSplitResets(split, split)).toEqual([]);
    expect(
      findSplitResets({ lines, cashFlowLines: [whole] }, { lines, cashFlowLines: [] }),
    ).toEqual([]);
    expect(findSplitResets(split, { lines: lines.slice(0, 1), cashFlowLines: [] })).toEqual([]);
  });
});
