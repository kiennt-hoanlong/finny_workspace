import { EEntryImportMergeRefusal, JOURNAL_LINES_MAX } from '@finny/shared';
import {
  IMPORT_CALENDAR,
  IMPORT_CATALOGUES,
  importChoices,
  importRows,
  TImportCells,
} from '../../testing/entry-import.fixtures';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { checkEntryImportRows } from './entry-import-document.rules';
import {
  composeDuplicatesKey,
  findImportDuplicates,
  IEntryImportKnownEntry,
} from './entry-import-duplicate.rules';

const DRAFT: IEntryImportKnownEntry = {
  id: 'draft-1',
  entryNumber: null,
  voucherTypeId: 'type-Phiếu chi',
  documentDate: '2025-07-05',
  postingDate: '2025-07-05',
  currencyCode: 'VND',
  lineCount: 2,
  totalAmount: 1_000_000,
  importFileName: null,
};

const POSTED: IEntryImportKnownEntry = { ...DRAFT, id: 'posted-1', entryNumber: 'BT-2025-00012' };

interface IFindOptions {
  rows?: TImportCells[];
  /** The draft that takes the rows, by the first of them. */
  merges?: Record<number, string>;
  canEdit?: boolean;
}

const findAll = (
  known: IEntryImportKnownEntry[],
  { rows = [{}], merges = {}, canEdit = true }: IFindOptions = {},
) => {
  const choices = indexEntryImportChoices(
    importChoices({
      merges: Object.entries(merges).map(([rowNo, journalEntryId]) => ({
        rowNo: Number(rowNo),
        journalEntryId,
      })),
    }),
  );
  return findImportDuplicates(
    checkEntryImportRows(importRows(...rows), IMPORT_CATALOGUES, choices).flatMap(
      ({ entries }) => entries,
    ),
    { known: new Map([['PC00001', known]]), periods: IMPORT_CALENDAR.periods, canEdit },
    choices,
  );
};

const find = (
  known: IEntryImportKnownEntry[],
  { into, ...options }: IFindOptions & { into?: string } = {},
) => findAll(known, { ...options, merges: into === undefined ? {} : { 2: into } })[0] ?? null;

describe('entry import: a number the company has already (2k)', () => {
  it('names the entries posted with it, and offers its drafts', () => {
    const other = { ...POSTED, id: 'posted-2', entryNumber: 'BT-2025-00009' };
    const imported = { ...DRAFT, id: 'draft-2', importFileName: 'so-nhat-ky-chung-07-2025.xlsx' };
    expect(find([POSTED, DRAFT, other, imported])).toEqual({
      rowNo: 2,
      documentNumber: 'PC00001',
      voucherTypeName: 'Phiếu chi',
      year: 2025,
      documentDate: '2025-07-05',
      postingDate: '2025-07-05',
      postedEntryNumbers: ['BT-2025-00009', 'BT-2025-00012'],
      drafts: [
        {
          id: 'draft-1',
          importFileName: null,
          documentDate: '2025-07-05',
          postingDate: '2025-07-05',
          totalAmount: 1_000_000,
          refusal: null,
        },
        {
          id: 'draft-2',
          importFileName: 'so-nhat-ky-chung-07-2025.xlsx',
          documentDate: '2025-07-05',
          postingDate: '2025-07-05',
          totalAmount: 1_000_000,
          refusal: null,
        },
      ],
      mergedInto: null,
    });
  });

  it('is about one type and one year of the document date', () => {
    expect(find([])).toBeNull();
    expect(find([{ ...POSTED, voucherTypeId: 'type-Phiếu thu' }])).toBeNull();
    expect(find([{ ...POSTED, documentDate: '2026-07-05' }])).toBeNull();
    // The posting date does not count: this document is of 2025 too.
    expect(
      find([{ ...POSTED, documentDate: '2025-12-30', postingDate: '2026-01-02' }]),
    ).not.toBeNull();
  });

  it('asks nothing for a document without a number or a type of its own', () => {
    expect(find([POSTED], { rows: [{ documentNumber: null }] })).toBeNull();
    expect(find([POSTED], { rows: [{ voucherType: 'Phiếu xuất' }] })).toBeNull();
  });

  it('merges into the draft chosen, whatever its days', () => {
    const later = { ...DRAFT, documentDate: '2025-08-01', postingDate: '2026-01-02' };
    expect(find([later], { into: 'draft-1' })).toMatchObject({ mergedInto: 'draft-1' });
    expect(find([POSTED], { into: 'posted-1' })).toMatchObject({ mergedInto: null });
    expect(find([DRAFT], { into: 'draft-9' })).toMatchObject({ mergedInto: null });
  });

  it.each([
    ['a locked period', { postingDate: '2025-12-31' }, EEntryImportMergeRefusal.PeriodLocked],
    [
      'a day without a period',
      { postingDate: '2026-03-05' },
      EEntryImportMergeRefusal.PeriodLocked,
    ],
    ['another currency', { currencyCode: 'USD' }, EEntryImportMergeRefusal.OtherCurrency],
    [
      'no room for the lines',
      { lineCount: JOURNAL_LINES_MAX - 1 },
      EEntryImportMergeRefusal.TooManyLines,
    ],
  ])('does not merge into a draft with %s', (_, over, refusal) => {
    const found = find([{ ...DRAFT, ...over }], { into: 'draft-1' });
    expect(found).toMatchObject({ drafts: [{ refusal }], mergedInto: null });
  });

  it('counts two lines a row up to the most an entry has', () => {
    const almostFull = { ...DRAFT, lineCount: JOURNAL_LINES_MAX - 4 };
    expect(find([almostFull], { rows: [{}, {}] })).toMatchObject({ drafts: [{ refusal: null }] });
    expect(find([almostFull], { rows: [{}, {}, {}] })).toMatchObject({
      drafts: [{ refusal: EEntryImportMergeRefusal.TooManyLines }],
    });
  });

  it('does not take rows in a currency not in use for rows in dong', () => {
    expect(find([DRAFT], { rows: [{ currency: 'ABC' }] })).toMatchObject({
      drafts: [{ refusal: EEntryImportMergeRefusal.OtherCurrency }],
    });
  });

  it('lets whoever may not edit an entry see it, not add to it', () => {
    expect(find([DRAFT], { into: 'draft-1', canEdit: false })).toMatchObject({
      drafts: [{ refusal: EEntryImportMergeRefusal.EditNotAllowed }],
      mergedInto: null,
    });
    // Why the draft takes the rows of nobody goes first.
    expect(find([{ ...DRAFT, currencyCode: 'USD' }], { canEdit: false })).toMatchObject({
      drafts: [{ refusal: EEntryImportMergeRefusal.OtherCurrency }],
    });
  });

  it('counts the rows of the entries before that go into the same draft', () => {
    // One number, two dates: two entries of the file, each with its own choice.
    const rows = [{}, { documentDate: '06/07/2025' }];
    const roomForOne = { ...DRAFT, lineCount: JOURNAL_LINES_MAX - 2 };
    const other = { ...DRAFT, id: 'draft-2' };
    expect(findAll([roomForOne], { rows, merges: { 2: 'draft-1', 3: 'draft-1' } })).toMatchObject([
      { rowNo: 2, mergedInto: 'draft-1', drafts: [{ refusal: null }] },
      {
        rowNo: 3,
        mergedInto: null,
        drafts: [{ refusal: EEntryImportMergeRefusal.TooManyLines }],
      },
    ]);
    expect(
      findAll([roomForOne, other], { rows, merges: { 2: 'draft-2', 3: 'draft-1' } }),
    ).toMatchObject([{ mergedInto: 'draft-2' }, { mergedInto: 'draft-1' }]);
  });
});

describe('composeDuplicatesKey', () => {
  const keyOf = (known: IEntryImportKnownEntry[], rows: TImportCells[] = [{}]): string =>
    composeDuplicatesKey(
      checkEntryImportRows(
        importRows(...rows),
        IMPORT_CATALOGUES,
        indexEntryImportChoices(importChoices()),
      ),
      new Map([['PC00001', known]]),
    );

  it('is another one once there is one more entry of a number, or one less', () => {
    const keys = [[], [DRAFT], [POSTED], [DRAFT, POSTED]].map((known) => keyOf(known));
    expect(new Set(keys).size).toBe(4);
  });

  it('stays the same when a draft is posted, and in whatever order they are read', () => {
    expect(keyOf([{ ...DRAFT, entryNumber: 'BT-2025-00001' }])).toBe(keyOf([DRAFT]));
    expect(keyOf([POSTED, DRAFT])).toBe(keyOf([DRAFT, POSTED]));
  });

  it('is of the documents of the same type and year alone', () => {
    expect(keyOf([{ ...POSTED, documentDate: '2026-07-05' }])).toBe(keyOf([]));
    expect(keyOf([DRAFT], [{}, {}])).toBe(keyOf([DRAFT]));
  });

  it('counts a document whose account is not chosen yet, which the page tells of too', () => {
    expect(keyOf([DRAFT], [{ misaDebitAccount: '6422' }])).toBe(keyOf([DRAFT]));
  });
});
