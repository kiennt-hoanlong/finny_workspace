import {
  EEntryImportColumn,
  EEntryImportFaultCode,
  EEntryImportMarkCode,
  EEntryImportReminderCode,
  EEntryImportStatus,
  EEntrySide,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  EMergedRowsState,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
} from '@finny/shared';

import { journalEntryDetailFixture } from './journal-fixtures';

import type {
  ICancelledEntryImport,
  IEntryImport,
  IEntryImportCheckRef,
  IEntryImportChoices,
  IEntryImportDetail,
  IEntryImportErrorFile,
  IEntryImportIssue,
  IEntryImportListEntry,
  IEntryImportReview,
  IEntryImportSkippedDocument,
  IJournalEntryDetail,
  IMadeEntryImport,
  IPostedEntryImport,
  IUserRef,
  TEntryImportCheckAnswer,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Lê Minh Châu' };
const accountant: IUserRef = { id: 'u-ketoan', name: 'Trần Thị Bình' };

const composePage = <TItem>(items: TItem[]): IPaginatedResponse<TItem> => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: items.length > 0 ? 1 : 0 },
});

/** PC00003 of the file: an amount of 0 on its row 4. */
const skippedPayment: IEntryImportSkippedDocument = {
  documentNumber: 'PC00003',
  rowNos: [4],
  faults: [{ rowNo: 4, code: EEntryImportFaultCode.AmountInvalid, params: {} }],
  totalAmount: null,
};

type TImportSeed = Pick<IEntryImport, 'id' | 'fileName' | 'status' | 'createdAt'> &
  Partial<IEntryImportDetail>;

const composeDetail = (seed: TImportSeed): IEntryImportDetail => ({
  fromMonth: '2025-07',
  toMonth: '2025-07',
  createdBy: chiefAccountant,
  entryCount: 2,
  draftCount: 0,
  postedCount: 0,
  version: 1,
  rowCount: 2,
  documentCount: 2,
  totalAmount: 55_000_000,
  payrollMasked: false,
  skipped: [],
  merged: [],
  takenIn: [],
  hasPayrollImport: false,
  lastPostedBy: null,
  lastPostedAt: null,
  lastPosting: null,
  cancelledBy: null,
  cancelledAt: null,
  cancelReason: null,
  ...seed,
});

/**
 * Design 4.17 bước 4: the file of 07/2025, just taken in. Two documents have a draft each, one went
 * into a draft of before and one was left out.
 */
export const entryImportDraftDetailFixture = composeDetail({
  id: 'ei-2025-07',
  fileName: 'so-nhat-ky-chung-07-2025.xlsx',
  status: EEntryImportStatus.Draft,
  createdAt: '2027-01-12T03:05:00.000Z',
  draftCount: 2,
  rowCount: 6,
  documentCount: 4,
  skipped: [skippedPayment],
  merged: [
    {
      documentNumber: 'PC00004',
      rowNos: [5, 6, 7],
      totalAmount: 9_000_000,
      entry: {
        id: 'je-draft-pc4',
        entryNumber: null,
        documentNumber: 'PC00004',
        status: EJournalEntryStatus.Draft,
      },
      rowsState: EMergedRowsState.Removable,
    },
  ],
});

/** 08/2025 to 09/2025: two of its three entries are posted, one waits. */
export const entryImportPartlyPostedDetailFixture = composeDetail({
  id: 'ei-2025-08',
  fileName: 'so-nhat-ky-chung-08-2025.xlsx',
  status: EEntryImportStatus.PartlyPosted,
  createdAt: '2027-01-11T08:30:00.000Z',
  fromMonth: '2025-08',
  toMonth: '2025-09',
  entryCount: 3,
  draftCount: 1,
  postedCount: 2,
  version: 2,
  rowCount: 3,
  documentCount: 3,
  lastPostedBy: chiefAccountant,
  lastPostedAt: '2027-01-11T08:45:00.000Z',
  lastPosting: {
    postedCount: 2,
    entryNumbers: [{ first: 'BT-2025-00001', last: 'BT-2025-00002' }],
  },
});

/** 10/2025: all posted. */
export const entryImportPostedDetailFixture = composeDetail({
  id: 'ei-2025-10',
  fileName: 'so-nhat-ky-chung-10-2025.xlsx',
  status: EEntryImportStatus.Posted,
  createdBy: accountant,
  createdAt: '2027-01-10T02:10:00.000Z',
  fromMonth: '2025-10',
  toMonth: '2025-10',
  postedCount: 2,
  version: 2,
  lastPostedBy: chiefAccountant,
  lastPostedAt: '2027-01-10T02:30:00.000Z',
});

/** 11/2025: posted, then cancelled as a whole. Its entries keep their numbers. */
export const entryImportCancelledDetailFixture = composeDetail({
  id: 'ei-2025-11',
  fileName: 'so-nhat-ky-chung-11-2025.xlsx',
  status: EEntryImportStatus.Cancelled,
  createdAt: '2027-01-09T07:00:00.000Z',
  fromMonth: '2025-11',
  toMonth: '2025-11',
  version: 3,
  lastPostedBy: chiefAccountant,
  lastPostedAt: '2027-01-09T07:20:00.000Z',
  cancelledBy: accountant,
  cancelledAt: '2027-01-10T01:50:00.000Z',
  cancelReason: 'Nhập nhầm tệp của Orbis',
});

/** Every import Mindra has, newest first. */
export const entryImportDetailFixtures: IEntryImportDetail[] = [
  entryImportDraftDetailFixture,
  entryImportPartlyPostedDetailFixture,
  entryImportPostedDetailFixture,
  entryImportCancelledDetailFixture,
];

/** What the list says of an import: not what only its page has. */
const toImport = (detail: IEntryImportDetail): IEntryImport => ({
  id: detail.id,
  fileName: detail.fileName,
  fromMonth: detail.fromMonth,
  toMonth: detail.toMonth,
  createdBy: detail.createdBy,
  createdAt: detail.createdAt,
  status: detail.status,
  entryCount: detail.entryCount,
  draftCount: detail.draftCount,
  postedCount: detail.postedCount,
  version: detail.version,
});

export const entryImportPageFixture = composePage(entryImportDetailFixtures.map(toImport));

export const emptyEntryImportPageFixture = composePage<IEntryImport>([]);

/** The status of each entry of an import: the drafts last, as the partly posted one has them. */
const statusOf = (
  { status, entryCount, draftCount }: IEntryImportDetail,
  index: number,
): EJournalEntryStatus => {
  if (status === EEntryImportStatus.Cancelled) return EJournalEntryStatus.Cancelled;
  return index >= entryCount - draftCount ? EJournalEntryStatus.Draft : EJournalEntryStatus.Posted;
};

/** The entries of an import, in the order of the file: `je-ei-2025-07-1`, … */
export const composeEntryImportEntryPage = (
  detail: IEntryImportDetail,
): IPaginatedResponse<IEntryImportListEntry> =>
  composePage(
    Array.from({ length: detail.entryCount }, (_, index) => {
      const no = index + 1;
      const status = statusOf(detail, index);
      const isDraft = status === EJournalEntryStatus.Draft;
      return {
        id: `je-${detail.id}-${no}`,
        rowNo: no + 1,
        entryNumber: isDraft ? null : `BT-2025-${String(no).padStart(5, '0')}`,
        documentNumber: `PC0000${no}`,
        postingDate: `${detail.fromMonth ?? '2025-07'}-0${no}`,
        description: `Chi tiền thuê văn phòng đợt ${no}`,
        totalAmount: detail.payrollMasked ? null : 5_000_000 * no,
        status,
      };
    }),
  );

/** Design 4.17, Figma 1680:310882: an account that asks for a department, on row 4 of the file. */
export const entryImportIssueFixture: IEntryImportIssue = {
  entryId: 'je-ei-2025-08-3',
  documentNumber: 'PC00003',
  rowNo: 4,
  fileName: null,
  issue: {
    code: EJournalIssueCode.LineDimensionRequired,
    severity: EJournalIssueSeverity.Warning,
    lineNo: 1,
    params: { accountCode: '6427', dimension: EJournalLineDimension.Department },
  },
};

/** What keeps the drafts of an import from being posted: one of 08/2025 lacks its department. */
export const composeEntryImportIssuePage = ({
  id,
}: Pick<IEntryImport, 'id'>): IPaginatedResponse<IEntryImportIssue> =>
  composePage(id === entryImportPartlyPostedDetailFixture.id ? [entryImportIssueFixture] : []);

/** "Ghi sổ lần nhập" of an import with nothing wrong: every draft it had is posted. */
export const composePostedEntryImport = (detail: IEntryImportDetail): IPostedEntryImport => ({
  entryImport: {
    ...toImport(detail),
    status: EEntryImportStatus.Posted,
    draftCount: 0,
    postedCount: detail.postedCount + detail.draftCount,
    version: detail.version + 1,
  },
  posting: {
    postedCount: detail.draftCount,
    entryNumbers: [{ first: 'BT-2025-00004', last: 'BT-2025-00005' }],
  },
});

/** "Hủy lần nhập" of an import with nothing in the way: its drafts go too. */
export const composeCancelledEntryImport = (detail: IEntryImportDetail): ICancelledEntryImport => ({
  entryImport: {
    ...toImport(detail),
    status: EEntryImportStatus.Cancelled,
    entryCount: detail.entryCount - detail.draftCount,
    draftCount: 0,
    postedCount: 0,
    version: detail.version + 1,
  },
  cancelledCount: detail.postedCount,
});

export const entryImportCheckRefFixture: IEntryImportCheckRef = {
  id: 'eic-1',
  fileName: 'so-nhat-ky-chung-07-2025.xlsx',
};

/**
 * What the check of the file of 07/2025 says: the number of its row 5 is that of a draft, a Finny
 * account that is not that of the old one, a line without its department, a payment left out.
 */
const reviewFixture: IEntryImportReview = {
  ...entryImportCheckRefFixture,
  fromMonth: '2025-07',
  toMonth: '2025-07',
  rowCount: 6,
  documentCount: 4,
  entryCount: 3,
  asks: [],
  matches: [],
  duplicatesKey: 'key-of-pc4',
  duplicates: [
    {
      rowNo: 5,
      documentNumber: 'PC00004',
      voucherTypeName: 'Phiếu chi',
      year: 2025,
      documentDate: '2025-07-04',
      postingDate: '2025-07-04',
      postedEntryNumbers: [],
      drafts: [
        {
          id: 'je-draft-pc4',
          importFileName: null,
          documentDate: '2025-07-04',
          postingDate: '2025-07-31',
          totalAmount: 12_000_000,
          refusal: null,
        },
      ],
      mergedInto: null,
    },
  ],
  reminders: [
    {
      rowNo: 2,
      code: EEntryImportReminderCode.AccountNotInLookup,
      params: { accountCode: '6428', misaAccountCode: '6427' },
    },
  ],
  unkeptChoices: [],
  unusedValues: [
    {
      column: EEntryImportColumn.DebitFundSource,
      accountCodes: ['6427'],
      rows: [{ rowNo: 3, value: 'VCB01' }],
    },
  ],
  marks: [
    {
      rowNo: 3,
      code: EEntryImportMarkCode.DepartmentMissing,
      params: { accountCode: '6427', side: EEntrySide.Debit },
    },
  ],
  skipped: [skippedPayment],
};

/** The check with the choices sent: a number merged makes one entry fewer. */
export const composeEntryImportReview = (
  { merges }: Pick<IEntryImportChoices, 'merges'> = { merges: [] },
): TEntryImportCheckAnswer => ({
  entryImportId: null,
  review: {
    ...reviewFixture,
    entryCount: reviewFixture.entryCount - merges.length,
    duplicates: reviewFixture.duplicates.map((duplicate) => ({
      ...duplicate,
      mergedInto: merges.find(({ rowNo }) => rowNo === duplicate.rowNo)?.journalEntryId ?? null,
    })),
  },
});

export const entryImportReviewFixture = reviewFixture;

export const madeEntryImportFixture: IMadeEntryImport = {
  id: 'ei-2025-07',
  fileName: 'so-nhat-ky-chung-07-2025.xlsx',
  entryCount: 3,
  mergedCount: 0,
  skippedCount: 1,
};

/** The rows left out, as the file had them: a cell for each column of the template. */
export const entryImportErrorFileFixture: IEntryImportErrorFile = {
  fileName: 'so-nhat-ky-chung-07-2025.xlsx',
  skipped: [skippedPayment],
  rows: [
    {
      rowNo: 4,
      cells: ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ column }) => {
        if (column === EEntryImportColumn.DocumentDate) return '03/07/2025';
        if (column === EEntryImportColumn.DocumentNumber) return 'PC00003';
        return column === EEntryImportColumn.Amount ? 0 : null;
      }),
    },
  ],
};

export const entryImportTemplateFixture = 'the template';

export const entryImportFileFixture = 'the file of 07/2025';

/**
 * A draft of the import of 07/2025, on its page: its currency and its expense item are not in use,
 * and its second line came with rows of another file, merged into it.
 */
export const importedDraftDetailFixture: IJournalEntryDetail = {
  ...journalEntryDetailFixture,
  origin: EJournalEntryOrigin.EntryImport,
  entryImport: {
    lines: [
      { lineId: 'jl-1', rowNo: 3, misaAccountCode: '6427' },
      { lineId: 'jl-2', rowNo: 9, misaAccountCode: null },
    ],
    marks: [
      {
        id: 'eim-currency',
        lineId: null,
        fileName: null,
        rowNo: 3,
        code: EEntryImportMarkCode.CurrencyUnusable,
        params: { currencyCode: 'XYZ' },
        canBeDismissed: true,
      },
      {
        id: 'eim-department',
        lineId: 'jl-1',
        fileName: null,
        rowNo: 3,
        code: EEntryImportMarkCode.DepartmentUnusable,
        params: { departmentCode: 'KTX' },
        canBeDismissed: false,
      },
      {
        id: 'eim-fund-source',
        lineId: 'jl-2',
        fileName: 'so-nhat-ky-chung-08-2025.xlsx',
        rowNo: 9,
        code: EEntryImportMarkCode.FundSourceUnusable,
        params: { fundSourceCode: 'VCB99' },
        canBeDismissed: false,
      },
    ],
    issues: [],
    openCount: 3,
  },
};
