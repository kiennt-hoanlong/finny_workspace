import { EAuditAction, EAuditObjectType, EAuditSource, EDepartmentStatus } from '@finny/shared';
import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SeedUpdateCommandModule } from '../src/modules/seed-update/seed-update-command.module';
import { SeedUpdateService } from '../src/modules/seed-update/seed-update.service';
import { SEED_UPDATE_STEPS } from '../src/modules/seed-update/seed-update.steps';
import { hrDepartmentFlagStep } from '../src/modules/seed-update/steps/hr-department-flag.step';
import { IGroup, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const RUNNER = 'Nguyễn Văn A';
const NOTHING = { status: 'DONE', changed: [], kept: [], upToDate: [], missing: [] };
const CHANGE = 'Phòng ban NS Bộ phận Nhân sự của HL, ô Là Bộ phận Nhân sự: Không -> Có';

/**
 * TASK-1353, FIN-01 QT-17 h, QT-47.2 a: `node dist/seed-update.js` marks the HR department of Hoàn
 * Long on a database set up before the mark existed. Run by hand, never by a migration.
 */
describe('The seed update that marks the HR department of Hoàn Long (e2e)', () => {
  let app: ITestApp;
  let command: INestApplicationContext;
  let service: SeedUpdateService;
  let group: IGroup;

  const outcome = async (runBy: string | null) => {
    const { steps } = await service.run({ runBy }, [hrDepartmentFlagStep]);
    return steps.map(({ status, changed, kept, upToDate, missing }) => ({
      status,
      changed,
      kept,
      upToDate,
      missing,
    }));
  };
  const hrOfHoanLong = () =>
    app.prisma.department.findUniqueOrThrow({
      where: { companyId_code: { companyId: group.hoanLong.id, code: 'NS' } },
    });
  const marked = () =>
    app.prisma.department.findMany({
      where: { isHrDepartment: true },
      select: { code: true, company: { select: { code: true } } },
    });

  beforeAll(async () => {
    app = await startApp();
    command = await NestFactory.createApplicationContext(SeedUpdateCommandModule, {
      logger: false,
    });
    service = command.get(SeedUpdateService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    // A database set up before TASK-1353: the department is there, the mark is not.
    await app.prisma.department.updateMany({ data: { isHrDepartment: false } });
  });

  afterAll(async () => {
    await command.close();
    await app.close();
  });

  it('runs last, after the steps that were there before it', () => {
    expect(SEED_UPDATE_STEPS.at(-1)).toBe(hrDepartmentFlagStep);
  });

  it('only looks without a name: what would change, and nothing written', async () => {
    expect(await outcome(null)).toEqual([{ ...NOTHING, changed: [CHANGE] }]);

    expect(await marked()).toEqual([]);
  });

  it('marks the one department once, with a line naming who ran it; a second run changes nothing', async () => {
    const { id } = await hrOfHoanLong();

    expect(await outcome(RUNNER)).toEqual([{ ...NOTHING, changed: [CHANGE] }]);

    expect(await marked()).toEqual([{ code: 'NS', company: { code: 'HL' } }]);
    const lines = await app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.Department, objectId: id, runBy: RUNNER },
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      action: EAuditAction.Update,
      source: EAuditSource.Setup,
      actorId: null,
      companyId: group.hoanLong.id,
      before: { isHrDepartment: false },
      after: { isHrDepartment: true },
    });

    expect(await outcome(RUNNER)).toEqual([
      {
        ...NOTHING,
        upToDate: ['Phòng ban NS Bộ phận Nhân sự của HL đã mang dấu Là Bộ phận Nhân sự'],
      },
    ]);
    expect(await app.prisma.auditLog.count({ where: { objectId: id, runBy: RUNNER } })).toBe(1);
  });

  it('leaves a mark a user set on another department of Hoàn Long', async () => {
    await app.prisma.department.update({
      where: { companyId_code: { companyId: group.hoanLong.id, code: 'KD' } },
      data: { isHrDepartment: true },
    });

    expect(await outcome(RUNNER)).toEqual([
      {
        ...NOTHING,
        kept: [
          'Phòng ban KD Bộ phận Kinh doanh của HL đã mang dấu Là Bộ phận Nhân sự: người dùng đã tự đặt',
        ],
      },
    ]);
    expect(await marked()).toEqual([{ code: 'KD', company: { code: 'HL' } }]);
  });

  it('chooses none when two departments in use carry the name', async () => {
    await app.prisma.department.create({
      data: { companyId: group.hoanLong.id, code: 'NS2', name: 'Bộ phận Nhân sự' },
    });

    const [step] = await outcome(RUNNER);

    expect(step?.changed).toEqual([]);
    expect(step?.kept).toHaveLength(1);
    expect(await marked()).toEqual([]);
  });

  it('finds none when the department is renamed, stopped, or only Mindra has one of that name', async () => {
    const missing = [{ ...NOTHING, missing: ['Phòng ban đang dùng tên Bộ phận Nhân sự của HL'] }];
    const { id } = await hrOfHoanLong();
    await app.prisma.department.create({
      data: { companyId: group.mindra.id, code: 'NS', name: 'Bộ phận Nhân sự' },
    });

    await app.prisma.department.update({
      where: { id },
      data: { status: EDepartmentStatus.Inactive },
    });
    expect(await outcome(RUNNER)).toEqual(missing);

    await app.prisma.department.update({
      where: { id },
      data: { status: EDepartmentStatus.Active, name: 'Phòng Hành chính nhân sự' },
    });
    expect(await outcome(RUNNER)).toEqual(missing);
    expect(await marked()).toEqual([]);
  });
});
