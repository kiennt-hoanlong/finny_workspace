import { EJournalEntryStatus } from '@finny/shared';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { JournalAccessService } from './journal-access.service';
import { JournalEntryListService } from './journal-entry-list.service';

describe('JournalEntryListService (route 4.2)', () => {
  const count = jest.fn();
  const findMany = jest.fn();
  const prisma = {
    journalEntry: { count, findMany },
    $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
  };
  const access = { read: jest.fn() };
  const service = new JournalEntryListService(
    prisma as unknown as PrismaService,
    access as unknown as JournalAccessService,
  );
  const user = { id: 'kt', activeCompanyId: 'hl' } as IAuthUser;

  beforeEach(() => {
    jest.clearAllMocks();
    access.read.mockResolvedValue({ held: [], roles: [] });
    count.mockResolvedValue(0);
    findMany.mockResolvedValue([]);
  });

  it('E35, R03 (FIN-02 4.4 3b): the drafts of one period of the working company', async () => {
    await service.list(user, { page: 1, status: EJournalEntryStatus.Draft, periodId: 'p-08' });

    expect(count).toHaveBeenCalledWith({
      where: { companyId: 'hl', status: { in: [EJournalEntryStatus.Draft] }, periodId: 'p-08' },
    });
  });

  it('every period when none is asked for', async () => {
    await service.list(user, { page: 1, status: EJournalEntryStatus.Draft });

    expect(count).toHaveBeenCalledWith({
      where: { companyId: 'hl', status: { in: [EJournalEntryStatus.Draft] } },
    });
  });
});
