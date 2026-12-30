import { EEntrySide } from '@finny/shared';
import {
  IMPORT_CALENDAR,
  IMPORT_CATALOGUES,
  importChoices,
  importRows,
  TImportCells,
} from '../../testing/entry-import.fixtures';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { checkEntryImportRows } from './entry-import-document.rules';
import { IEntryImportKnownEntry } from './entry-import-duplicate.rules';
import { planEntryImport } from './entry-import-plan.rules';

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

const plan = (
  rows: TImportCells[],
  {
    known = [],
    ...made
  }: { known?: IEntryImportKnownEntry[] } & Parameters<typeof importChoices>[0] = {},
) => {
  const choices = indexEntryImportChoices(importChoices(made));
  return planEntryImport(
    checkEntryImportRows(importRows(...rows), IMPORT_CATALOGUES, choices),
    { known: new Map([['PC00001', known]]), periods: IMPORT_CALENDAR.periods, canEdit: true },
    choices,
  );
};

describe('entry import: what "Lập bút toán Nháp" makes of a file', () => {
  it('leaves out a document with a fault, and one whose account was not chosen (2j)', () => {
    const rows = [
      {},
      { documentNumber: 'PC00002', amount: -1 },
      { documentNumber: 'PC00003', misaDebitAccount: '6422' },
    ];
    const { entries, skipped, isStale } = plan(rows);
    expect(entries.map(({ rowNo }) => rowNo)).toEqual([2]);
    expect(skipped.map(({ documentNumber }) => documentNumber)).toEqual(['PC00002', 'PC00003']);
    expect(isStale).toBe(false);
    const chosen = plan(rows, {
      rows: [{ rowNo: 4, side: EEntrySide.Debit, accountId: 'acc-515' }],
    });
    expect(chosen.entries.map(({ rowNo }) => rowNo)).toEqual([2, 4]);
  });

  it('adds the rows to the draft that was chosen, and makes no entry of them', () => {
    const { entries, merged, isStale } = plan([{}, { documentNumber: 'PC00002' }], {
      known: [DRAFT],
      merges: [{ rowNo: 2, journalEntryId: 'draft-1' }],
    });
    expect(entries.map(({ rowNo }) => rowNo)).toEqual([3]);
    expect(merged).toMatchObject([{ entry: { rowNo: 2 }, journalEntryId: 'draft-1' }]);
    expect(isStale).toBe(false);
  });

  it('is stale when the draft takes them no more, posted or deleted since', () => {
    const merges = [{ rowNo: 2, journalEntryId: 'draft-1' }];
    expect(plan([{}], { merges }).isStale).toBe(true);
    expect(
      plan([{}], { known: [{ ...DRAFT, entryNumber: 'BT-2025-00001' }], merges }).isStale,
    ).toBe(true);
  });

  it('does not mind the choice made for a document that is left out', () => {
    const { isStale, skipped } = plan([{ amount: -1 }], {
      merges: [{ rowNo: 2, journalEntryId: 'draft-1' }],
    });
    expect(skipped).toHaveLength(1);
    expect(isStale).toBe(false);
  });
});
