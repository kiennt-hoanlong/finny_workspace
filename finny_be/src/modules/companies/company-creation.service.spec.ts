import { EApiErrorCode, EAuditAction, EAuditObjectType, ECompanyStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ECompanyOfficer, ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { CompanyCreationService } from './company-creation.service';
import { CompanyDirectoryService } from './company-directory.service';
import { CompanyEvidenceUploadsService } from './company-evidence-uploads.service';
import { CreateCompanyDto } from './dto/create-company.dto';

const USER = { id: 'user-qt', activeCompanyId: 'company-hl' } as IAuthUser;
const AUDIT = {} as IAuditContext;
const PARENT_ID = 'company-hl';
const LEGAL_REP_ID = 'user-cl';

const composeDto = (changes: Partial<CreateCompanyDto> = {}): CreateCompanyDto =>
  Object.assign(new CreateCompanyDto(), {
    code: 'X01',
    name: 'Công ty X',
    shortName: null,
    taxCode: null,
    address: null,
    parentId: PARENT_ID,
    ownershipRatio: '92.00',
    legalRepresentativeId: null,
    isDualRoleAllowed: false,
    ...changes,
  });

describe('CompanyCreationService', () => {
  const tx = {
    $queryRaw: jest.fn(),
    company: { findMany: jest.fn(), create: jest.fn() },
    user: { count: jest.fn(), findUnique: jest.fn(), findUniqueOrThrow: jest.fn() },
    userCompanyRole: { create: jest.fn() },
    companyRoleDefinition: { findUniqueOrThrow: jest.fn() },
  };
  const prisma = {
    serializable: jest.fn((work: (client: typeof tx) => Promise<unknown>) => work(tx)),
  };
  const users = { findOne: jest.fn() };
  const directory = { findOne: jest.fn() };
  const notifications = { recordForAll: jest.fn(), dispatchAll: jest.fn() };
  const controlRecipients = {
    findForRoleAssignment: jest.fn(),
    findForCompanyChange: jest.fn(),
  };
  const auditLog = { record: jest.fn() };
  const evidences = { attach: jest.fn() };
  const service = new CompanyCreationService(
    prisma as unknown as PrismaService,
    users as unknown as UsersService,
    directory as unknown as CompanyDirectoryService,
    notifications as unknown as NotificationsService,
    controlRecipients as unknown as ControlRecipientsService,
    auditLog as unknown as AuditLogService,
    evidences as unknown as CompanyEvidenceUploadsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    users.findOne.mockResolvedValue({ name: 'Quản trị viên' });
    directory.findOne.mockResolvedValue({ id: 'company-x' });
    tx.$queryRaw.mockResolvedValue([]);
    tx.company.findMany.mockResolvedValue([
      { id: PARENT_ID, parentCompanyId: null, status: ECompanyStatus.Active },
    ]);
    tx.company.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: 'company-x',
        currency: 'VND',
        accountingRegime: 'TT99',
        chiefAccountantId: null,
        status: ECompanyStatus.Active,
        ...data,
      }),
    );
    tx.user.count.mockResolvedValue(1);
    tx.user.findUniqueOrThrow.mockResolvedValue({ name: 'Trưởng bộ phận chiến lược' });
    tx.companyRoleDefinition.findUniqueOrThrow.mockResolvedValue({ displayName: 'Quản trị' });
    controlRecipients.findForRoleAssignment.mockResolvedValue(['user-ceo']);
    controlRecipients.findForCompanyChange.mockResolvedValue(['user-ceo']);
    notifications.recordForAll.mockImplementation((_tx: unknown, _to: string[], { kind }) =>
      Promise.resolve([`notice-${String(kind)}`]),
    );
  });

  const refusalOf = async (dto: CreateCompanyDto): Promise<AppException> => {
    const error: unknown = await service
      .create(USER, dto, AUDIT)
      .catch((caught: unknown) => caught);
    if (!(error instanceof AppException)) {
      throw new Error('expected an AppException');
    }
    return error;
  };

  it('saves the address and the legal representative and logs both in the after values', async () => {
    await service.create(
      USER,
      composeDto({ address: 'Hà Nội', legalRepresentativeId: LEGAL_REP_ID }),
      AUDIT,
    );

    const [{ where }] = tx.user.count.mock.calls[0] as [{ where: { id: string } }];
    expect(where.id).toBe(LEGAL_REP_ID);
    const [{ data }] = tx.company.create.mock.calls[0] as [{ data: Record<string, unknown> }];
    expect(data).toMatchObject({ address: 'Hà Nội', legalRepId: LEGAL_REP_ID });
    const [, , entries] = auditLog.record.mock.calls[0] as [unknown, unknown, unknown[]];
    expect(entries[0]).toMatchObject({
      action: EAuditAction.Create,
      objectType: EAuditObjectType.Company,
      after: { address: 'Hà Nội', legalRepId: LEGAL_REP_ID, ownershipRatio: '0.92' },
    });
  });

  it('tells the director about the legal representative set at creation, not the person named (QT-38 g)', async () => {
    await service.create(USER, composeDto({ legalRepresentativeId: LEGAL_REP_ID }), AUDIT);

    expect(controlRecipients.findForCompanyChange).toHaveBeenCalledWith(tx, 'company-x', [
      LEGAL_REP_ID,
    ]);
    const [, recipients, notice] = notifications.recordForAll.mock.calls[1] as [
      unknown,
      string[],
      { kind: string; payload: Record<string, unknown> },
    ];
    expect(recipients).toEqual(['user-ceo']);
    expect(notice.kind).toBe(ENotificationKind.CompanyOfficersChangedControl);
    expect(notice.payload).toMatchObject({
      actor: 'Quản trị viên',
      companyName: 'Công ty X',
      changes: [
        {
          kind: ECompanyOfficer.LegalRepresentative,
          from: null,
          to: 'Trưởng bộ phận chiến lược',
        },
      ],
    });
    expect(notifications.dispatchAll).toHaveBeenCalledWith([
      `notice-${ENotificationKind.RoleAssignedControl}`,
      `notice-${ENotificationKind.CompanyOfficersChangedControl}`,
    ]);
  });

  it('sends no officer notice without a legal representative', async () => {
    await service.create(USER, composeDto(), AUDIT);

    expect(controlRecipients.findForCompanyChange).not.toHaveBeenCalled();
    expect(notifications.dispatchAll).toHaveBeenCalledWith([
      `notice-${ENotificationKind.RoleAssignedControl}`,
    ]);
  });

  it('refuses a locked legal representative by name, with the other broken fields, and saves nothing', async () => {
    tx.user.count.mockResolvedValue(0);
    tx.user.findUnique.mockResolvedValue({ name: 'Trưởng bộ phận chiến lược' });

    const error = await refusalOf(
      composeDto({ name: ' ', legalRepresentativeId: LEGAL_REP_ID, evidenceFileId: 'file-1' }),
    );

    expect(error.code).toBe(EApiErrorCode.FieldsRejected);
    expect(error.fieldErrors).toEqual([
      { field: 'name', code: EApiErrorCode.FieldRequired, mentions: [] },
      { field: 'evidenceFileId', code: EApiErrorCode.DualRoleEvidenceInvalid, mentions: [] },
      {
        field: 'legalRepresentativeId',
        code: EApiErrorCode.UserLocked,
        mentions: ['Trưởng bộ phận chiến lược'],
      },
    ]);
    expect(tx.company.create).not.toHaveBeenCalled();
    expect(notifications.dispatchAll).not.toHaveBeenCalled();
  });

  it('refuses an unknown legal representative without a name', async () => {
    tx.user.count.mockResolvedValue(0);
    tx.user.findUnique.mockResolvedValue(null);

    const error = await refusalOf(composeDto({ legalRepresentativeId: LEGAL_REP_ID }));

    expect(error.fieldErrors).toEqual([
      { field: 'legalRepresentativeId', code: EApiErrorCode.UserLocked, mentions: [] },
    ]);
  });

  it('stores the ratio as a fraction', async () => {
    await service.create(USER, composeDto(), AUDIT);

    const [{ data }] = tx.company.create.mock.calls[0] as [{ data: { ownershipRatio: unknown } }];
    expect(data.ownershipRatio).toEqual(new Prisma.Decimal('0.92'));
  });
});
