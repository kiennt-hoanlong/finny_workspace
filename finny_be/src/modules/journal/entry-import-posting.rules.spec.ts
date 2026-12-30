import { EJournalIssueCode, EJournalIssueSeverity, IJournalIssue } from '@finny/shared';
import { toDateColumn } from '../../database/date-column';
import {
  compareForNumbers,
  describePosting,
  placeImportIssues,
  readLoggedPosting,
} from './entry-import-posting.rules';
import type { IPostedDraft } from './journal-batch-posting.service';

const postedAs = (id: string, entryNumber: string): IPostedDraft => ({
  id,
  entryNumber,
  documentNumber: `PC-${id}`,
  isDocumentNumberGiven: false,
});

describe('compareForNumbers', () => {
  it('goes by the posting date, then by the row of the file', () => {
    const drafts = [
      { postingDate: toDateColumn('2025-08-01'), entryImportRow: 2 },
      { postingDate: toDateColumn('2025-07-05'), entryImportRow: 9 },
      { postingDate: toDateColumn('2025-07-05'), entryImportRow: 4 },
    ];

    expect(drafts.sort(compareForNumbers).map(({ entryImportRow }) => entryImportRow)).toEqual([
      4, 9, 2,
    ]);
  });
});

describe('describePosting', () => {
  const DRAFTS = [
    { id: 'a', fiscalYearId: 'fy-2025' },
    { id: 'b', fiscalYearId: 'fy-2025' },
    { id: 'c', fiscalYearId: 'fy-2026' },
  ];

  it('has a range for each year, in the order the numbers were given', () => {
    expect(
      describePosting(
        [
          postedAs('a', 'BT-2025-00004'),
          postedAs('b', 'BT-2025-00005'),
          postedAs('c', 'BT-2026-00001'),
        ],
        DRAFTS,
      ),
    ).toEqual({
      postedCount: 3,
      entryNumbers: [
        { first: 'BT-2025-00004', last: 'BT-2025-00005' },
        { first: 'BT-2026-00001', last: 'BT-2026-00001' },
      ],
    });
  });

  it('is nothing when no draft was posted', () => {
    expect(describePosting([], DRAFTS)).toBeNull();
  });

  it('reads back from the log what `markPosted` wrote', () => {
    const entryNumbers = [{ first: 'BT-2025-00001', last: 'BT-2025-00002' }];
    expect(readLoggedPosting({ entryCount: 2, entryNumbers })).toEqual({
      postedCount: 2,
      entryNumbers,
    });
    expect(readLoggedPosting(undefined)).toBeNull();
    expect(readLoggedPosting({ entryCount: 2 })).toBeNull();
  });
});

describe('placeImportIssues (5a)', () => {
  const issueOf = (over: Partial<IJournalIssue>): IJournalIssue => ({
    code: EJournalIssueCode.LineDimensionRequired,
    severity: EJournalIssueSeverity.Error,
    field: 'departmentId',
    params: { accountCode: '6427', dimension: 'DEPARTMENT' },
    ...over,
  });

  /** Rows 5 and 6 of the file, then a line typed since, then a row of another file. */
  const DRAFT = {
    id: 'draft-1',
    documentNumber: 'PC00008',
    entryImportRow: 5,
    lines: [
      { id: 'l1', entryImportRow: 5 },
      { id: 'l2', entryImportRow: 5 },
      { id: 'l3', entryImportRow: 6 },
      { id: 'l4', entryImportRow: 6 },
      { id: 'l5', entryImportRow: null },
      { id: 'l6', entryImportRow: 3 },
    ],
  };
  const CONTEXT = {
    fileNames: new Map([['l6', 'so-nhat-ky-chung-08-2025.xlsx']]),
    hiddenLineIds: new Set<string>(),
  };

  const rowsOf = (...args: Parameters<typeof placeImportIssues>) =>
    placeImportIssues(...args).map(({ row }) => row);

  const placesOf = (issues: IJournalIssue[]) =>
    rowsOf([{ id: 'draft-1', issues }], [DRAFT], CONTEXT).map(({ rowNo, fileName }) => [
      rowNo,
      fileName,
    ]);

  it('says which line of the draft it is about, or none', () => {
    const { DocumentInfoMissing } = EJournalIssueCode;
    const issues = [issueOf({ code: DocumentInfoMissing }), issueOf({ lineNo: 4 })];
    expect(
      placeImportIssues([{ id: 'draft-1', issues }], [DRAFT], CONTEXT).map(({ lineId }) => lineId),
    ).toEqual([null, 'l4']);
  });

  it('points at the row of the line at fault', () => {
    expect(placesOf([issueOf({ lineNo: 1 }), issueOf({ lineNo: 4 })])).toEqual([
      [5, null],
      [6, null],
    ]);
  });

  it('points at the first row of the document for the whole draft, and for a line typed since', () => {
    const { DocumentInfoMissing } = EJournalIssueCode;
    expect(
      placesOf([
        issueOf({ code: DocumentInfoMissing, field: undefined, params: { missing: [] } }),
        issueOf({ lineNo: 5 }),
      ]),
    ).toEqual([
      [5, null],
      [5, null],
    ]);
  });

  it('names the file of a row another import added', () => {
    expect(placesOf([issueOf({ lineNo: 6 })])).toEqual([[3, 'so-nhat-ky-chung-08-2025.xlsx']]);
  });

  it('says once what is wrong with both lines of a row', () => {
    expect(placesOf([issueOf({ lineNo: 1 }), issueOf({ lineNo: 2 })])).toEqual([[5, null]]);
    const other = issueOf({ lineNo: 2, params: { accountCode: '6421', dimension: 'DEPARTMENT' } });
    expect(placesOf([issueOf({ lineNo: 1 }), other])).toHaveLength(2);
  });

  it('tells what a line about pay lacks, and not whom the file names there (QT-59 d)', () => {
    const { ImportMarkStanding, LineReferenceInactive } = EJournalIssueCode;
    const mark = { mark: 'DEPARTMENT_UNUSABLE', departmentCode: 'KTX' };
    const reference = { accountCode: '6421', reference: 'KTX' };
    const issues = [1, 3].flatMap((lineNo) => [
      issueOf({ lineNo }),
      issueOf({ lineNo, code: ImportMarkStanding, params: mark }),
      issueOf({ lineNo, code: LineReferenceInactive, params: reference }),
    ]);

    const rows = rowsOf([{ id: 'draft-1', issues }], [DRAFT], {
      ...CONTEXT,
      hiddenLineIds: new Set(['l1']),
    });

    expect(rows.map(({ rowNo, issue: { params } }) => [rowNo, params])).toEqual([
      [5, issueOf({}).params],
      [5, {}],
      [5, { ...reference, reference: null }],
      [6, issueOf({}).params],
      [6, mark],
      [6, reference],
    ]);
  });

  it('keeps the order of the file, and names each draft as it is now', () => {
    const later = { ...DRAFT, id: 'draft-2', documentNumber: null, entryImportRow: 9, lines: [] };

    const rows = rowsOf(
      [
        { id: 'draft-2', issues: [issueOf({})] },
        { id: 'draft-1', issues: [issueOf({ lineNo: 1 })] },
      ],
      [DRAFT, later],
      CONTEXT,
    );

    expect(
      rows.map(({ entryId, documentNumber, rowNo }) => [entryId, documentNumber, rowNo]),
    ).toEqual([
      ['draft-1', 'PC00008', 5],
      ['draft-2', null, 9],
    ]);
  });
});
