import {
  EEntryImportFaultCode,
  EEntryImportStatus,
  EJournalEntryStatus,
  EMergedRowsState,
  IEntryImportSkippedDocument,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { IKeptSkippedDocument, TKeptMergedDocument, toJsonRows } from './entry-import-saved.rules';
import {
  countEntries,
  IEntryImportFacts,
  NO_ENTRIES,
  toEntryImport,
  toEntryImportDetail,
  toMergeTargetView,
} from './entry-import.view';

const { Draft, Posted, Reversed, Cancelled } = EJournalEntryStatus;

const ROW = {
  id: 'import-1',
  storedFile: { fileName: 'so-nhat-ky-chung-07-2025.xlsx' },
  fromMonth: toDateColumn('2025-07-01'),
  toMonth: toDateColumn('2026-12-01'),
  createdBy: { id: 'user-1', name: 'Nguyễn Thị Hà' },
  createdAt: new Date('2027-01-12T03:05:00Z'),
  cancelledAt: null,
  version: 0,
};

const SKIPPED: IEntryImportSkippedDocument = {
  documentNumber: 'PC00004',
  rowNos: [5],
  faults: [
    {
      rowNo: 5,
      code: EEntryImportFaultCode.ForeignAmountTooManyDecimals,
      params: { value: '100.555', decimals: 3, max: 2 },
    },
  ],
  totalAmount: 2_000_000,
};

const KEPT_SKIPPED: IKeptSkippedDocument = { ...SKIPPED, hasPay: true };

const MERGED: TKeptMergedDocument = {
  documentNumber: 'PC00005',
  rowNos: [6, 7],
  totalAmount: 3_000_000,
  hasPay: false,
  journalEntryId: 'entry-9',
};

const FACTS: IEntryImportFacts = {
  counts: { entryCount: 2, draftCount: 2, postedCount: 0 },
  totalAmount: 31_000_000,
  hasPay: true,
  targets: new Map([
    [
      'entry-9',
      {
        entry: { id: 'entry-9', entryNumber: null, documentNumber: 'PC00005', status: Draft },
        rowsState: EMergedRowsState.Removable,
      },
    ],
  ]),
  takenIn: [],
  hasPayrollImport: false,
  lastPosting: null,
};

const detailOf = (canSeePayroll: boolean, facts: Partial<IEntryImportFacts> = {}) =>
  toEntryImportDetail(
    {
      ...ROW,
      rowCount: 9,
      documentCount: 4,
      // As the database answers a JSON column.
      skippedDocuments: toJsonRows([KEPT_SKIPPED]) as Prisma.JsonArray,
      mergedDocuments: toJsonRows([MERGED]) as Prisma.JsonArray,
      lastPostedBy: null,
      lastPostedAt: null,
      cancelledBy: null,
      cancelReason: null,
    },
    { ...FACTS, ...facts },
    { canSeePayroll },
  );

describe('entry import: what the list says of one', () => {
  it('counts its entries by what became of them', () => {
    expect(
      countEntries([
        { status: Draft, count: 1 },
        { status: Posted, count: 4 },
        { status: Reversed, count: 2 },
        { status: Cancelled, count: 1 },
      ]),
    ).toEqual({ entryCount: 8, draftCount: 1, postedCount: 4 });
    // Given one by one too.
    expect(countEntries([Draft, Posted, Draft].map((status) => ({ status, count: 1 })))).toEqual({
      entryCount: 3,
      draftCount: 2,
      postedCount: 1,
    });
    expect(countEntries([])).toEqual(NO_ENTRIES);
  });

  it('has its months, and the status its entries give it', () => {
    const counts = { entryCount: 3, draftCount: 1, postedCount: 2 };
    expect(toEntryImport(ROW, counts)).toEqual({
      id: 'import-1',
      fileName: 'so-nhat-ky-chung-07-2025.xlsx',
      fromMonth: '2025-07',
      toMonth: '2026-12',
      createdBy: { id: 'user-1', name: 'Nguyễn Thị Hà' },
      createdAt: '2027-01-12T03:05:00.000Z',
      status: EEntryImportStatus.PartlyPosted,
      entryCount: 3,
      draftCount: 1,
      postedCount: 2,
      version: 0,
    });
    expect(toEntryImport({ ...ROW, fromMonth: null, toMonth: null }, NO_ENTRIES)).toMatchObject({
      fromMonth: null,
      toMonth: null,
      status: EEntryImportStatus.Draft,
    });
  });
});

describe('entry import: what its page says of pay (QT-59 d)', () => {
  it('tells every total to who may see what people are paid', () => {
    expect(detailOf(true)).toMatchObject({
      totalAmount: 31_000_000,
      payrollMasked: false,
      skipped: [SKIPPED],
      merged: [{ totalAmount: 3_000_000, entry: { id: 'entry-9' } }],
    });
  });

  it('leaves out the total of the import, and the amounts of a document about pay', () => {
    const { skipped, merged, ...detail } = detailOf(false);
    expect(detail).toMatchObject({ totalAmount: null, payrollMasked: true });
    expect(skipped).toEqual([
      {
        documentNumber: 'PC00004',
        rowNos: [5],
        faults: [
          {
            rowNo: 5,
            code: EEntryImportFaultCode.ForeignAmountTooManyDecimals,
            params: { value: null, decimals: 3, max: 2 },
          },
        ],
        totalAmount: null,
      },
    ]);
    expect(merged).toMatchObject([{ totalAmount: 3_000_000 }]);
  });

  it('hides nothing of an import that says nothing of pay', () => {
    expect(detailOf(false, { hasPay: false })).toMatchObject({
      totalAmount: 31_000_000,
      payrollMasked: false,
    });
  });

  it('says that the entry that took the rows is gone', () => {
    expect(detailOf(true, { targets: new Map() })).toMatchObject({
      merged: [{ entry: null, rowsState: EMergedRowsState.TakenOut }],
    });
  });
});

describe('entry import: the entries that took merged rows', () => {
  const amount = (value: number): Prisma.Decimal => new Prisma.Decimal(value);
  const lines = [
    { debit: amount(5_000_000), credit: amount(0), entryImportId: null },
    { debit: amount(0), credit: amount(5_000_000), entryImportId: null },
    { debit: amount(3_000_000), credit: amount(0), entryImportId: 'import-1' },
    { debit: amount(0), credit: amount(3_000_000), entryImportId: 'import-1' },
  ];
  const target = { id: 'entry-9', entryNumber: null, documentNumber: 'PC00005', status: Draft };

  it('are told without their lines, and with what becomes of the rows', () => {
    expect(toMergeTargetView({ ...target, lines }, 'import-1')).toEqual({
      entry: target,
      rowsState: EMergedRowsState.Removable,
    });
    expect(toMergeTargetView({ ...target, status: Posted, lines }, 'import-1').rowsState).toBe(
      EMergedRowsState.Kept,
    );
  });
});
