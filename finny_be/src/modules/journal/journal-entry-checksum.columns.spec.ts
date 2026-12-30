import { JournalEntry, JournalEntryLine, Prisma } from '@prisma/client';
import { computeEntryChecksum } from './journal-entry-checksum.rules';

const decimal = (value: string): Prisma.Decimal => new Prisma.Decimal(value);

/** A row of `journal_entries` as Prisma reads it: a column added to the model is added here. */
const ENTRY: JournalEntry = {
  id: '7a1f0000-0000-4000-8000-000000000010',
  companyId: '7a1f0000-0000-4000-8000-000000000001',
  status: 'POSTED',
  kind: 'NORMAL',
  origin: 'MANUAL',
  postingDate: new Date('2027-01-12T00:00:00.000Z'),
  documentDate: new Date('2027-01-12T00:00:00.000Z'),
  fiscalYearId: '7a1f0000-0000-4000-8000-000000000002',
  periodId: '7a1f0000-0000-4000-8000-000000000003',
  documentTypeId: '7a1f0000-0000-4000-8000-000000000004',
  documentNumber: 'PKT-2027-00001',
  expectedDocumentNumber: null,
  documentNumberSource: 'SYSTEM',
  documentSequenceId: '7a1f0000-0000-4000-8000-000000000005',
  documentCycleKey: '2027',
  description: 'Thuê văn phòng tháng 1',
  currencyCode: 'VND',
  exchangeRate: decimal('1'),
  templateId: null,
  inputMode: 'LINE',
  entryNumber: 'BT-2027-00001',
  entryNumberSeq: 1,
  totalAmount: decimal('30000000'),
  postedById: '7a1f0000-0000-4000-8000-000000000006',
  postedAt: new Date('2027-01-12T02:20:00.000Z'),
  checksum: 'f831af2ee477d35daf700907a389cb1b7e7a15cae1438bcb1589905e02e96866',
  checksumVersion: 1,
  revisionCount: 0,
  version: 1,
  reversesEntryId: null,
  reversalBasis: null,
  copiedFromEntryId: null,
  copyKind: null,
  cancelledById: null,
  cancelledAt: null,
  cancelReason: null,
  needsMisaReexport: false,
  payrollImportId: null,
  payrollMonth: null,
  payrollEmployeeId: null,
  entryImportId: null,
  entryImportRow: null,
  payrollSourceMonth: null,
  sourceModule: null,
  sourceDocumentType: null,
  sourceDocumentId: null,
  sourceEvent: null,
  sourceEventKey: '',
  idempotencyKey: null,
  createdById: '7a1f0000-0000-4000-8000-000000000006',
  createdAt: new Date('2027-01-12T02:15:30.123Z'),
  updatedById: '7a1f0000-0000-4000-8000-000000000006',
  updatedAt: new Date('2027-01-12T02:20:00.000Z'),
};

/** A row of `journal_entry_lines`, in the same way. */
const LINE: JournalEntryLine = {
  id: '7a1f0000-0000-4000-8000-000000000011',
  journalEntryId: ENTRY.id,
  companyId: ENTRY.companyId,
  postingDate: ENTRY.postingDate,
  lineNo: 1,
  pairNo: null,
  accountId: '7a1f0000-0000-4000-8000-000000000007',
  debit: decimal('30000000'),
  credit: decimal('0'),
  partnerId: null,
  employeeNameLogSeq: null,
  partnerCodeAtPosting: null,
  employeeId: null,
  departmentId: '7a1f0000-0000-4000-8000-000000000008',
  expenseItemId: '7a1f0000-0000-4000-8000-000000000009',
  deductibleAtPosting: true,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
  suggestedBookRate: null,
  rateOverrideReason: null,
  description: null,
  contraAccountText: '331',
  dueDate: null,
  roundingAdjusted: false,
  entryImportId: null,
  entryImportRow: null,
  misaAccountCode: null,
};

/**
 * The columns of an entry the checksum leaves out (QT-31 e): its id, the status and the
 * cancellation, who changed it last and when, what MISA was given of it, and what is ours rather
 * than the entry's: the month it is the pay of repeats what its import says, until that import is
 * cancelled, and the month of the pay it was made from only hides it from who may not see pay. A
 * column goes on this list only after deciding that changing it must not make the nightly check
 * (QT-31 f) report the entry.
 */
const ENTRY_COLUMNS_LEFT_OUT = [
  'id',
  'status',
  'cancelledById',
  'cancelledAt',
  'cancelReason',
  'updatedById',
  'updatedAt',
  'version',
  'needsMisaReexport',
  'payrollMonth',
  'payrollSourceMonth',
  'expectedDocumentNumber',
  'idempotencyKey',
  'checksum',
  'checksumVersion',
];

/**
 * Of a line: its id, what it repeats from its entry, which change of name was in force when it was
 * posted, and the import its pair came from.
 * - The change of name only picks the name shown (TASK-1419): the employee is in the checksum, and
 *   the names are in the audit log, which has a check of its own. Taking it in would need a new
 *   version for every entry posted so far.
 * - The import is emptied when it is deleted, on the line of a posted entry too (UC 4.17).
 */
const LINE_COLUMNS_LEFT_OUT = [
  'id',
  'journalEntryId',
  'companyId',
  'postingDate',
  'employeeNameLogSeq',
  'entryImportId',
];

interface IWatched<T> {
  row: T;
  /** The columns read from `row` so far. */
  read: Set<string>;
}

const watch = <T extends object>(source: T): IWatched<T> => {
  const read = new Set<string>();
  const row = new Proxy(source, {
    get(target, key, receiver) {
      if (typeof key === 'string') {
        read.add(key);
      }
      const value: unknown = Reflect.get(target, key, receiver);
      return value;
    },
  });
  return { row, read };
};

/**
 * A column added to `journal_entries` or `journal_entry_lines` fails this spec until somebody
 * decides: into the checksum, as `CHECKSUM_VERSION` says how, or onto the list of the columns left
 * out. Without it, a column nobody thought about would be one that can be changed in the database
 * without the nightly check noticing.
 */
describe('the columns behind computeEntryChecksum (QT-31 e)', () => {
  const entry = watch(ENTRY);
  const line = watch(LINE);
  computeEntryChecksum(entry.row, [line.row]);

  it('reads every column of journal_entries that is not on the list of those left out', () => {
    expect([...entry.read, ...ENTRY_COLUMNS_LEFT_OUT].sort()).toEqual(
      Object.values(Prisma.JournalEntryScalarFieldEnum).sort(),
    );
  });

  it('reads every column of journal_entry_lines that is not on the list of those left out', () => {
    expect([...line.read, ...LINE_COLUMNS_LEFT_OUT].sort()).toEqual(
      Object.values(Prisma.JournalEntryLineScalarFieldEnum).sort(),
    );
  });
});
