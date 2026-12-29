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
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryStanding,
  IMisaEntryTaken,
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
