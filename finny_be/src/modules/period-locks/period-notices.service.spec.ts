import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PermissionsService } from '../access-control/permissions.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { PeriodNoticesService } from './period-notices.service';

const PATH = '/catalogs/fiscal-years/y-2025?status=all&period=p-07';

describe('PeriodNoticesService.recordLedgerMismatch (Bảng 3.1 dòng 4, "Chưa có FIN-21")', () => {
  const tx = {} as Prisma.TransactionClient;
  const notifications = { recordForAll: jest.fn() };
  const recipients = { findForCatalogueChange: jest.fn() };
  const permissions = { composeActorLabel: jest.fn() };
  const serviceWith = (webAppUrl: string) =>
    new PeriodNoticesService(
      notifications as unknown as NotificationsService,
      recipients as unknown as ControlRecipientsService,
      permissions as unknown as PermissionsService,
      { get: () => webAppUrl } as unknown as ConfigService<TEnv, true>,
    );
  const facts = {
    companyId: 'hl',
    companyName: 'Hoàn Long',
    period: '2025-07',
    fiscalYearId: 'y-2025',
    periodId: 'p-07',
    actorId: 'ql',
    at: new Date('2027-02-15T03:00:00Z'),
  };
  const linkSent = (): unknown =>
    (
      notifications.recordForAll.mock.calls[0] as [unknown, unknown, { payload: { link: unknown } }]
    )[2].payload.link;

  beforeEach(() => {
    jest.clearAllMocks();
    recipients.findForCatalogueChange.mockResolvedValue(['tgd']);
    permissions.composeActorLabel.mockResolvedValue('Lê C (Quản lý)');
    notifications.recordForAll.mockResolvedValue(['n-4']);
  });

  it('H26: to the CEO, with the link to the period list of the year, the period selected', async () => {
    await serviceWith('https://finny.example').recordLedgerMismatch(tx, facts);

    expect(notifications.recordForAll).toHaveBeenCalledWith(tx, ['tgd'], {
      kind: ENotificationKind.PeriodLedgerMismatchControl,
      payload: {
        actor: 'Lê C (Quản lý)',
        at: '2027-02-15T03:00:00.000Z',
        period: '2025-07',
        companyName: 'Hoàn Long',
        link: `https://finny.example${PATH}`,
      },
    });
  });

  it('without the address of the application, the link is the path in it: never none', async () => {
    await serviceWith('').recordLedgerMismatch(tx, facts);

    expect(linkSent()).toBe(PATH);
  });
});
