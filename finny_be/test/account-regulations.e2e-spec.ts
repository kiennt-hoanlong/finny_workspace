import {
  EAccountScope,
  EAccountType,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EBalanceNature,
  EManualControlLevel,
} from '@finny/shared';
import { OutboxStatus } from '@prisma/client';
import { IGroup, ISession, openSession, PASSWORD, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const IP = '203.0.113.141';

describe('FIN-02 UC 4.2 with regulations (4e, luồng sửa 3a, QT-11 c, QT-12)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let kttMd: ISession;

  const account = (code: string, rest: object = {}) =>
    app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản ${code}`,
        level: 1,
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        ...rest,
      },
    });
  const regulation = (companyId: string, documentNo: string, topic = 'ACCOUNT') =>
    app.prisma.accountingRegulation.create({
      data: {
        companyId,
        documentNo,
        issuedOn: new Date('2026-01-02T00:00:00Z'),
        appliesFrom: new Date('2026-01-02T00:00:00Z'),
        topic: topic as 'ACCOUNT',
        content: 'Căn cứ',
      },
    });
  const addChild = (session: ISession, parentId: string, body: object = {}): Promise<IReply> =>
    app.api.post('/accounts', {
      ...session,
      ip: IP,
      body: {
        scope: EAccountScope.Company,
        parentId,
        code: '64171',
        name: 'Phí sàn',
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        ...body,
      },
    });
  /** The version a form opened now would send (US-01 H61). */
  const versionOf = async (id: string) =>
    (
      await app.prisma.account.findUniqueOrThrow({ where: { id }, select: { updatedAt: true } })
    ).updatedAt.toISOString();
  const unlock = async (session: ISession, id: string, unlockRegulationId: string | null) =>
    app.api.patch(`/accounts/${id}`, {
      ...session,
      ip: IP,
      confirmPassword: PASSWORD,
      body: { expectedUpdatedAt: await versionOf(id), postingLocked: false, unlockRegulationId },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const { chiefAccountant } = group.people;
    ktt = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.hoanLong.id });
    kttMd = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.mindra.id });
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  it('H50 a company without a regulation on accounts is warned first, then saves anyway', async () => {
    const parent = await account('6417');

    const warned = await addChild(ktt, parent.id);
    const saved = await addChild(ktt, parent.id, { acknowledgeMissingRegulation: true });

    expect(warned.status).toBe(409);
    expect(mentionsSchema.parse(warned.body).code).toBe(EApiErrorCode.AccountRegulationMissing);
    expect(saved.status).toBe(201);
    const line = await app.prisma.auditLog.findFirstOrThrow({
      where: { action: EAuditAction.Create, objectType: EAuditObjectType.Account },
    });
    expect(line.after).toMatchObject({ savedWithoutRegulation: true });
  });

  it('4e comes last: a taken code is refused by 4b before any warning', async () => {
    const parent = await account('6417');
    await account('64171');

    const reply = await addChild(ktt, parent.id);

    expect(mentionsSchema.parse(reply.body).code).toBe(EApiErrorCode.AccountCodeTaken);
  });

  it('M1 only "Vẫn lưu" is marked for the exception report, not "Khai báo quy chế"', async () => {
    const parent = await account('6417');

    await addChild(ktt, parent.id, {
      acknowledgeMissingRegulation: true,
      isDeclaringRegulation: true,
    });

    const line = await app.prisma.auditLog.findFirstOrThrow({
      where: { action: EAuditAction.Create, objectType: EAuditObjectType.Account },
    });
    expect(line.after).not.toHaveProperty('savedWithoutRegulation');
  });

  it('H52 a company with a regulation on accounts saves at once (kiểm thêm 2)', async () => {
    const parent = await account('6417');
    await regulation(group.hoanLong.id, '01/2026/QC-HL');

    expect((await addChild(ktt, parent.id)).status).toBe(201);
  });

  it('H65 unlocks a shared account on a regulation of Hoàn Long and tells every CEO (dòng 10)', async () => {
    const locked = await account('136', { postingLocked: true });
    const ground = await regulation(group.hoanLong.id, '01/2026/QC-HL');

    const reply = await unlock(ktt, locked.id, ground.id);

    expect(reply.status).toBe(200);
    expect(await app.prisma.account.findUniqueOrThrow({ where: { id: locked.id } })).toMatchObject({
      postingLocked: false,
      unlockRegulationId: ground.id,
    });
    const notice = await app.prisma.notificationOutbox.findFirstOrThrow({
      where: { kind: 'CONTROL_ACCOUNT_POSTING_UNLOCKED' },
    });
    expect(notice.payload).toMatchObject({
      accountCode: '136',
      regulationCompanyName: group.hoanLong.name,
    });
    // QT-84 d, issue #30: a number is typed text, the notice does not carry it.
    expect(JSON.stringify(notice.payload)).not.toContain('01/2026/QC-HL');
  });

  it('R60 (3a) an unlock without a regulation is refused and the account stays locked', async () => {
    const locked = await account('4132', { postingLocked: true });

    const reply = await unlock(ktt, locked.id, null);

    expect(fieldsRejectedSchema.parse(reply.body).fieldErrors[0]?.code).toBe(
      EApiErrorCode.AccountUnlockRegulationRequired,
    );
    expect(
      (await app.prisma.account.findUniqueOrThrow({ where: { id: locked.id } })).postingLocked,
    ).toBe(true);
  });

  it('R61 (QT-63 f) a shared account does not rest on a regulation of Mindra', async () => {
    const locked = await account('4132', { postingLocked: true });
    const theirs = await regulation(group.mindra.id, '01/2026/QC-MD');

    const reply = await unlock(ktt, locked.id, theirs.id);

    expect(fieldsRejectedSchema.parse(reply.body).fieldErrors[0]?.code).toBe(
      EApiErrorCode.AccountUnlockRegulationInvalid,
    );
  });

  it('E50, R62 an own account of Mindra rests on a regulation of Mindra only', async () => {
    const parent = await account('642');
    const locked = await app.prisma.account.create({
      data: {
        companyId: group.mindra.id,
        parentId: parent.id,
        code: '64291',
        name: 'Riêng Mindra',
        level: 2,
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        postingLocked: true,
      },
    });
    const ofHoanLong = await regulation(group.hoanLong.id, '01/2026/QC-HL');
    const ofMindra = await regulation(group.mindra.id, '01/2026/QC-MD');

    expect((await unlock(kttMd, locked.id, ofHoanLong.id)).status).toBe(400);
    expect((await unlock(kttMd, locked.id, ofMindra.id)).status).toBe(200);
  });

  it("an unlock without the caller's password is refused (FIN-02 mục 2.3 dòng 13)", async () => {
    const locked = await account('4132', { postingLocked: true });
    const ground = await regulation(group.hoanLong.id, '01/2026/QC-HL');

    const reply = await app.api.patch(`/accounts/${locked.id}`, {
      ...ktt,
      ip: IP,
      body: {
        expectedUpdatedAt: await versionOf(locked.id),
        postingLocked: false,
        unlockRegulationId: ground.id,
      },
    });

    expect(reply.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
  });

  it('US-01 R37, H30 (issue #81) one save lifts the lock and changes the level: a wrong password saves neither, one right password saves both', async () => {
    const locked = await account('4132', { postingLocked: true });
    const ground = await regulation(group.hoanLong.id, '01/2026/QC-HL');
    const saveBoth = async (confirmPassword: string) =>
      app.api.patch(`/accounts/${locked.id}`, {
        ...ktt,
        ip: IP,
        confirmPassword,
        body: {
          expectedUpdatedAt: await versionOf(locked.id),
          postingLocked: false,
          unlockRegulationId: ground.id,
          manualControlLevel: EManualControlLevel.Blocked,
        },
      });
    const stored = () =>
      app.prisma.account.findUniqueOrThrow({
        where: { id: locked.id },
        select: { postingLocked: true, unlockRegulationId: true, manualControlLevel: true },
      });
    const before = await stored();

    expect((await saveBoth('wrong-Passw0rd')).code).toBe(EApiErrorCode.PasswordConfirmationWrong);
    expect(await stored()).toEqual(before);
    expect(await app.prisma.notificationOutbox.count()).toBe(0);

    expect((await saveBoth(PASSWORD)).status).toBe(200);
    expect(await stored()).toEqual({
      postingLocked: false,
      unlockRegulationId: ground.id,
      manualControlLevel: EManualControlLevel.Blocked,
    });
    // A row for each CEO: a shared account concerns both companies.
    const told = await app.prisma.notificationOutbox.findMany({
      distinct: ['kind'],
      select: { kind: true },
    });
    expect(told.map(({ kind }) => kind).sort()).toEqual([
      'CONTROL_ACCOUNT_LEVEL_CHANGED',
      'CONTROL_ACCOUNT_POSTING_UNLOCKED',
    ]);
  });
});
