import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalIssue,
  JOURNAL_AMOUNT_MAX,
} from '@finny/shared';
import {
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
  templateId: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: [],
  attachments: [],
  cashFlowOverrides: [],
};

describe('normalizeEntryHeader (Bảng 4.2a)', () => {
  it('drops a number typed for a system number', () => {
    expect(normalizeEntryHeader(INPUT)).toMatchObject({
      documentNumber: null,
      expectedDocumentNumber: 'PKT-2027-00001',
      description: 'Chi phí tư vấn',
    });
  });

  it('keeps a typed number and forgets the expected one', () => {
    expect(
      normalizeEntryHeader({
        ...INPUT,
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: ' PC-01 ',
      }),
    ).toMatchObject({ documentNumber: 'PC-01', expectedDocumentNumber: null });
  });
});

describe('totalOf', () => {
  it('adds up the debits', () => {
    const lines = [{ debit: 30_000_000 }, { debit: 3_000_000 }, { debit: 0 }];

    expect(totalOf(lines).toFixed()).toBe('33000000');
  });

  it('keeps every dong of a total past what a number holds', () => {
    const lines = Array.from({ length: 11 }, () => ({ debit: JOURNAL_AMOUNT_MAX }));

    expect(totalOf(lines).toFixed()).toBe('10999999999999989');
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
