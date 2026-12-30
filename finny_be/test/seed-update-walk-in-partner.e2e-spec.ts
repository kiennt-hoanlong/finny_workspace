import {
  EAuditAction,
  EAuditObjectType,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  WALK_IN_PARTNER_CODE,
} from '@finny/shared';
import { walkInPartnerStep } from '../src/modules/seed-update/steps/walk-in-partner.step';
import { createUser } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

const ADDED = 'thêm đối tác KHACH-LE Khách lẻ, Tổ chức, Khách hàng, nguồn tạo Nạp sẵn';

/** FIN-03 QT-37 a: `node dist/seed-update.js` loads "Khách lẻ". Run by hand, never by a migration. */
describe('The seed update that loads "Khách lẻ" (e2e)', () => {
  let app: ITestApp;
  let command: ISeedUpdateCommand;

  const findHolders = () =>
    app.prisma.partner.findMany({ where: { code: WALK_IN_PARTNER_CODE }, orderBy: { id: 'asc' } });

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
  });

  afterAll(async () => {
    await command.close();
    await app.close();
  });

  it('only looks without a name: what would be added, and nothing written', async () => {
    expect(await command.look(walkInPartnerStep)).toMatchObject({
      status: 'DONE',
      changed: [ADDED],
    });

    expect(await findHolders()).toEqual([]);
    expect(await findSetupLines(app.prisma)).toEqual([]);
  });

  it('adds it once, by nobody, with its line of the log; a second run changes nothing', async () => {
    expect(await command.apply(walkInPartnerStep)).toMatchObject({
      status: 'DONE',
      changed: [ADDED],
    });

    const [walkIn, ...others] = await findHolders();
    expect(others).toEqual([]);
    expect(walkIn).toMatchObject({
      name: 'Khách lẻ',
      kind: EPartnerKind.Organization,
      isCustomer: true,
      isSupplier: false,
      isForeign: false,
      taxCode: null,
      status: EPartnerStatus.Active,
      source: EPartnerSource.Seeded,
      createdById: null,
      updatedById: null,
    });
    expect(await findSetupLines(app.prisma)).toMatchObject([
      {
        action: EAuditAction.Create,
        objectType: EAuditObjectType.Partner,
        objectId: walkIn?.id,
        companyId: null,
        actorId: null,
        before: null,
        after: {
          code: WALK_IN_PARTNER_CODE,
          source: EPartnerSource.Seeded,
          taxCode: null,
          groupIds: [],
        },
      },
    ]);

    expect(await command.apply(walkInPartnerStep)).toMatchObject({
      status: 'DONE',
      changed: [],
      upToDate: ['Đối tác KHACH-LE Khách lẻ đã có'],
    });
    expect(await findHolders()).toEqual([walkIn]);
    expect(await findSetupLines(app.prisma)).toHaveLength(1);
  });

  it('finds it again once it was renamed and stopped', async () => {
    await command.apply(walkInPartnerStep);
    await app.prisma.partner.updateMany({
      data: { name: 'Khách mua lẻ', status: EPartnerStatus.Inactive },
    });

    expect(await command.apply(walkInPartnerStep)).toMatchObject({
      changed: [],
      upToDate: ['Đối tác KHACH-LE Khách mua lẻ đã có'],
    });
  });

  it.each([
    ['carries', null, 'đã có đối tác người dùng tự thêm, tên "Khách lẻ cũ", giữ nguyên mọi ô'],
    [
      'carried, deleted since',
      new Date(),
      'mã đã dùng cho một đối tác đã xóa hoặc đã đổi mã nên không thêm được',
    ],
  ])(
    'adds nothing over a code a partner of a user %s, and says so',
    async (_case, deletedAt, why) => {
      const { id: createdById } = await createUser(app);
      const typed = await app.prisma.partner.create({
        data: {
          code: WALK_IN_PARTNER_CODE,
          name: 'Khách lẻ cũ',
          isCustomer: true,
          createdById,
          updatedById: createdById,
          deletedAt,
        },
      });

      expect(await command.apply(walkInPartnerStep)).toMatchObject({
        status: 'DONE',
        changed: [],
        kept: [`Đối tác KHACH-LE: ${why}. Báo đội phát triển`],
      });

      expect(await findHolders()).toEqual([typed]);
    },
  );
});
