import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalIssue,
} from '@finny/shared';
import {
  applyRounding,
  findEntryRateIssues,
  IRoundableLine,
  mergeDocumentInfoIssues,
  normalizeEntryHeader,
  planLineChanges,
  totalOf,
} from './journal-entry-draft.rules';

const INPUT: IJournalEntryInput = {
  postingDate: '2027-01-12',
  documentDate: '2027-01-12',
  documentTypeId: 'pkt',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: 'typed anyway',
  expectedDocumentNumber: ' PKT-2027-00001 ',
  description: '  Chi phí tư vấn  ',
  currencyCode: 'VND',
  exchangeRate: '25000',
  templateId: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: [],
  attachments: [],
  cashFlowOverrides: [],
};

describe('normalizeEntryHeader (Bảng 4.2a)', () => {
  it('drops a number typed for a system number, and converts dong at 1', () => {
    expect(normalizeEntryHeader(INPUT)).toMatchObject({
      documentNumber: null,
      expectedDocumentNumber: 'PKT-2027-00001',
      description: 'Chi phí tư vấn',
      exchangeRate: '1',
    });
  });

  it('keeps a typed number and forgets the expected one', () => {
    expect(
      normalizeEntryHeader({
        ...INPUT,
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: ' PC-01 ',
        currencyCode: 'USD',
      }),
    ).toMatchObject({
      documentNumber: 'PC-01',
      expectedDocumentNumber: null,
      exchangeRate: '25000',
    });
  });
});

describe('findEntryRateIssues (M-06)', () => {
  it('refuses a foreign entry without its rate', () => {
    expect(findEntryRateIssues({ currencyCode: 'USD', exchangeRate: '0' })).toEqual([
      {
        code: EJournalIssueCode.ExchangeRateMissing,
        severity: EJournalIssueSeverity.Error,
        field: 'exchangeRate',
      },
    ]);
    expect(findEntryRateIssues({ currencyCode: 'USD', exchangeRate: '25400.5' })).toEqual([]);
    expect(findEntryRateIssues({ currencyCode: 'VND', exchangeRate: '0' })).toEqual([]);
  });
});

describe('applyRounding (QT-03 e)', () => {
  const foreign = (side: 'debit' | 'credit', dong: number, amount: string): IRoundableLine => ({
    debit: side === 'debit' ? dong : 0,
    credit: side === 'credit' ? dong : 0,
    foreignAmount: amount,
    lineExchangeRate: '25400.333',
  });

  it('adds the odd dong to the largest line of the smaller side', () => {
    const lines = [
      foreign('debit', 254_003, '10.00'),
      foreign('credit', 127_002, '5.00'),
      foreign('credit', 127_002, '5.00'),
    ];
    const rounded = applyRounding(lines);
    expect(
      rounded.map(({ debit, credit, roundingAdjusted }) => [debit, credit, roundingAdjusted]),
    ).toEqual([
      [254_004, 0, true],
      [0, 127_002, false],
      [0, 127_002, false],
    ]);
  });

  it('leaves lines alone when the foreign sums differ or a rate differs', () => {
    const unequal = [foreign('debit', 254_003, '10.00'), foreign('credit', 254_000, '9.99')];
    expect(applyRounding(unequal).some(({ roundingAdjusted }) => roundingAdjusted)).toBe(false);
    const mixed = [
      foreign('debit', 254_003, '10.00'),
      { ...foreign('credit', 254_000, '10.00'), lineExchangeRate: '25400' },
    ];
    expect(applyRounding(mixed).map(({ credit }) => credit)).toEqual([0, 254_000]);
  });

  it('leaves an entry in dong alone', () => {
    const dong: IRoundableLine[] = [
      { debit: 10, credit: 0, foreignAmount: null, lineExchangeRate: null },
      { debit: 0, credit: 9, foreignAmount: null, lineExchangeRate: null },
    ];
    expect(applyRounding(dong).map(({ credit }) => credit)).toEqual([0, 9]);
  });
});

describe('totalOf', () => {
  it('adds up the debits', () => {
    expect(totalOf([{ debit: 30_000_000 }, { debit: 3_000_000 }, { debit: 0 }])).toBe(33_000_000);
  });
});

describe('planLineChanges (D-14)', () => {
  it('changes sent lines in place, adds new ones, deletes the rest', () => {
    expect(planLineChanges(['a', 'b', 'c'], [{ id: 'c' }, {}, { id: 'a' }])).toEqual({
      deletedIds: ['b'],
      updated: [
        { id: 'c', lineNo: 1, line: { id: 'c' } },
        { id: 'a', lineNo: 3, line: { id: 'a' } },
      ],
      created: [{ lineNo: 2, line: {} }],
      unknownIds: [],
    });
  });

  it('names an id of another entry, or one sent twice', () => {
    expect(planLineChanges(['a'], [{ id: 'a' }, { id: 'a' }, { id: 'x' }]).unknownIds).toEqual([
      'a',
      'x',
    ]);
  });
});

describe('mergeDocumentInfoIssues', () => {
  const info = (severity: EJournalIssueSeverity, missing: string[]): IJournalIssue => ({
    code: EJournalIssueCode.DocumentInfoMissing,
    severity,
    params: { missing },
  });
  const other: IJournalIssue = {
    code: EJournalIssueCode.EntryUnbalanced,
    severity: EJournalIssueSeverity.Error,
  };

  it('makes one issue of the two, in the order of the form, the stricter severity kept', () => {
    expect(
      mergeDocumentInfoIssues([
        info(EJournalIssueSeverity.Warning, ['documentNumber']),
        other,
        info(EJournalIssueSeverity.Error, ['documentDate', 'documentTypeId']),
      ]),
    ).toEqual([
      {
        code: EJournalIssueCode.DocumentInfoMissing,
        severity: EJournalIssueSeverity.Error,
        params: { missing: ['documentTypeId', 'documentNumber', 'documentDate'] },
      },
      other,
    ]);
  });

  it('leaves a single issue as it is', () => {
    const single = [info(EJournalIssueSeverity.Warning, ['documentNumber']), other];
    expect(mergeDocumentInfoIssues(single)).toEqual(single);
  });
});
