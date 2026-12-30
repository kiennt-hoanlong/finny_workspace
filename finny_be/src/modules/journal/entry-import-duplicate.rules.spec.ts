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
import { findImportDuplicate, IEntryImportKnownEntry } from './entry-import-duplicate.rules';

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

const find = (
  known: IEntryImportKnownEntry[],
  { rows = [{}], into }: { rows?: TImportCells[]; into?: string } = {},
) => {
  const choices = indexEntryImportChoices(
    importChoices(into === undefined ? {} : { merges: [{ rowNo: 2, journalEntryId: into }] }),
  );
  const [document] = checkEntryImportRows(importRows(...rows), IMPORT_CATALOGUES, choices);
  const [entry] = document?.entries ?? [];
  if (entry === undefined) throw new Error('the rows make an entry');
  return findImportDuplicate(
    entry,
    new Map([['PC00001', known]]),
    IMPORT_CALENDAR.periods,
    choices,
  );
};

describe('entry import: a number the company has already (2k)', () => {
  it('names the entries posted with it, and offers its drafts', () => {
    const other = { ...POSTED, id: 'posted-2', entryNumber: 'BT-2025-00009' };
    const imported = { ...DRAFT, id: 'draft-2', importFileName: 'so-nhat-ky-chung-07-2025.xlsx' };
    expect(find([POSTED, DRAFT, other, imported])).toEqual({
      rowNo: 2,
      documentNumber: 'PC00001',
      voucherTypeName: 'Phiếu chi',
      year: 2025,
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
});
