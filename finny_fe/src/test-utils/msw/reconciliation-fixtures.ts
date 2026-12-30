import {
  ADMIN_LIST_PAGE_SIZE,
  EApiErrorCode,
  EDiscrepancyField,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EEntrySide,
  ELedgerCheckType,
  ELedgerPartyKind,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  ERunDiscrepancyList,
} from '@finny/shared';

import type {
  IBalanceDiscrepancy,
  IDiscrepancyAttachment,
  IDiscrepancySubject,
  IOpenDiscrepancyGroup,
  IReconciliationRun,
  IReconciliationRunDetail,
  IReconciliationRunRef,
  IUserRef,
  TDiscrepancyPeriod,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

// Figma 385:1426 (UC 4.13) as Mindra sees it from 28/01 to 02/02/2027. Moments are UTC: the runs of
// 23:00 in Vietnam start at 16:00Z.

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Nguyễn Thu Hà' };
const january: TDiscrepancyPeriod = {
  id: 'ap-2027-01',
  startDate: '2027-01-01',
  endDate: '2027-01-31',
};
const RECALCULATION_NOTE =
  'Số dư theo đối tượng cộng hai lần khi ghi sổ lại, các dòng bút toán đúng';

const pageOf = <TItem>(items: TItem[]): IPaginatedResponse<TItem> => ({
  items,
  meta: {
    page: 1,
    limit: ADMIN_LIST_PAGE_SIZE,
    total: items.length,
    totalPages: Math.ceil(items.length / ADMIN_LIST_PAGE_SIZE),
  },
});

const toRunRef = ({
  id,
  kind,
  startedAt,
  triggeredBy,
}: IReconciliationRun): IReconciliationRunRef => ({
  id,
  kind,
  startedAt,
  triggeredBy,
});

/** Frame 1: the nightly run of 28/01/2027 found one line, still open. */
export const nightlyRunFixture: IReconciliationRun = {
  id: 'run-0128',
  kind: EReconciliationRunKind.Nightly,
  status: EReconciliationRunStatus.Done,
  startedAt: '2027-01-28T16:00:00.000Z',
  finishedAt: '2027-01-28T16:05:00.000Z',
  triggeredBy: null,
  discrepancyCount: 1,
  openDiscrepancyCount: 1,
  note: null,
};

/** The night before: nothing differs. */
export const cleanNightlyRunFixture: IReconciliationRun = {
  ...nightlyRunFixture,
  id: 'run-0127',
  startedAt: '2027-01-27T16:00:00.000Z',
  finishedAt: '2027-01-27T16:05:00.000Z',
  discrepancyCount: 0,
  openDiscrepancyCount: 0,
};

/** Not on the design: a run whose three lines are a marked one, a self-closed one and a hidden one. */
export const earlierNightlyRunFixture: IReconciliationRun = {
  ...nightlyRunFixture,
  id: 'run-0126',
  startedAt: '2027-01-26T16:00:00.000Z',
  finishedAt: '2027-01-26T16:05:00.000Z',
  discrepancyCount: 3,
  openDiscrepancyCount: 1,
};

/** Frame 4: "Tính lại số dư từ sổ" of 29/01/2027 09:12, done, nothing differs any more. */
export const recalculationRunFixture: IReconciliationRun = {
  id: 'run-0129-recalculation',
  kind: EReconciliationRunKind.Recalculation,
  status: EReconciliationRunStatus.Done,
  startedAt: '2027-01-29T02:12:00.000Z',
  finishedAt: '2027-01-29T02:13:00.000Z',
  triggeredBy: chiefAccountant,
  discrepancyCount: 0,
  openDiscrepancyCount: 0,
  note: RECALCULATION_NOTE,
};

/** What "Tính lại số dư từ sổ" answers at once: the same run before it ends. */
export const runningRecalculationRunFixture: IReconciliationRun = {
  ...recalculationRunFixture,
  id: 'run-recalculation-running',
  status: EReconciliationRunStatus.Running,
  finishedAt: null,
  discrepancyCount: null,
};

/** Frame 10 (11b): the recalculation failed, the balances are as they were. */
export const failedRecalculationRunFixture: IReconciliationRun = {
  ...recalculationRunFixture,
  id: 'run-recalculation-failed',
  status: EReconciliationRunStatus.Failed,
  discrepancyCount: null,
};

/** Frame 11 (12a): the recalculation is done and one line still differs. */
export const recalculationRunWithRemainderFixture: IReconciliationRun = {
  ...recalculationRunFixture,
  id: 'run-recalculation-remainder',
  discrepancyCount: 1,
  openDiscrepancyCount: 1,
};

/** The run of 31/01/2027: it no longer finds a line of an earlier night, and closes it. */
export const closingNightlyRunFixture: IReconciliationRun = {
  ...cleanNightlyRunFixture,
  id: 'run-0131',
  startedAt: '2027-01-31T16:00:00.000Z',
  finishedAt: '2027-01-31T16:05:00.000Z',
};

/** Frame 5 (2a): the run of 01/02/2027 failed after two minutes. */
export const failedNightlyRunFixture: IReconciliationRun = {
  ...cleanNightlyRunFixture,
  id: 'run-0201',
  status: EReconciliationRunStatus.Failed,
  startedAt: '2027-02-01T16:00:00.000Z',
  finishedAt: '2027-02-01T16:02:00.000Z',
  discrepancyCount: null,
};

/** Frame 5: the chief accountant locks 01/2027 on 02/02/2027 16:30, nothing differs. */
export const periodLockRunFixture: IReconciliationRun = {
  ...cleanNightlyRunFixture,
  id: 'run-0202-period-lock',
  kind: EReconciliationRunKind.PeriodLock,
  startedAt: '2027-02-02T09:30:00.000Z',
  finishedAt: '2027-02-02T09:31:00.000Z',
  triggeredBy: chiefAccountant,
};

/** Frames 1 and 7: the two files of a marking; `EVIDENCE_FILE_TEXT` is what each one holds. */
export const discrepancyAttachmentFixtures: IDiscrepancyAttachment[] = [
  { id: 'da-1', fileName: 'Bien-ban-doi-soat-331.pdf', byteSize: 248_310 },
  { id: 'da-2', fileName: 'Sao-ke-cong-no-DT00150.xlsx', byteSize: 31_744 },
];
export const EVIDENCE_FILE_TEXT = '%PDF-1.7';

const stillOpen = {
  status: EDiscrepancyStatus.Open,
  resolution: null,
  note: null,
  resolvedBy: null,
  resolvedAt: null,
  closedByRun: null,
  attachments: [],
};

/**
 * Frame 1: account 331 of DT00150 in 01/2027. Stored "35.400.000 Có", recomputed "35.200.000 Có":
 * the credit turnover and the closing balance differ, by -200.000.
 */
export const openDiscrepancyFixture: IBalanceDiscrepancy = {
  ...stillOpen,
  id: 'disc-331-open',
  period: january,
  account: { id: 'acc-331', code: '331', name: 'Phải trả cho người bán' },
  party: {
    kind: ELedgerPartyKind.Partner,
    id: 'pt-150',
    code: 'DT00150',
    name: 'Công ty TNHH In Minh Phát',
  },
  payrollMasked: false,
  mismatchedFields: [EDiscrepancyField.Credit, EDiscrepancyField.Closing],
  storedDebit: 0,
  recomputedDebit: 0,
  storedCredit: 35_400_000,
  recomputedCredit: 35_200_000,
  storedClosing: { side: EEntrySide.Credit, amount: 35_400_000 },
  recomputedClosing: { side: EEntrySide.Credit, amount: 35_200_000 },
  differences: { debit: 0, credit: -200_000, closing: -200_000 },
  difference: -200_000,
};

/** Frame 4: the same line once the recalculation closed it. Nobody marked it. */
export const recalculatedDiscrepancyFixture: IBalanceDiscrepancy = {
  ...openDiscrepancyFixture,
  id: 'disc-331-recalculated',
  status: EDiscrepancyStatus.Resolved,
  resolution: EDiscrepancyResolution.Recalculation,
  resolvedAt: '2027-01-29T02:13:00.000Z',
  closedByRun: { ...toRunRef(recalculationRunFixture), note: RECALCULATION_NOTE },
};

/** Frame 11: the line the recalculation itself still finds. */
export const remainingDiscrepancyFixture: IBalanceDiscrepancy = {
  ...openDiscrepancyFixture,
  id: 'disc-331-remaining',
};

/** Marked by hand, with a note and two files: account 131 of DT00087, "12.500.000 Nợ" stored. */
export const manuallyResolvedDiscrepancyFixture: IBalanceDiscrepancy = {
  id: 'disc-131-manual',
  period: january,
  account: { id: 'acc-131', code: '131', name: 'Phải thu của khách hàng' },
  party: {
    kind: ELedgerPartyKind.Partner,
    id: 'pt-087',
    code: 'DT00087',
    name: 'Công ty CP Thương mại Hải Âu',
  },
  payrollMasked: false,
  mismatchedFields: [EDiscrepancyField.Debit, EDiscrepancyField.Closing],
  storedDebit: 12_500_000,
  recomputedDebit: 12_000_000,
  storedCredit: 0,
  recomputedCredit: 0,
  storedClosing: { side: EEntrySide.Debit, amount: 12_500_000 },
  recomputedClosing: { side: EEntrySide.Debit, amount: 12_000_000 },
  differences: { debit: -500_000, credit: 0, closing: -500_000 },
  difference: -500_000,
  status: EDiscrepancyStatus.Resolved,
  resolution: EDiscrepancyResolution.Manual,
  note: 'Số dư theo đối tượng cộng hai lần bút toán BT-2027-00004, đã báo đội phát triển.',
  resolvedBy: chiefAccountant,
  resolvedAt: '2027-01-27T02:05:00.000Z',
  closedByRun: null,
  attachments: discrepancyAttachmentFixtures,
};

/** Closed by itself: a balance of account 1121, without a party, that a later night finds right. */
export const autoClosedDiscrepancyFixture: IBalanceDiscrepancy = {
  id: 'disc-1121-auto',
  period: january,
  account: { id: 'acc-1121', code: '1121', name: 'Tiền gửi ngân hàng VND' },
  party: null,
  payrollMasked: false,
  mismatchedFields: [EDiscrepancyField.Closing],
  storedDebit: 80_000_000,
  recomputedDebit: 80_000_000,
  storedCredit: 30_000_000,
  recomputedCredit: 30_000_000,
  storedClosing: { side: EEntrySide.Debit, amount: 451_000_000 },
  recomputedClosing: { side: EEntrySide.Debit, amount: 450_000_000 },
  differences: { debit: 0, credit: 0, closing: -1_000_000 },
  difference: -1_000_000,
  status: EDiscrepancyStatus.Resolved,
  resolution: EDiscrepancyResolution.Auto,
  note: null,
  resolvedBy: null,
  resolvedAt: '2027-01-31T16:05:00.000Z',
  closedByRun: { ...toRunRef(closingNightlyRunFixture), note: null },
  attachments: [],
};

/** A13: the employees of account 334 as someone who does not see pay gets them, one row for all. */
export const maskedDiscrepancyFixture: IBalanceDiscrepancy = {
  ...stillOpen,
  id: 'disc-334-masked',
  period: january,
  account: { id: 'acc-334', code: '334', name: 'Phải trả người lao động' },
  party: null,
  payrollMasked: true,
  mismatchedFields: [EDiscrepancyField.Credit, EDiscrepancyField.Closing],
  storedDebit: 0,
  recomputedDebit: 0,
  storedCredit: 18_500_000,
  recomputedCredit: 18_000_000,
  storedClosing: { side: EEntrySide.Credit, amount: 18_500_000 },
  recomputedClosing: { side: EEntrySide.Credit, amount: 18_000_000 },
  differences: { debit: 0, credit: -500_000, closing: -500_000 },
  difference: -500_000,
};

/** A run with the lines it found and the lines of earlier runs it closed. */
interface IRunLines {
  run: IReconciliationRun;
  found?: IBalanceDiscrepancy[];
  closed?: IBalanceDiscrepancy[];
}

const nightlyRunLines: IRunLines = { run: nightlyRunFixture, found: [openDiscrepancyFixture] };
const recalculationRunLines: IRunLines = {
  run: recalculationRunFixture,
  closed: [recalculatedDiscrepancyFixture],
};

const RUN_LINES: IRunLines[] = [
  nightlyRunLines,
  { run: cleanNightlyRunFixture },
  {
    run: earlierNightlyRunFixture,
    found: [
      manuallyResolvedDiscrepancyFixture,
      autoClosedDiscrepancyFixture,
      maskedDiscrepancyFixture,
    ],
  },
  recalculationRunLines,
  { run: runningRecalculationRunFixture },
  { run: failedRecalculationRunFixture },
  {
    run: recalculationRunWithRemainderFixture,
    found: [remainingDiscrepancyFixture],
    closed: [recalculatedDiscrepancyFixture],
  },
  { run: closingNightlyRunFixture, closed: [autoClosedDiscrepancyFixture] },
  { run: failedNightlyRunFixture },
  { run: periodLockRunFixture },
];

const toRunDetail = (
  { run, found = [], closed = [] }: IRunLines,
  list: ERunDiscrepancyList,
): IReconciliationRunDetail => {
  const openPeriods = found
    .filter(({ status }) => status === EDiscrepancyStatus.Open)
    .map(({ period }) => period);
  return {
    ...run,
    closedDiscrepancyCount: closed.length,
    openPeriods: openPeriods.filter(
      ({ id }, index) => openPeriods.findIndex((period) => period.id === id) === index,
    ),
    discrepancies: pageOf(list === ERunDiscrepancyList.Closed ? closed : found),
  };
};

/**
 * What `GET /balance-reconciliation/runs/:id` answers for a run of these fixtures, with the lines
 * it found or, with `CLOSED`, the lines it closed. `undefined` for any other id.
 */
export const findReconciliationRunDetailFixture = (
  id: string,
  list: ERunDiscrepancyList = ERunDiscrepancyList.Found,
): IReconciliationRunDetail | undefined => {
  const lines = RUN_LINES.find(({ run }) => run.id === id);
  return lines ? toRunDetail(lines, list) : undefined;
};

/** A line of these fixtures by its id, in the state its fixture gives it. */
export const findDiscrepancyFixture = (id: string): IBalanceDiscrepancy | undefined =>
  RUN_LINES.flatMap(({ found = [], closed = [] }) => [...found, ...closed]).find(
    (line) => line.id === id,
  );

/** Frame 1: the run of 28/01/2027 with its one line. */
export const nightlyRunDetailFixture = toRunDetail(nightlyRunLines, ERunDiscrepancyList.Found);

/** Frame 4: the recalculation with "Dòng chênh lệch đã đóng". */
export const recalculationRunDetailFixture = toRunDetail(
  recalculationRunLines,
  ERunDiscrepancyList.Closed,
);

/** Frame 1: the list as the page opens on the morning of 29/01/2027. */
export const reconciliationRunPageFixture = pageOf([nightlyRunFixture, cleanNightlyRunFixture]);

/** Frame 5: the list on 02/02/2027, once the recalculation closed the line of 28/01. */
export const reconciliationRunHistoryPageFixture = pageOf([
  periodLockRunFixture,
  failedNightlyRunFixture,
  closingNightlyRunFixture,
  recalculationRunFixture,
  { ...nightlyRunFixture, openDiscrepancyCount: 0 },
]);

const toSubject = ({
  period,
  account,
  party,
  payrollMasked,
  mismatchedFields,
  storedDebit,
  recomputedDebit,
  storedCredit,
  recomputedCredit,
  storedClosing,
  recomputedClosing,
  differences,
  difference,
  attachments,
}: IBalanceDiscrepancy): IDiscrepancySubject => ({
  period,
  account,
  party,
  payrollMasked,
  mismatchedFields,
  storedDebit,
  recomputedDebit,
  storedCredit,
  recomputedCredit,
  storedClosing,
  recomputedClosing,
  differences,
  difference,
  attachments,
});

/** Frame 2: the one row of "Dòng chưa xử lý", found by the run of 28/01/2027 only. */
export const openDiscrepancyGroupFixture: IOpenDiscrepancyGroup = {
  ...toSubject(openDiscrepancyFixture),
  discrepancyId: openDiscrepancyFixture.id,
  firstRun: toRunRef(nightlyRunFixture),
  lastRun: toRunRef(nightlyRunFixture),
};

/** A row found three nights in a row, of the employees whose pay the reader does not see. */
export const maskedOpenDiscrepancyGroupFixture: IOpenDiscrepancyGroup = {
  ...toSubject(maskedDiscrepancyFixture),
  discrepancyId: maskedDiscrepancyFixture.id,
  firstRun: toRunRef(earlierNightlyRunFixture),
  lastRun: toRunRef(nightlyRunFixture),
};

export const openDiscrepancyPageFixture = pageOf([openDiscrepancyGroupFixture]);
export const emptyOpenDiscrepancyPageFixture = pageOf<IOpenDiscrepancyGroup>([]);

interface IRefusalFixture {
  status: number;
  body: { code: EApiErrorCode; mentions?: string[] };
}

/**
 * Why "Đánh dấu đã xử lý" and "Tính lại số dư từ sổ" are refused. Answer a request with one:
 * `HttpResponse.json(body, { status })`. The open incident names its check and its period.
 */
export const reconciliationRefusalFixtures = {
  discrepancyNotFound: { status: 404, body: { code: EApiErrorCode.DiscrepancyNotFound } },
  discrepancyAlreadyResolved: {
    status: 409,
    body: { code: EApiErrorCode.DiscrepancyAlreadyResolved },
  },
  discrepancyAttachmentLimit: {
    status: 422,
    body: { code: EApiErrorCode.DiscrepancyAttachmentLimit },
  },
  recalculationRunning: { status: 409, body: { code: EApiErrorCode.RecalculationRunning } },
  ledgerIncidentOpen: {
    status: 409,
    body: {
      code: EApiErrorCode.LedgerIncidentOpen,
      mentions: [ELedgerCheckType.EntryChecksum, '2027-01'],
    },
  },
} satisfies Record<string, IRefusalFixture>;
