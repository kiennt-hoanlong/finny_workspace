import {
  EJournalEntryStatus,
  EMisaEntryAction,
  EMisaEntryLabel,
  EMisaEntryState,
} from '@finny/shared';

import { generalJournalPageFixture } from './journal-book-fixtures';
import { postedJournalEntryDetailFixture, postedJournalEntryFixture } from './journal-fixtures';

import type {
  IJournalEntry,
  IJournalEntryDetail,
  IJournalEntryLine,
  IMisaClosingResult,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryStanding,
  IMisaEntryTaken,
  IMisaOpenEntry,
} from '@finny/shared';

import type { IGeneralJournalPage } from '@/features/journal-book';

const chiefAccountant = { id: 'u-kt', name: 'Nguyễn Minh Khoa' };
const officeAccount = { id: 'acc-6422', code: '6422', name: 'Chi phí vật liệu quản lý' };

const [rentLine, bankLine] = postedJournalEntryFixture.lines as [
  IJournalEntryLine,
  IJournalEntryLine,
];

/** Neither the cash flow nor what may be done with the original is told of this version. */
const misaEntry: IJournalEntryDetail = {
  ...postedJournalEntryDetailFixture,
  needsMisaReexport: false,
  related: [],
  cashFlowLines: [],
  allowedActions: [],
};

/** BT-2027-00001 in the MISA version, closed, and the same as the original. */
export const misaEntryDetailFixture: IMisaEntryDetail = {
  version: 1,
  originalChanges: 0,
  entry: misaEntry,
  standing: { state: EMisaEntryState.Closed, labels: [] },
  original: null,
  allowedActions: [EMisaEntryAction.Edit],
};

/** The rent on two accounts, as MISA has it: edited on 26/01/2027 (UC 4.18). */
export const editedMisaEntryDetailFixture: IMisaEntryDetail = {
  ...misaEntryDetailFixture,
  version: 2,
  entry: {
    ...misaEntry,
    updatedBy: chiefAccountant,
    updatedAt: '2027-01-26T02:05:00.000Z',
    lines: [
      { ...rentLine, id: 'ml-1', debit: 20_000_000 },
      { ...rentLine, id: 'ml-2', lineNo: 2, account: officeAccount, debit: 10_000_000 },
      { ...bankLine, id: 'ml-3', lineNo: 3, contraAccountText: '6422, 6427' },
    ],
  },
  standing: { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.Edited] },
  allowedActions: [EMisaEntryAction.Edit, EMisaEntryAction.TakeOriginal],
};

const amendedOriginal: IJournalEntry = {
  ...postedJournalEntryFixture,
  revisionCount: 1,
  version: 3,
  totalAmount: 32_000_000,
  lines: [
    { ...rentLine, debit: 32_000_000 },
    { ...bankLine, credit: 32_000_000 },
  ],
};

/** Edited here, then the original was amended: the two are compared (UC 4.20 bước 2). */
export const outdatedMisaEntryDetailFixture: IMisaEntryDetail = {
  ...editedMisaEntryDetailFixture,
  originalChanges: 1,
  standing: {
    state: EMisaEntryState.Open,
    labels: [EMisaEntryLabel.Edited, EMisaEntryLabel.OriginalChanged],
  },
  original: amendedOriginal,
  allowedActions: [EMisaEntryAction.Keep, EMisaEntryAction.TakeOriginal],
};

const cancelledOriginal: IJournalEntry = {
  ...postedJournalEntryFixture,
  status: EJournalEntryStatus.Cancelled,
  cancelledBy: chiefAccountant,
  cancelledAt: '2027-01-27T03:30:00.000Z',
  cancelReason: 'Hợp đồng thuê bị hủy',
};

/** Edited here, then the original was cancelled: there is nothing left to keep (UC 4.20 bước 2). */
export const orphanMisaEntryDetailFixture: IMisaEntryDetail = {
  ...outdatedMisaEntryDetailFixture,
  entry: { ...outdatedMisaEntryDetailFixture.entry, status: EJournalEntryStatus.Cancelled },
  original: cancelledOriginal,
  allowedActions: [EMisaEntryAction.TakeOriginal],
};

export const misaEntryTakenFixture: IMisaEntryTaken = {
  detail: { ...misaEntryDetailFixture, version: 3 },
};

export const misaEntryHistoryFixture: IMisaEntryHistoryLine[] = [
  {
    id: 'mh-1',
    action: EMisaEntryAction.Edit,
    actor: chiefAccountant,
    at: '2027-01-26T02:05:00.000Z',
  },
];

/** What the entries of the journal are in the MISA version; the rest are closed, with no label. */
const STANDINGS: Record<string, IMisaEntryStanding> = {
  'je-2': {
    state: EMisaEntryState.Open,
    labels: [EMisaEntryLabel.Edited, EMisaEntryLabel.OriginalChanged],
  },
  'je-4': { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.LeftOpen] },
  'je-5': { state: EMisaEntryState.Closed, labels: [EMisaEntryLabel.NeedsReexport] },
};

/** Figma 1680:304636: the same twelve lines in the MISA version, with the state of their entries. */
export const misaGeneralJournalPageFixture: IGeneralJournalPage = {
  ...generalJournalPageFixture,
  items: generalJournalPageFixture.items.map((line) => ({
    ...line,
    misa: STANDINGS[line.entryId] ?? { state: EMisaEntryState.Closed, labels: [] },
  })),
};

/** An entry "Chốt version MISA" lists: open, the same as its original, unless `over` says otherwise. */
export const makeMisaOpenEntry = (over: Partial<IMisaOpenEntry> = {}): IMisaOpenEntry => ({
  id: 'mo-4',
  entryNumber: 'BT-2027-00004',
  postingDate: '2027-01-20',
  description: 'Mua máy chủ theo hợp đồng Orbis',
  totalAmount: 25_500_000,
  standing: { state: EMisaEntryState.Open, labels: [] },
  version: 0,
  originalChanges: 0,
  ...over,
});

const originalChanged: IMisaEntryStanding = {
  state: EMisaEntryState.Open,
  labels: [EMisaEntryLabel.OriginalChanged],
};

/** Figma 1680:304637: the six entries of 01/2027 still open. Two wait for the choice of UC 4.20. */
export const misaOpenEntriesFixture: IMisaOpenEntry[] = [
  makeMisaOpenEntry({
    id: 'mo-1',
    entryNumber: 'BT-2027-00001',
    postingDate: '2027-01-12',
    description: 'Thuê văn phòng tháng 1',
    totalAmount: 35_200_000,
    standing: { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.Edited] },
    version: 1,
  }),
  makeMisaOpenEntry({
    id: 'mo-2',
    entryNumber: 'BT-2027-00002',
    postingDate: '2027-01-15',
    description: 'Trả nợ Minh An',
    totalAmount: 25_000_000,
    standing: originalChanged,
    version: 1,
    originalChanges: 1,
  }),
  makeMisaOpenEntry(),
  makeMisaOpenEntry({
    id: 'mo-3',
    entryNumber: 'BT-2027-00003',
    postingDate: '2027-01-22',
    description: 'Mua văn phòng phẩm',
    totalAmount: 4_000_000,
    standing: originalChanged,
    version: 2,
    originalChanges: 1,
  }),
  makeMisaOpenEntry({
    id: 'mo-10',
    entryNumber: 'BT-2027-00010',
    postingDate: '2027-01-24',
    description: 'Mua mực in tháng 1',
    totalAmount: 4_000_000,
  }),
  makeMisaOpenEntry({
    id: 'mo-11',
    entryNumber: 'BT-2027-00011',
    postingDate: '2027-01-25',
    description: 'Đảo BT-2027-00010',
    totalAmount: 4_000_000,
  }),
];

/** BT-2027-00001 left open, with the two that wait for a choice. */
export const misaClosingResultFixture: IMisaClosingResult = {
  periodId: 'ap-2027-01',
  closedCount: 3,
  leftOpenCount: 3,
};
