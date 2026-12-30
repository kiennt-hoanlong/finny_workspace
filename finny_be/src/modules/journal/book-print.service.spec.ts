import { BOOK_PRINT_ROWS_MAX, EApiErrorCode, ICancelledEntryPrintRow } from '@finny/shared';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AccountLedgerService } from './account-ledger.service';
import { BookPrintService } from './book-print.service';
import { GeneralJournalService } from './general-journal.service';
import { JournalEntryListService } from './journal-entry-list.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { LedgerBalanceTablesService } from './ledger-balance-tables.service';
import { MisaVersionReadService } from './misa-version-read.service';

const ROW: ICancelledEntryPrintRow = {
  id: 'bt-14',
  entryNumber: 'BT-2027-00014',
  postingDate: '2027-01-12',
  documentTypeName: 'Phiếu kế toán',
  documentNumber: 'PKT-2027-00012',
  description: 'Chi phí tư vấn tháng 1',
  totalAmount: 33_000_000,
  cancelledBy: { id: 'kt', name: 'Nguyễn Văn An' },
  cancelledAt: '2027-01-25T02:30:00.000Z',
  cancelReason: 'Ghi trùng',
};

describe('BookPrintService (UC 4.7 bước 7, 10)', () => {
  const record = jest.fn();
  const readCancelled = jest.fn();
  const tx = { name: 'tx' };
  const prisma = {
    company: { findUniqueOrThrow: jest.fn() },
    user: { findUniqueOrThrow: jest.fn() },
    $transaction: jest.fn((work: (client: unknown) => Promise<unknown>) => work(tx)),
  };
  const service = new BookPrintService(
    prisma as unknown as PrismaService,
    { readWhole: jest.fn() } as unknown as GeneralJournalService,
    { readBook: jest.fn() } as unknown as AccountLedgerService,
    { readTrialBalanceToPrint: jest.fn() } as unknown as LedgerBalanceTablesService,
    { readCancelled } as unknown as JournalEntryListService,
    { readDetail: jest.fn() } as unknown as JournalEntryReadService,
    { readDetail: jest.fn() } as unknown as MisaVersionReadService,
    { record } as unknown as AuditLogService,
  );
  const user = { id: 'kt', activeCompanyId: 'mdr' } as IAuthUser;
  const audit = {} as IAuditContext;
  const printed = () => service.printCancelled(user, { fiscalYear: 2027 }, audit);
  const rowsOf = (count: number): ICancelledEntryPrintRow[] =>
    Array.from({ length: count }, () => ROW);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.company.findUniqueOrThrow.mockResolvedValue({ name: 'Mindra' });
    prisma.user.findUniqueOrThrow.mockResolvedValue({ name: 'Lê Thị Bình' });
  });

  it('prints the most rows a print holds', async () => {
    readCancelled.mockResolvedValue(rowsOf(BOOK_PRINT_ROWS_MAX));

    const print = await printed();

    expect(print).toMatchObject({ companyName: 'Mindra', printedBy: 'Lê Thị Bình' });
    expect(print.entries).toHaveLength(BOOK_PRINT_ROWS_MAX);
    expect(record).toHaveBeenCalledTimes(1);
  });

  it('refuses more rows than that, which it reads one row further to know', async () => {
    readCancelled.mockResolvedValue(rowsOf(BOOK_PRINT_ROWS_MAX + 1));

    await expect(printed()).rejects.toMatchObject({ code: EApiErrorCode.BookPrintTooLong });

    expect(readCancelled).toHaveBeenCalledWith(user, 2027, BOOK_PRINT_ROWS_MAX + 1);
    expect(record).not.toHaveBeenCalled();
  });

  it('gives nothing to print when the print cannot be put on record (FIN-21)', async () => {
    readCancelled.mockResolvedValue([ROW]);
    record.mockRejectedValueOnce(new Error('The log is locked'));

    await expect(printed()).rejects.toThrow('The log is locked');
  });
});
