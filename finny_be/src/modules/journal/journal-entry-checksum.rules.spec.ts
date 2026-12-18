import { Prisma } from '@prisma/client';
import {
  computeEntryChecksum,
  IChecksumEntry,
  IChecksumLine,
} from './journal-entry-checksum.rules';

const decimal = (value: string): Prisma.Decimal => new Prisma.Decimal(value);

const ENTRY: IChecksumEntry = {
  companyId: '7a1f0000-0000-4000-8000-000000000001',
  entryNumber: 'BT-2027-00001',
  entryNumberSeq: 1,
  kind: 'NORMAL',
  origin: 'MANUAL',
  postingDate: new Date('2027-01-12T00:00:00.000Z'),
  fiscalYearId: '7a1f0000-0000-4000-8000-000000000002',
  periodId: '7a1f0000-0000-4000-8000-000000000003',
  documentDate: new Date('2027-01-12T00:00:00.000Z'),
  documentTypeId: '7a1f0000-0000-4000-8000-000000000004',
  documentNumber: 'PKT-2027-00001',
  documentNumberSource: 'SYSTEM',
  documentSequenceId: '7a1f0000-0000-4000-8000-000000000005',
  documentCycleKey: '2027',
  description: 'Thuê văn phòng tháng 1',
  currencyCode: 'VND',
  exchangeRate: decimal('1'),
  exchangeRateId: null,
  rateBankId: null,
  rateDate: null,
  templateId: null,
  inputMode: 'LINE',
  reversesEntryId: null,
  reversalBasis: null,
  copiedFromEntryId: null,
  copyKind: null,
  payrollImportId: null,
  payrollEmployeeId: null,
  sourceModule: null,
  sourceDocumentType: null,
  sourceDocumentId: null,
  sourceEvent: null,
  sourceEventKey: '',
  totalAmount: decimal('30000000'),
  revisionCount: 0,
  createdById: '7a1f0000-0000-4000-8000-000000000006',
  createdAt: new Date('2027-01-12T02:15:30.123Z'),
  postedById: '7a1f0000-0000-4000-8000-000000000006',
  postedAt: new Date('2027-01-12T02:20:00.000Z'),
};

const DEBIT_LINE: IChecksumLine = {
  lineNo: 1,
  pairNo: null,
  accountId: '7a1f0000-0000-4000-8000-000000000007',
  debit: decimal('30000000'),
  credit: decimal('0'),
  partnerId: null,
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
  rateBankId: null,
  exchangeRateId: null,
  rateDate: null,
  suggestedBookRate: null,
  rateOverrideReason: null,
  description: null,
  contraAccountText: '331',
  dueDate: null,
  roundingAdjusted: false,
};

const CREDIT_LINE: IChecksumLine = {
  ...DEBIT_LINE,
  lineNo: 2,
  accountId: '7a1f0000-0000-4000-8000-00000000000a',
  debit: decimal('0'),
  credit: decimal('30000000'),
  partnerId: '7a1f0000-0000-4000-8000-00000000000b',
  partnerCodeAtPosting: 'DT00150',
  departmentId: null,
  expenseItemId: null,
  deductibleAtPosting: null,
  contraAccountText: '6427',
  dueDate: new Date('2027-02-14T00:00:00.000Z'),
};

const LINES = [DEBIT_LINE, CREDIT_LINE];

/**
 * Entries in the database hold checksums made by version 1. When this value changes, the form
 * changed: bump `CHECKSUM_VERSION` and keep the old form, do not update the value.
 */
const CHECKSUM_V1 = '7cab43fec0b6d5a427c0ad423f7ed8ffbb1d4198cbf113af722d563261f724ed';

describe('computeEntryChecksum (QT-31)', () => {
  const checksum = computeEntryChecksum(ENTRY, LINES);

  it('is the same for the same entry, for good', () => {
    expect(checksum).toBe(CHECKSUM_V1);
  });

  it('does not depend on the order the lines are read in, nor on how a number is written', () => {
    expect(computeEntryChecksum(ENTRY, [CREDIT_LINE, DEBIT_LINE])).toBe(checksum);
    expect(
      computeEntryChecksum({ ...ENTRY, exchangeRate: decimal('1.000000') }, [
        { ...DEBIT_LINE, debit: decimal('30000000.00') },
        CREDIT_LINE,
      ]),
    ).toBe(checksum);
  });

  it.each<[string, Partial<IChecksumEntry>]>([
    ['one dong', { totalAmount: decimal('30000001') }],
    ['the posting date', { postingDate: new Date('2027-01-13T00:00:00.000Z') }],
    ['the description', { description: 'Thuê văn phòng tháng 2' }],
    ['the document number', { documentNumber: 'PKT-2027-00002' }],
    ['who posted it', { postedById: '7a1f0000-0000-4000-8000-0000000000ff' }],
    ['the millisecond it was created', { createdAt: new Date('2027-01-12T02:15:30.124Z') }],
    ['an empty basis in place of none', { reversalBasis: '' }],
  ])('changes with %s', (_case, change) => {
    expect(computeEntryChecksum({ ...ENTRY, ...change }, LINES)).not.toBe(checksum);
  });

  it.each<[string, Partial<IChecksumLine>]>([
    ['the partner', { partnerId: null }],
    ['the due date', { dueDate: null }],
    ['an amount', { credit: decimal('29999999') }],
    ['an empty description in place of none', { description: '' }],
  ])('changes with %s of a line', (_case, change) => {
    expect(computeEntryChecksum(ENTRY, [DEBIT_LINE, { ...CREDIT_LINE, ...change }])).not.toBe(
      checksum,
    );
  });

  it('changes when a line is taken away', () => {
    expect(computeEntryChecksum(ENTRY, [DEBIT_LINE])).not.toBe(checksum);
  });
});
