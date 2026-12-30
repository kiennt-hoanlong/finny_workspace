import {
  EJournalEntryStatus,
  EJournalHistoryAction,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  EMisaExportBlockerCode,
  EMisaExportNoticeCode,
  GENERAL_JOURNAL_PAGE_SIZE,
} from '@finny/shared';

import { postedJournalEntryDetailFixture } from './journal-fixtures';

import type {
  IBookPrintHead,
  ICancelledEntriesPrint,
  ICodedRef,
  IGeneralJournalLine,
  IGeneralJournalPrint,
  IJournalEntryListItem,
  IJournalEntryPrint,
  IJournalHistoryEntry,
  ILedgerIntegrity,
  IMisaExport,
  IMisaExportCheck,
  IMisaNewPartners,
} from '@finny/shared';

import type { IGeneralJournalPage } from '@/features/journal-book';
import type { IPaginatedResponse } from '@/lib';

const accountant = { id: 'u-ketoan', name: 'Trần Thị Bình' };
const chiefAccountant = { id: 'u-kt', name: 'Nguyễn Minh Khoa' };

const account = (code: string, name: string): ICodedRef => ({ id: `acc-${code}`, code, name });

const cash = account('111', 'Tiền mặt');
const bank = account('1121', 'Tiền gửi ngân hàng VND');
const inputVat = account('133', 'Thuế GTGT được khấu trừ');
const payable = account('331', 'Phải trả cho người bán');
const supplies = account('6423', 'Chi phí đồ dùng văn phòng');
const services = account('6427', 'Chi phí dịch vụ mua ngoài');

type TEntryPart = Omit<
  IGeneralJournalLine,
  'lineNo' | 'lineId' | 'account' | 'contraAccountText' | 'debit' | 'credit'
>;

/** What the lines of one entry share. `no` is the rank of its numbers, `postedDay` the day it was posted. */
const entryOf = (no: number, day: string, postedDay: string, description: string): TEntryPart => ({
  entryId: `je-${no}`,
  entryNumber: `BT-2027-0000${no}`,
  postingDate: day,
  documentNumber: `PKT-2027-0000${no}`,
  documentDate: day,
  description,
  postedAt: `${postedDay}T03:15:00.000Z`,
  missingAttachment: false,
  needsMisaReexport: false,
  payrollMasked: false,
  misa: null,
});

const debitOf = (
  entry: TEntryPart,
  lineNo: number,
  target: ICodedRef,
  contra: string,
  amount: number,
): IGeneralJournalLine => ({
  ...entry,
  lineNo,
  lineId: `${entry.entryId}-line-${lineNo}`,
  account: target,
  contraAccountText: contra,
  debit: amount,
  credit: 0,
});

const creditOf = (
  entry: TEntryPart,
  lineNo: number,
  target: ICodedRef,
  contra: string,
  amount: number,
): IGeneralJournalLine => ({
  ...debitOf(entry, lineNo, target, contra, 0),
  credit: amount,
});

// The rent was posted two days after its date, and still has no file.
const rent = {
  ...entryOf(2, '2027-01-12', '2027-01-14', 'Thuê văn phòng tháng 1'),
  missingAttachment: true,
};
const repayment = entryOf(3, '2027-01-15', '2027-01-18', 'Trả nợ Minh An');
const bookkeeping = entryOf(4, '2027-01-20', '2027-01-20', 'Phí dịch vụ kế toán tháng 1');
const stationery = entryOf(5, '2027-01-22', '2027-01-22', 'Mua văn phòng phẩm');
const reversal = entryOf(6, '2027-01-25', '2027-01-25', 'Đảo BT-2027-00005');

/** Figma 738:45410: "Sổ Nhật ký chung" of Mindra over 01/2027, in the order of QT-38. */
export const generalJournalLineFixtures: IGeneralJournalLine[] = [
  debitOf(rent, 1, services, '331', 30_000_000),
  debitOf(rent, 2, inputVat, '331', 3_000_000),
  creditOf(rent, 3, payable, '6427, 133', 33_000_000),
  debitOf(repayment, 1, payable, '1121', 25_000_000),
  creditOf(repayment, 2, bank, '331', 25_000_000),
  debitOf(bookkeeping, 1, services, '331', 2_000_000),
  debitOf(bookkeeping, 2, inputVat, '331', 200_000),
  creditOf(bookkeeping, 3, payable, '6427, 133', 2_200_000),
  debitOf(stationery, 1, supplies, '111', 4_000_000),
  creditOf(stationery, 2, cash, '6423', 4_000_000),
  debitOf(reversal, 1, cash, '6423', 4_000_000),
  creditOf(reversal, 2, supplies, '111', 4_000_000),
];

/** Twelve lines on one page, 68.200.000 on each side. */
export const generalJournalPageFixture: IGeneralJournalPage = {
  items: generalJournalLineFixtures,
  meta: {
    page: 1,
    limit: GENERAL_JOURNAL_PAGE_SIZE,
    total: 12,
    totalPages: 1,
    range: { from: '2027-01-01', to: '2027-01-31' },
    totalDebit: 68_200_000,
    totalCredit: 68_200_000,
    includesHiddenPay: false,
    needsMisaReexportCount: 0,
    companyHasEntries: true,
    canExportMisa: true,
  },
};

/** UC 4.7, 8b: the company has entries, and the filters keep none of their lines. */
export const generalJournalNoMatchPageFixture: IGeneralJournalPage = {
  items: [],
  meta: {
    ...generalJournalPageFixture.meta,
    total: 0,
    totalPages: 0,
    totalDebit: 0,
    totalCredit: 0,
  },
};

/** UC 4.7, 8a: a company that has no entry yet, in any status. */
export const generalJournalNoEntriesPageFixture: IGeneralJournalPage = {
  items: [],
  meta: { ...generalJournalNoMatchPageFixture.meta, companyHasEntries: false },
};

const draft: IJournalEntryListItem = {
  id: 'je-draft-1',
  status: EJournalEntryStatus.Draft,
  entryNumber: null,
  postingDate: '2027-01-28',
  documentNumber: null,
  expectedDocumentNumber: 'PKT-2027-00015',
  description: 'Phí dịch vụ kế toán tháng 1',
  totalAmount: 5_500_000,
  cancelledBy: null,
  cancelledAt: null,
  cancelReason: null,
  needsMisaReexport: false,
  payrollMasked: false,
};

/**
 * Figma 1475:254875: the four entries of fiscal year 2027 that are not on the books, in the order of
 * UC 4.7 bước 10: the drafts, the newest day first, then the cancelled ones by number. The numbers
 * are those of the design, which draws BT-2027-00003 on the journal as well.
 */
export const journalEntryListFixtures: IJournalEntryListItem[] = [
  {
    ...draft,
    id: 'je-draft-2',
    postingDate: '2027-01-31',
    expectedDocumentNumber: null,
    description: 'Trả tiền dịch vụ phần mềm',
    totalAmount: 12_700_000,
  },
  draft,
  {
    ...draft,
    id: 'je-cancelled-1',
    status: EJournalEntryStatus.Cancelled,
    entryNumber: 'BT-2027-00003',
    postingDate: '2027-01-15',
    documentNumber: 'PKT-2027-00003',
    expectedDocumentNumber: null,
    description: 'Chi cá nhân ghi nhầm vào chi phí',
    totalAmount: 4_000_000,
    cancelledBy: chiefAccountant,
    cancelledAt: '2027-01-20T02:30:00.000Z',
    cancelReason: 'Chi cá nhân ghi nhầm',
  },
  {
    ...draft,
    id: 'je-cancelled-2',
    status: EJournalEntryStatus.Cancelled,
    entryNumber: 'BT-2027-00007',
    postingDate: '2027-01-26',
    documentNumber: 'PKT-2027-00007',
    expectedDocumentNumber: null,
    description: 'Chi tiếp khách tháng 1',
    totalAmount: 2_500_000,
    cancelledBy: chiefAccountant,
    cancelledAt: '2027-01-27T08:20:00.000Z',
    cancelReason: 'Ghi trùng hóa đơn',
  },
];

export const journalEntryListPageFixture: IPaginatedResponse<IJournalEntryListItem> = {
  items: journalEntryListFixtures,
  meta: { page: 1, limit: GENERAL_JOURNAL_PAGE_SIZE, total: 4, totalPages: 1 },
};

/** Who printed, and when, on every print of the fixtures. */
export const bookPrintHeadFixture: IBookPrintHead = {
  companyName: 'Mindra',
  printedBy: accountant.name,
  printedAt: '2027-01-31T10:00:00.000Z',
};

/** Figma 1827:349092: "In" of the journal above, whose period is still open. */
export const generalJournalPrintFixture: IGeneralJournalPrint = {
  ...bookPrintHeadFixture,
  range: { from: '2027-01-01', to: '2027-01-31' },
  filters: { account: null, documentType: null, partner: null, employee: null, createdBy: null },
  hasOpenPeriod: true,
  lines: generalJournalLineFixtures.map((line) => ({
    entryId: line.entryId,
    entryNumber: line.entryNumber,
    lineNo: line.lineNo,
    postingDate: line.postingDate,
    documentNumber: line.documentNumber,
    description: line.description,
    accountCode: line.account.code,
    debit: line.debit,
    credit: line.credit,
  })),
  totalDebit: 68_200_000,
  totalCredit: 68_200_000,
  includesHiddenPay: false,
};

/** Figma 3424:604307: "In phiếu kế toán" of the posted rent. */
export const journalEntryPrintFixture: IJournalEntryPrint = {
  ...bookPrintHeadFixture,
  entry: postedJournalEntryDetailFixture,
};

/** Figma 1827:349973: "In" of the other tab, the two cancelled entries of 2027 by number. */
export const cancelledEntriesPrintFixture: ICancelledEntriesPrint = {
  ...bookPrintHeadFixture,
  fiscalYear: 2027,
  entries: journalEntryListFixtures
    .filter(({ status }) => status === EJournalEntryStatus.Cancelled)
    .map((entry) => ({
      id: entry.id,
      entryNumber: entry.entryNumber,
      postingDate: entry.postingDate,
      documentTypeName: 'Phiếu kế toán',
      documentNumber: entry.documentNumber,
      description: entry.description,
      totalAmount: entry.totalAmount,
      cancelledBy: entry.cancelledBy,
      cancelledAt: entry.cancelledAt,
      cancelReason: entry.cancelReason,
    })),
};

/** The rent of the journal above: drafted by the accountant, posted by the chief accountant. */
export const journalHistoryFixture: IJournalHistoryEntry[] = [
  {
    id: 'al-2',
    action: EJournalHistoryAction.Post,
    actor: chiefAccountant,
    at: '2027-01-14T03:15:00.000Z',
  },
  {
    id: 'al-1',
    action: EJournalHistoryAction.Create,
    actor: accountant,
    at: '2027-01-12T02:15:30.123Z',
  },
];

/** MISA has every partner of the period: the export dialog reminds of nothing. */
export const misaNewPartnersFixture: IMisaNewPartners = { hasNewPartners: false };

/** 01/2027 of Mindra can be exported as it is: the five entries of the journal above. */
export const misaExportCheckFixture: IMisaExportCheck = {
  entryCount: 5,
  lineCount: 12,
  blockers: [],
  notices: [],
};

const nothingToExport = { ...misaExportCheckFixture, entryCount: 0, lineCount: 0 };
const periodBlocker = { accountCode: null, postingDate: null };

/** UC 4.7, 11a: the period has no posted entry. */
export const misaExportCheckNoEntriesFixture: IMisaExportCheck = {
  ...nothingToExport,
  blockers: [{ ...periodBlocker, code: EMisaExportBlockerCode.NoEntries }],
};

/** UC 4.7, 11d: only new entries were asked for, and every one was exported before. */
export const misaExportCheckNothingNewFixture: IMisaExportCheck = {
  ...nothingToExport,
  blockers: [{ ...periodBlocker, code: EMisaExportBlockerCode.NothingNew }],
};

/** UC 4.7, 11c: one account of each kind, each on a line of its own. */
export const misaExportCheckAccountsFixture: IMisaExportCheck = {
  ...misaExportCheckFixture,
  blockers: [
    {
      code: EMisaExportBlockerCode.AccountMappingUnconfirmed,
      accountCode: '3386',
      postingDate: null,
    },
    {
      code: EMisaExportBlockerCode.AccountRuleMissing,
      accountCode: '221',
      postingDate: '2027-01-15',
    },
  ],
};

/** UC 4.7, 11e: 06/2026 was entered after the fact. The user is asked, and may go on. */
export const misaExportCheckCatchUpFixture: IMisaExportCheck = {
  entryCount: 3,
  lineCount: 8,
  blockers: [],
  notices: [{ code: EMisaExportNoticeCode.CatchUpPeriod }],
};

/** The first export of Mindra: the whole of 01/2027, as `accountingOverviewFixture` names it. */
export const misaExportFixture: IMisaExport = {
  id: 'mx-1',
  exportNo: 1,
  periodId: 'ap-2027-01',
  onlyNew: false,
  entryCount: 5,
  lineCount: 12,
  manualEntryCount: 0,
  fileName: 'MDR-01-2027-20270128-1530.xlsx',
  exportedBy: accountant,
  exportedAt: '2027-01-28T08:30:00.000Z',
};

export const misaExportPageFixture: IPaginatedResponse<IMisaExport> = {
  items: [misaExportFixture],
  meta: { page: 1, limit: GENERAL_JOURNAL_PAGE_SIZE, total: 1, totalPages: 1 },
};

/** What `GET /misa-exports/:id/file` answers with: the bytes are not a real workbook. */
export const MISA_EXPORT_FILE_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const misaExportFileFixture = 'PK misa export';

/** The check of last night found nothing: no notice above the books. */
export const ledgerIntegrityFixture: ILedgerIntegrity = {
  lastRun: { kind: ELedgerIntegrityRunKind.Nightly, finishedAt: '2027-01-28T16:00:40.000Z' },
  openIncidents: [],
};

/** UC 4.7, 2b: an entry of 10/2027 no longer matches its checksum, and nobody has resolved it. */
export const ledgerIntegrityIncidentFixture: ILedgerIntegrity = {
  lastRun: { kind: ELedgerIntegrityRunKind.Nightly, finishedAt: '2027-11-02T16:00:40.000Z' },
  openIncidents: [
    {
      id: 'inc-1',
      checkType: ELedgerCheckType.EntryChecksum,
      period: { id: 'ap-2027-10', startDate: '2027-10-01', endDate: '2027-10-31' },
      openedAt: '2027-11-02T16:00:40.000Z',
    },
  ],
};
