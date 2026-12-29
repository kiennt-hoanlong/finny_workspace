import { randomUUID } from 'node:crypto';
import {
  EAccountScope,
  EAccountType,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EBalanceNature,
  EManualControlLevel,
  EPermissionAction,
  ERegulationTopic,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import { allow, IGroup, PASSWORD, registerAt, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { accountSchema, fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const IP = '203.0.113.123';
const WRONG_PASSWORD = 'wrong-Passw0rd';
const RACE_ROUNDS = 5;
const { Free, Sensitive, Blocked } = EManualControlLevel;
const { AccountChanged, AccountChangedByYou, AccountRemoved } = EApiErrorCode;
const { CHIEF_ACCOUNTANT, CEO, ACCOUNTANT } = CompanyRole;

interface ISession {
  token: string;
  companyId: string;
  userId: string;
  name: string;
}

/** FIN-02 2.3 dòng 6: whoever saves an account first keeps it. */
describe('Accounts changed since they were read (e2e, US-01)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt1: ISession;
  let ktt2: ISession;
  let ktm1: ISession;
  let ktm2: ISession;
  /** S, shared; C1, shared under S; C2, of Mindra under S. */
  let sharedId: string;
  let childId: string;
  let ownId: string;

  const newcomer = async (
    name: string,
    company: IWorkingCompany,
    roles: CompanyRole[] = [CHIEF_ACCOUNTANT],
  ): Promise<ISession> => {
    const { accessToken, user, companyId } = await registerAt(app, company, roles, { name });
    return { token: accessToken, companyId, userId: user.id, name };
  };
  const account = async (code: string, parentId: string | null, rest: object = {}) =>
    (
      await app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          parentId,
          level: parentId ? 2 : 1,
          type: EAccountType.Expense,
          balanceNature: EBalanceNature.Debit,
          ...rest,
        },
      })
    ).id;
  const sender = ({ token, companyId }: ISession) => ({ token, companyId, ip: IP });

  const versionOf = async (session: ISession, id: string): Promise<string> =>
    accountSchema.parse((await app.api.get(`/accounts/${id}`, { token: session.token })).data)
      .updatedAt;
  const save = (session: ISession, id: string, body: object, confirmPassword?: string) =>
    app.api.patch(`/accounts/${id}`, {
      ...sender(session),
      body,
      ...(confirmPassword !== undefined && { confirmPassword }),
    });
  const rename = (session: ISession, id: string, name: string, expectedUpdatedAt: unknown) =>
    save(session, id, { name, expectedUpdatedAt });
  const setLevel = (
    session: ISession,
    id: string,
    manualControlLevel: EManualControlLevel,
    expectedUpdatedAt: string,
    password = PASSWORD,
  ) => save(session, id, { manualControlLevel, expectedUpdatedAt }, password);
  const addChild = (session: ISession, parentId: string, code: string, rest: object = {}) =>
    app.api.post('/accounts', {
      ...sender(session),
      body: {
        scope: EAccountScope.Shared,
        parentId,
        code,
        name: 'Mới',
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        acknowledgeMissingRegulation: true,
        ...rest,
      },
    });
  const step = (session: ISession, id: string, name: 'deactivate' | 'reactivate') =>
    app.api.post(`/accounts/${id}/${name}`, sender(session));
  const remove = (session: ISession, id: string) =>
    app.api.delete(`/accounts/${id}`, sender(session));
  /** A write that must go through before the one a test is about. */
  const done = async (sent: Promise<IReply>): Promise<IReply> => {
    const reply = await sent;
    expect([reply.status, reply.code]).toEqual([
      reply.status < 300 ? reply.status : 200,
      undefined,
    ]);
    return reply;
  };

  const rowOf = (id: string) => app.prisma.account.findUniqueOrThrow({ where: { id } });
  const linesOf = (objectId: string) =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.Account, objectId },
      orderBy: { seq: 'desc' },
    });
  const lastLine = async (id: string) => {
    const [line] = await linesOf(id);
    if (!line) throw new Error(`No line of ${id}`);
    return line;
  };
  const lastLineAt = async (id: string) => (await lastLine(id)).occurredAt.toISOString();
  const rejections = () => app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected } });
  const wrongTries = () => app.prisma.loginFailureCounter.count({ where: { attempts: { gt: 0 } } });

  const refusalOf = (reply: IReply) => {
    const { code, mentions } = mentionsSchema.parse(reply.body);
    return { status: reply.status, code, mentions };
  };
  /** Everything a save leaves behind. */
  const traces = async () => ({
    rows: await app.prisma.account.findMany({ orderBy: { id: 'asc' } }),
    lines: await app.prisma.auditLog.count(),
    notices: await app.prisma.notificationOutbox.count(),
  });
  /** Sends a request that must be refused, and checks that it left nothing behind. */
  const refused = async (send: () => Promise<IReply>) => {
    const before = await traces();
    const reply = await send();
    expect(await traces()).toEqual(before);
    return refusalOf(reply);
  };
  const changedBy = async (id: string, code: string, name: string, role: string) => ({
    status: 409,
    code: AccountChanged,
    mentions: [code, name, role, await lastLineAt(id)],
  });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    // The chief accountant of the setup holds more than one role (E57): these hold one each.
    ktt1 = await newcomer('Trần Thị Một', group.hoanLong);
    ktt2 = await newcomer('Phạm Thị Hai', group.hoanLong);
    ktm1 = await newcomer('Lê Văn Ba', group.mindra);
    ktm2 = await newcomer('Ngô Văn Bốn', group.mindra);
    sharedId = await account('6417', null);
    childId = await account('64171', sharedId);
    ownId = await account('64172', sharedId, { companyId: group.mindra.id });
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  describe('who saved it since', () => {
    it('H61, H62 the second save of one reading is refused; one made from a new reading is not', async () => {
      const v0 = await versionOf(ktt2, sharedId);
      const first = await done(rename(ktt1, sharedId, 'Tên của KTT1', v0));
      expect(accountSchema.parse(first.data).updatedAt).not.toBe(v0);

      const late = await refused(() =>
        save(ktt2, sharedId, { nameEn: 'Outside services', expectedUpdatedAt: v0 }),
      );

      expect(late).toEqual(await changedBy(sharedId, '6417', ktt1.name, CHIEF_ACCOUNTANT));
      expect((await linesOf(sharedId)).map(({ action }) => action)).toEqual([EAuditAction.Update]);

      const v1 = await versionOf(ktt2, sharedId);
      await done(save(ktt2, sharedId, { nameEn: 'Outside services', expectedUpdatedAt: v1 }));
      expect(await rowOf(sharedId)).toMatchObject({
        name: 'Tên của KTT1',
        nameEn: 'Outside services',
      });
      expect(await refused(() => rename(ktt1, sharedId, 'Khác', v1))).toEqual(
        await changedBy(sharedId, '6417', ktt2.name, CHIEF_ACCOUNTANT),
      );
    });

    it('H63 tells the caller they saved it themselves', async () => {
      const v0 = await versionOf(ktt1, sharedId);
      await done(rename(ktt1, sharedId, 'Lần một', v0));

      expect(await refused(() => rename(ktt1, sharedId, 'Lần hai', v0))).toEqual({
        status: 409,
        code: AccountChangedByYou,
        mentions: ['6417', await lastLineAt(sharedId)],
      });
    });

    it('H64 a save that only changed the control level counts, over an older one of the caller', async () => {
      await done(rename(ktt2, sharedId, 'Của KTT2', await versionOf(ktt2, sharedId)));
      const v1 = await versionOf(ktt2, sharedId);
      await done(setLevel(ktt1, sharedId, Sensitive, v1));

      const reply = await refused(() => rename(ktt2, sharedId, 'Lần nữa', v1));

      expect(reply).toEqual(await changedBy(sharedId, '6417', ktt1.name, CHIEF_ACCOUNTANT));
      expect((await lastLine(sharedId)).action).toBe(EAuditAction.ChangePolicy);
    });

    it('H68 an own account names the role held at its company', async () => {
      const v0 = await versionOf(ktm2, ownId);
      await done(rename(ktm1, ownId, 'Của KTM1', v0));

      const reply = await refused(() => rename(ktm2, ownId, 'Của KTM2', v0));

      expect(reply).toEqual(await changedBy(ownId, '64172', ktm1.name, CHIEF_ACCOUNTANT));
      expect((await lastLine(ownId)).companyId).toBe(group.mindra.id);
    });

    it('H69 a save logged on two lines is told as one', async () => {
      const v0 = await versionOf(ktt2, sharedId);
      await done(
        save(
          ktt1,
          sharedId,
          { name: 'Tên mới', manualControlLevel: Sensitive, expectedUpdatedAt: v0 },
          PASSWORD,
        ),
      );
      expect(await linesOf(sharedId)).toHaveLength(2);

      expect(await refused(() => rename(ktt2, sharedId, 'Khác', v0))).toEqual(
        await changedBy(sharedId, '6417', ktt1.name, CHIEF_ACCOUNTANT),
      );
    });

    it('H70 a save that changes nothing keeps the version and logs nothing', async () => {
      const v0 = await versionOf(ktt2, sharedId);
      const { name, nameEn, manualControlLevel, tracksPartner } = await rowOf(sharedId);
      const before = await traces();

      const same = await done(
        save(ktt1, sharedId, {
          name,
          nameEn,
          manualControlLevel,
          tracksPartner,
          expectedUpdatedAt: v0,
        }),
      );

      expect(accountSchema.parse(same.data).updatedAt).toBe(v0);
      expect(await traces()).toEqual(before);
      await done(rename(ktt2, sharedId, 'Của KTT2', v0));
    });

    it('E56 names the role held at another company than the one of the reader', async () => {
      const v0 = await versionOf(ktm1, sharedId);
      await done(rename(ktt1, sharedId, 'Từ Hoàn Long', v0));

      expect(await refused(() => rename(ktm1, sharedId, 'Từ Mindra', v0))).toEqual(
        await changedBy(sharedId, '6417', ktt1.name, CHIEF_ACCOUNTANT),
      );
    });

    it('E57 names the role that has the right, of the two someone holds', async () => {
      const both = await newcomer('Hai Vai Trò', group.hoanLong, [CHIEF_ACCOUNTANT, CEO]);
      const v0 = await versionOf(ktt2, sharedId);
      await done(rename(both, sharedId, 'Của người hai vai trò', v0));

      expect(await refused(() => rename(ktt2, sharedId, 'Khác', v0))).toEqual(
        await changedBy(sharedId, '6417', both.name, CHIEF_ACCOUNTANT),
      );
    });

    it('E63 the version of a new account is the one its first edit starts from', async () => {
      const add = async (code: string) =>
        accountSchema.parse((await done(addChild(ktt1, sharedId, code))).data);
      const { id, updatedAt } = await add('64178');

      await done(rename(ktt2, id, 'KTT2 sửa', updatedAt));

      expect(await refused(() => rename(ktt1, id, 'KTT1 sửa', updatedAt))).toEqual(
        await changedBy(id, '64178', ktt2.name, CHIEF_ACCOUNTANT),
      );
    });

    it('R74 a version the account never had is refused by its last line, or its last write', async () => {
      const never = '2099-01-01T00:00:00.000Z';
      expect(await refused(() => rename(ktt1, sharedId, 'Khác', never))).toEqual({
        status: 409,
        code: AccountChanged,
        mentions: ['6417', '', '', (await rowOf(sharedId)).updatedAt.toISOString()],
      });

      await done(rename(ktt2, sharedId, 'Của KTT2', await versionOf(ktt2, sharedId)));

      expect(await refused(() => rename(ktt1, sharedId, 'Khác', never))).toEqual(
        await changedBy(sharedId, '6417', ktt2.name, CHIEF_ACCOUNTANT),
      );
    });
  });

  describe('changed by a save of something else', () => {
    it('H65 a child raised with its parent (QT-81 c)', async () => {
      const v0 = await versionOf(ktt2, childId);
      await done(setLevel(ktt1, sharedId, Sensitive, await versionOf(ktt1, sharedId)));
      expect(await versionOf(ktt2, childId)).not.toBe(v0);

      expect(await refused(() => rename(ktt2, childId, 'Khác', v0))).toEqual(
        await changedBy(childId, '64171', ktt1.name, CHIEF_ACCOUNTANT),
      );
      expect((await rowOf(childId)).manualControlLevel).toBe(Sensitive);
    });

    it('H66 a child whose dimension was turned on with its parent (QT-08)', async () => {
      const v0 = await versionOf(ktt2, childId);
      await done(
        save(ktt1, sharedId, {
          tracksPartner: true,
          expectedUpdatedAt: await versionOf(ktt1, sharedId),
        }),
      );

      expect(await refused(() => rename(ktt2, childId, 'Khác', v0))).toEqual(
        await changedBy(childId, '64171', ktt1.name, CHIEF_ACCOUNTANT),
      );
      expect((await rowOf(childId)).tracksPartner).toBe(true);
    });

    it('H67 an account put out of use and back', async () => {
      const v0 = await versionOf(ktt2, childId);
      await done(step(ktt1, childId, 'deactivate'));
      const v1 = await versionOf(ktt2, childId);
      await done(step(ktt1, childId, 'reactivate'));
      const v2 = await versionOf(ktt2, childId);
      expect(new Set([v0, v1, v2]).size).toBe(3);

      expect(await refused(() => rename(ktt2, childId, 'Khác', v0))).toEqual(
        await changedBy(childId, '64171', ktt1.name, CHIEF_ACCOUNTANT),
      );
    });

    it('E59 an own child raised from Hoàn Long, by someone without a role at Mindra', async () => {
      const v0 = await versionOf(ktm1, ownId);
      await done(setLevel(ktt1, sharedId, Sensitive, await versionOf(ktt1, sharedId)));

      expect(await refused(() => rename(ktm1, ownId, 'Khác', v0))).toEqual(
        await changedBy(ownId, '64172', ktt1.name, CHIEF_ACCOUNTANT),
      );
      expect((await lastLine(ownId)).companyId).toBe(group.mindra.id);
    });
  });

  describe('what is answered first', () => {
    it('E53 an old version with a wrong password: the password is not counted', async () => {
      const v0 = await versionOf(ktt2, sharedId);
      await done(rename(ktt1, sharedId, 'Của KTT1', v0));
      const expected = await changedBy(sharedId, '6417', ktt1.name, CHIEF_ACCOUNTANT);

      for (let round = 0; round < 3; round += 1) {
        expect(
          await refused(() => setLevel(ktt2, sharedId, Sensitive, v0, WRONG_PASSWORD)),
        ).toEqual(expected);
      }

      expect(await wrongTries()).toBe(0);
      await done(setLevel(ktt2, sharedId, Sensitive, await versionOf(ktt2, sharedId)));
    });

    it('E54, E62 an old version without a password; lifting the lock still asks for its ground first', async () => {
      const lockedId = await account('136', null, { postingLocked: true });
      const { id: unlockRegulationId } = await app.prisma.accountingRegulation.create({
        data: {
          companyId: group.hoanLong.id,
          documentNo: '01/2026/QC-HL',
          issuedOn: new Date('2026-01-02T00:00:00Z'),
          appliesFrom: new Date('2026-01-02T00:00:00Z'),
          topic: ERegulationTopic.Account,
          content: 'Căn cứ',
        },
      });
      const v0 = await versionOf(ktt2, lockedId);
      await done(rename(ktt1, lockedId, 'Của KTT1', v0));
      const expected = await changedBy(lockedId, '136', ktt1.name, CHIEF_ACCOUNTANT);
      const unlock = { postingLocked: false, expectedUpdatedAt: v0 };

      const level = await refused(() =>
        save(ktt2, lockedId, { manualControlLevel: Sensitive, expectedUpdatedAt: v0 }),
      );
      const lifted = await refused(() => save(ktt2, lockedId, { ...unlock, unlockRegulationId }));
      const groundless = await save(ktt2, lockedId, unlock);

      expect([level, lifted]).toEqual([expected, expected]);
      expect(groundless.status).toBe(400);
      expect(fieldsRejectedSchema.parse(groundless.body).fieldErrors[0]).toMatchObject({
        field: 'unlockRegulationId',
        code: EApiErrorCode.AccountUnlockRegulationRequired,
      });
    });

    it('E60 an old version before 3b, looser than the parent', async () => {
      const v0 = await versionOf(ktt2, childId);
      await done(setLevel(ktt1, sharedId, Blocked, await versionOf(ktt1, sharedId)));

      expect(await refused(() => setLevel(ktt2, childId, Sensitive, v0))).toEqual(
        await changedBy(childId, '64171', ktt1.name, CHIEF_ACCOUNTANT),
      );
    });

    it('E61 an old version before 3c, which logs its refusal', async () => {
      const { View, Update } = EPermissionAction;
      await allow(app, ACCOUNTANT, [
        [EAuditModule.Fin02, View],
        [EAuditModule.Fin02, Update],
      ]);
      const kt = await newcomer('Kế Toán', group.hoanLong, [ACCOUNTANT]);
      const v0 = await versionOf(kt, sharedId);
      await done(rename(ktt1, sharedId, 'Của KTT1', v0));

      expect(await refused(() => setLevel(kt, sharedId, Sensitive, v0))).toEqual(
        await changedBy(sharedId, '6417', ktt1.name, CHIEF_ACCOUNTANT),
      );
      expect(await rejections()).toBe(0);

      const denied = await setLevel(kt, sharedId, Sensitive, await versionOf(kt, sharedId));
      expect([denied.status, denied.code]).toEqual([403, EApiErrorCode.AccountPolicyChangeDenied]);
      expect(await rejections()).toBe(1);
    });

    it('R71 without "Sửa" the guard refuses, and tells nothing of the change', async () => {
      await allow(app, ACCOUNTANT, [[EAuditModule.Fin02, EPermissionAction.View]]);
      await app.prisma.rolePermission.deleteMany({
        where: { role: ACCOUNTANT, permissionCode: { endsWith: EPermissionAction.Update } },
      });
      const viewer = await newcomer('Chỉ Xem', group.hoanLong, [ACCOUNTANT]);
      const v0 = await versionOf(viewer, sharedId);
      await done(rename(ktt1, sharedId, 'Của KTT1', v0));

      const reply = await rename(viewer, sharedId, 'Khác', v0);

      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect(JSON.stringify(reply.body)).not.toContain(ktt1.name);
      expect(await rejections()).toBe(1);
      expect((await rowOf(sharedId)).name).toBe('Của KTT1');
    });

    it.each([undefined, '2026-W52-1', 'hôm qua', '', 5, null])(
      'R69, R70 refuses %p as a version, saving nothing',
      async (version) => {
        const before = await traces();

        const reply = await rename(ktt1, sharedId, 'Khác', version);

        expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
        expect(JSON.stringify(reply.body)).toContain('expectedUpdatedAt');
        expect(await traces()).toEqual(before);
      },
    );
  });

  describe('deleted since it was read (MSG-CHUNG-10)', () => {
    it('H71, H72 names who deleted it, on every write and the reading of its children', async () => {
      const v0 = await versionOf(ktt2, childId);
      await done(remove(ktt1, childId));
      const expected = {
        status: 409,
        code: AccountRemoved,
        mentions: ['64171', ktt1.name, CHIEF_ACCOUNTANT, await lastLineAt(childId)],
      };

      expect(await refused(() => rename(ktt2, childId, 'Khác', v0))).toEqual(expected);
      expect(await refused(() => step(ktt2, childId, 'deactivate'))).toEqual(expected);
      expect(await refused(() => step(ktt2, childId, 'reactivate'))).toEqual(expected);
      expect(await refused(() => remove(ktt2, childId))).toEqual(expected);
      expect(
        await refused(() =>
          app.api.get(`/accounts/${childId}/control-raise?level=${Blocked}`, { token: ktt2.token }),
        ),
      ).toEqual(expected);
    });

    it('H72 so does an own account, at its company', async () => {
      await done(remove(ktm1, ownId));

      expect(await refused(() => step(ktm2, ownId, 'deactivate'))).toEqual({
        status: 409,
        code: AccountRemoved,
        mentions: ['64172', ktm1.name, CHIEF_ACCOUNTANT, await lastLineAt(ownId)],
      });
    });

    it('H84 a child added under it is refused too, naming the parent', async () => {
      await done(remove(ktt1, childId));
      const expected = {
        status: 409,
        code: AccountRemoved,
        mentions: ['64171', ktt1.name, CHIEF_ACCOUNTANT, await lastLineAt(childId)],
      };

      expect(await refused(() => addChild(ktt2, childId, '641711'))).toEqual(expected);
      // "Thêm" of 4d is saved without the lock on the parent.
      expect(
        await refused(() => addChild(ktt2, childId, '641711', { acknowledgeParentEntries: true })),
      ).toEqual(expected);
    });

    it('H84 so is an own child under an own account', async () => {
      await done(remove(ktm1, ownId));

      expect(
        await refused(() => addChild(ktm2, ownId, '641721', { scope: EAccountScope.Company })),
      ).toEqual({
        status: 409,
        code: AccountRemoved,
        mentions: ['64172', ktm1.name, CHIEF_ACCOUNTANT, await lastLineAt(ownId)],
      });
    });

    it('R76 a parent nobody ever had, or of another company, is not found', async () => {
      const own = { scope: EAccountScope.Company };
      const replies = [
        await addChild(ktt1, randomUUID(), '641721', own),
        await addChild(ktt1, ownId, '641721', own),
      ];
      await done(remove(ktm1, ownId));
      replies.push(await addChild(ktt1, ownId, '641721', own));

      const { NotFound } = EApiErrorCode;
      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [404, NotFound],
        [404, NotFound],
        [404, NotFound],
      ]);
      replies.forEach(({ body }) => {
        expect(JSON.stringify(body)).not.toContain(ktm1.name);
        expect(JSON.stringify(body)).not.toContain('64172');
      });
    });

    it('R72 an own account of another company is not found, there or deleted', async () => {
      const v0 = (await rowOf(ownId)).updatedAt.toISOString();
      const statuses = async () => {
        const replies = [
          await rename(ktt1, ownId, 'Khác', v0),
          await step(ktt1, ownId, 'deactivate'),
          await remove(ktt1, ownId),
        ];
        replies.forEach(({ body }) => expect(JSON.stringify(body)).not.toContain('64172'));
        return replies.map(({ status }) => status);
      };

      expect(await statuses()).toEqual([404, 404, 404]);
      await done(remove(ktm1, ownId));
      expect(await statuses()).toEqual([404, 404, 404]);
    });

    it('R73 an id nobody ever had is not found', async () => {
      const id = randomUUID();

      const replies = [
        await rename(ktt1, id, 'Khác', '2027-01-12T03:05:00.000Z'),
        await step(ktt1, id, 'deactivate'),
      ];

      expect(replies.map(({ status }) => status)).toEqual([404, 404]);
    });
  });

  describe('sent at the same moment', () => {
    const byStatus = (replies: IReply[]) => replies.map(({ status }) => status).sort();

    it('E55 of two saves of one version, one is kept', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const v0 = await versionOf(ktt1, sharedId);
        const before = (await linesOf(sharedId)).length;

        const replies = await Promise.all([
          rename(ktt1, sharedId, `KTT1 lần ${round}`, v0),
          rename(ktt2, sharedId, `KTT2 lần ${round}`, v0),
        ]);

        expect(byStatus(replies)).toEqual([200, 409]);
        const [winner, loser] = replies[0]?.status === 200 ? [ktt1, 1] : [ktt2, 0];
        expect(refusalOf(replies[loser] as IReply)).toEqual(
          await changedBy(sharedId, '6417', winner.name, CHIEF_ACCOUNTANT),
        );
        expect((await rowOf(sharedId)).name).toBe(
          `${winner === ktt1 ? 'KTT1' : 'KTT2'} lần ${round}`,
        );
        expect(await linesOf(sharedId)).toHaveLength(before + 1);
      }
    });

    it('E64 of two new levels of one version, one is kept, logged and told', async () => {
      const v0 = await versionOf(ktt1, sharedId);

      const replies = await Promise.all([
        setLevel(ktt1, sharedId, Sensitive, v0),
        setLevel(ktt2, sharedId, Blocked, v0),
      ]);

      expect(byStatus(replies)).toEqual([200, 409]);
      const isFirstKept = replies[0]?.status === 200;
      expect(replies.find(({ status }) => status === 409)?.code).toBe(AccountChanged);
      expect((await rowOf(sharedId)).manualControlLevel).toBe(isFirstKept ? Sensitive : Blocked);
      expect((await linesOf(sharedId)).map(({ action }) => action)).toEqual([
        EAuditAction.ChangePolicy,
      ]);
      const notices = await app.prisma.notificationOutbox.findMany({
        where: { kind: 'CONTROL_ACCOUNT_LEVEL_CHANGED' },
      });
      expect(notices.flatMap(({ recipientUserIds }) => recipientUserIds).sort()).toEqual(
        [group.people.ceoHoanLong.id, group.people.directorMindra.id].sort(),
      );
    });

    it('E65 a parent raised while its child is edited: the child ends raised', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        await app.prisma.account.updateMany({ data: { manualControlLevel: Free } });
        const [parentVersion, childVersion] = [
          await versionOf(ktt1, sharedId),
          await versionOf(ktt2, childId),
        ];

        const [raise, edit] = await Promise.all([
          setLevel(ktt1, sharedId, Sensitive, parentVersion),
          rename(ktt2, childId, `Con lần ${round}`, childVersion),
        ]);

        expect(raise.status).toBe(200);
        expect((await rowOf(childId)).manualControlLevel).toBe(Sensitive);
        if (edit.status !== 200) {
          expect(refusalOf(edit)).toEqual(
            await changedBy(childId, '64171', ktt1.name, CHIEF_ACCOUNTANT),
          );
        }
      }
    });

    it.each([false, true])(
      'E73 a parent deleted while a child is added under it (entries acknowledged: %s)',
      async (acknowledgeParentEntries) => {
        for (let round = 0; round < RACE_ROUNDS; round += 1) {
          const parentId = await account(`6418${round}`, null);

          const [removal, added] = await Promise.all([
            remove(ktt1, parentId),
            addChild(ktt2, parentId, `6418${round}1`, { acknowledgeParentEntries }),
          ]);

          if (removal.status < 300) {
            expect(refusalOf(added)).toEqual({
              status: 409,
              code: AccountRemoved,
              mentions: [`6418${round}`, ktt1.name, CHIEF_ACCOUNTANT, await lastLineAt(parentId)],
            });
          } else {
            expect([removal.code, added.status]).toEqual([EApiErrorCode.AccountInUse, 201]);
          }
        }
      },
    );
  });
});
