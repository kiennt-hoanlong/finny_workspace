import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EControlSettingKey,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, OutboxStatus, User } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
  waitFor,
} from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { PDF } from './support/payroll-requests';
import { errorCodeSchema, mentionsSchema } from './support/schemas';

const KTT1 = 'Trần Thị Một';
const KTT2 = 'Phạm Thị Hai';
/** A confirmation checks a password first: the save is sent a little later at each round. */
const RACE_ROUNDS = 8;
const RACE_STEP_MS = 40;
const IP = '203.0.113.171';
const {
  PeriodLockDeadlineDay,
  FsIssueDeadlineDays,
  CeoConfirmsThresholdChange,
  ReminderIntervalDays,
} = EControlSettingKey;
const { ControlSettingChanged, ControlSettingChangedByYou } = EApiErrorCode;
const { CHIEF_ACCOUNTANT, CEO, MANAGER } = CompanyRole;

const settingSchema = z.looseObject({
  key: z.string(),
  value: z.number(),
  updatedAt: z.iso.datetime().nullable(),
});
const settingsSchema = z.looseObject({
  parameters: z.array(settingSchema),
  ceoOptions: z.array(settingSchema),
});

/** FIN-02 2.3 dòng 6: whoever saves a setting first keeps it. */
describe('Control parameters and CEO options changed since they were read (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let companyId: string;
  let ktt1: ISession;
  let ktt2: ISession;
  let tgd1: ISession;

  const newcomer = async (name: string, role: CompanyRole): Promise<User> => {
    const user = await createUser(app, { name, defaultCompanyId: companyId });
    await grantRole(app, user.id, companyId, role);
    return user;
  };
  const open = (email: string) => openSession(app, email, { ip: IP, companyId });
  const secondCeo = async () => open((await newcomer('Lê Văn Hai', CEO)).email);

  const read = async (session: ISession) =>
    settingsSchema.parse((await app.api.get('/control-settings', { token: session.token })).data);
  const settingOf = async (key: EControlSettingKey, session = ktt1) => {
    const { parameters, ceoOptions } = await read(session);
    const setting = [...parameters, ...ceoOptions].find((item) => item.key === key);
    if (!setting) throw new Error(`No setting ${key}`);
    return setting;
  };
  const versionOf = async (key: EControlSettingKey) => (await settingOf(key)).updatedAt;
  const patch = (session: ISession, path: string, body: object): Promise<IReply> =>
    app.api.patch(`/control-settings/${path}`, { ...session, ip: IP, body });
  /** Made from the confirmation switch as it is now, unless told which version was read. */
  const saveParameter = async (
    session: ISession,
    value: number,
    expectedUpdatedAt: unknown,
    {
      key = PeriodLockDeadlineDay,
      ...more
    }: {
      key?: EControlSettingKey;
      evidenceFileIds?: string[];
      expectedConfirmationUpdatedAt?: string | null;
    } = {},
  ) =>
    patch(session, `parameters/${key}`, {
      value,
      reason: 'Kịp báo cáo',
      expectedUpdatedAt,
      expectedConfirmationUpdatedAt: await versionOf(CeoConfirmsThresholdChange),
      ...more,
    });
  const saveOption = (
    session: ISession,
    key: EControlSettingKey,
    value: number,
    expectedUpdatedAt: unknown,
  ) => patch(session, `ceo-options/${key}`, { value, expectedUpdatedAt });
  const setConfirmation = async (isOn: boolean) => {
    const version = await versionOf(CeoConfirmsThresholdChange);
    const reply = await saveOption(tgd1, CeoConfirmsThresholdChange, Number(isOn), version);
    expect(reply.status).toBe(200);
  };
  const pendingRequest = () =>
    app.prisma.approvalRequest.findFirstOrThrow({ where: { status: 'PENDING' } });
  const approve = async () => {
    const { id } = await pendingRequest();
    const reply = await app.api.post(`/approvals/${id}/approve`, {
      ...tgd1,
      ip: IP,
      confirmPassword: PASSWORD,
    });
    expect(reply.status).toBe(200);
  };

  const linesOf = (key: EControlSettingKey) =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.ChangePolicy, companyId, objectId: `${companyId}:${key}` },
      orderBy: { seq: 'desc' },
    });
  const lastLineAt = async (key: EControlSettingKey) =>
    (await linesOf(key))[0]?.occurredAt.toISOString();
  /** Everything a save leaves behind. */
  const traces = async () => ({
    rows: await app.prisma.companyControlSetting.findMany({ orderBy: { key: 'asc' } }),
    lines: await app.prisma.auditLog.count({ where: { action: EAuditAction.ChangePolicy } }),
    notices: await app.prisma.notificationOutbox.count(),
    requests: await app.prisma.approvalRequest.count(),
  });
  const refusalOf = (reply: IReply) => {
    const { code, mentions } = mentionsSchema.parse(reply.body);
    return { status: reply.status, code, mentions };
  };
  const codesOf = (replies: IReply[]) =>
    replies.map((reply) => [reply.status, errorCodeSchema.parse(reply.body).code]);
  /** Sends a save that must be refused, and checks that it left nothing behind. */
  const refused = async (send: () => Promise<IReply>) => {
    const before = await traces();
    const reply = await send();
    expect(await traces()).toEqual(before);
    return refusalOf(reply);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    companyId = group.hoanLong.id;
    // The chief accountant of the setup holds a second role (E64): these two hold one each.
    ktt1 = await open((await newcomer(KTT1, CHIEF_ACCOUNTANT)).email);
    ktt2 = await open((await newcomer(KTT2, CHIEF_ACCOUNTANT)).email);
    tgd1 = await open(group.people.ceoHoanLong.email);
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  describe('a parameter saved at once', () => {
    beforeEach(() => setConfirmation(false));

    it('H68, H75 keeps the first save of a parameter nobody had set', async () => {
      expect((await saveParameter(ktt1, 15, null)).status).toBe(200);

      const reply = await refused(() => saveParameter(ktt2, 10, null));

      expect(reply).toEqual({
        status: 409,
        code: ControlSettingChanged,
        mentions: [
          PeriodLockDeadlineDay,
          KTT1,
          CHIEF_ACCOUNTANT,
          await lastLineAt(PeriodLockDeadlineDay),
        ],
      });
      const lines = await linesOf(PeriodLockDeadlineDay);
      expect(lines.map(({ actorId }) => actorId)).toEqual([ktt1.userId]);
      expect(
        await app.prisma.companyControlSetting.findMany({
          where: { companyId, key: PeriodLockDeadlineDay },
          select: { value: true, updatedById: true },
        }),
      ).toEqual([{ value: '15', updatedById: ktt1.userId }]);
    });

    it('H69, E69 keeps the newer save, and takes the next one made from it', async () => {
      await saveParameter(ktt1, 15, null);
      const t1 = await versionOf(PeriodLockDeadlineDay);
      expect((await saveParameter(ktt2, 12, t1)).status).toBe(200);

      const { code, mentions } = await refused(() => saveParameter(ktt1, 18, t1));
      const again = await saveParameter(ktt1, 18, await versionOf(PeriodLockDeadlineDay));

      expect([code, mentions[1]]).toEqual([ControlSettingChanged, KTT2]);
      expect(again.status).toBe(200);
      expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(18);
    });

    it('H70 tells the caller they saved it themselves', async () => {
      await saveParameter(ktt1, 15, null);
      const t = await versionOf(PeriodLockDeadlineDay);
      await saveParameter(ktt1, 14, t);

      expect(await refused(() => saveParameter(ktt1, 13, t))).toEqual({
        status: 409,
        code: ControlSettingChangedByYou,
        mentions: [PeriodLockDeadlineDay, await lastLineAt(PeriodLockDeadlineDay)],
      });
    });

    it('H71 answers a new version after each save', async () => {
      const first = await saveParameter(ktt1, 15, null);
      const t1 = settingsSchema.parse(first.data).parameters[0]?.updatedAt;
      const second = await saveParameter(ktt1, 16, t1);
      const t2 = settingsSchema.parse(second.data).parameters[0]?.updatedAt;

      expect([first.status, second.status]).toEqual([200, 200]);
      expect(t1).toEqual(expect.any(String));
      expect(t2).not.toBe(t1);
    });

    it('E60 of two first saves at once, one is kept', async () => {
      const before = await traces();

      const replies = await Promise.all([
        saveParameter(ktt1, 15, null),
        saveParameter(ktt2, 10, null),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const lost = replies.find(({ status }) => status === 409);
      expect(lost?.code).toBe(ControlSettingChanged);
      const after = await traces();
      expect(after.lines - before.lines).toBe(1);
      expect(after.rows.length - before.rows.length).toBe(1);
      expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(
        replies[0]?.status === 200 ? 15 : 10,
      );
    });

    it('E61 of two saves of one version at once, one is kept', async () => {
      await saveParameter(ktt1, 20, null);
      const t = await versionOf(PeriodLockDeadlineDay);
      const before = await traces();

      const replies = await Promise.all([saveParameter(ktt1, 15, t), saveParameter(ktt2, 10, t)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(ControlSettingChanged);
      expect((await traces()).lines - before.lines).toBe(1);
      expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(
        replies[0]?.status === 200 ? 15 : 10,
      );
    });

    it('E64 names the role that has the right, of the two someone holds', async () => {
      const { chiefAccountant } = group.people;
      const session = await open(chiefAccountant.email);
      expect(
        await app.prisma.userCompanyRole.count({ where: { userId: session.userId, companyId } }),
      ).toBe(2);
      await saveParameter(session, 15, null);

      const { mentions } = await refused(() => saveParameter(ktt2, 10, null));

      expect(mentions.slice(0, 3)).toEqual([
        PeriodLockDeadlineDay,
        chiefAccountant.name,
        CHIEF_ACCOUNTANT,
      ]);
    });

    it('E65 names nobody when the log does not know who', async () => {
      const row = await app.prisma.companyControlSetting.create({
        data: { companyId, key: PeriodLockDeadlineDay, value: '11' },
      });

      expect(await refused(() => saveParameter(ktt1, 10, null))).toEqual({
        status: 409,
        code: ControlSettingChanged,
        mentions: [PeriodLockDeadlineDay, '', '', row.updatedAt.toISOString()],
      });
    });

    it('E68 a save of another parameter does not stand in the way', async () => {
      await saveParameter(ktt1, 15, null);

      const reply = await saveParameter(ktt2, 60, null, { key: FsIssueDeadlineDays });

      expect(reply.status).toBe(200);
    });

    it('R74 refuses a version that is no instant', async () => {
      const before = await traces();
      for (const version of ['2026-W52-1', 5, '']) {
        const reply = await saveParameter(ktt1, 15, version);

        expect(codesOf([reply])).toEqual([[400, EApiErrorCode.ValidationFailed]]);
        expect(JSON.stringify(reply.body)).toContain('expectedUpdatedAt');
      }
      expect(await traces()).toEqual(before);
    });

    it('R75 refuses a version of a parameter never saved', async () => {
      const before = await traces();

      const reply = await saveParameter(ktt1, 15, '2027-01-12T03:05:00.000Z');

      expect(reply.status).toBe(400);
      expect(await traces()).toEqual(before);
    });

    it('R76, R77 the right and the range are answered before the version', async () => {
      await saveParameter(ktt1, 15, null);
      await allow(app, MANAGER, [[EAuditModule.Fin02, EPermissionAction.View]]);
      const viewer = await open(group.people.salesHead.email);

      const noRight = await saveParameter(viewer, 10, null);
      const outOfRange = await saveParameter(ktt2, 29, null);

      expect(codesOf([noRight, outOfRange])).toEqual([
        [403, EApiErrorCode.PermissionDenied],
        [400, EApiErrorCode.ControlValueOutOfRange],
      ]);
      expect(JSON.stringify(noRight.body)).not.toContain(KTT1);
    });
  });

  const uploadEvidence = async (session: ISession) => {
    const reply = await uploadFile(
      app.baseUrl,
      session,
      '/approvals/attachments/upload',
      'Quyet-dinh.pdf',
      PDF,
    );
    return z.looseObject({ storedFileId: z.uuid() }).parse(reply.data).storedFileId;
  };
  const attachedAtOf = async (id: string) =>
    (await app.prisma.storedFile.findUniqueOrThrow({ where: { id } })).attachedAt;

  describe('a parameter the CEO confirms', () => {
    it('H73, H74 a request and a save made before the confirmation are refused, naming the CEO', async () => {
      const v0 = await versionOf(PeriodLockDeadlineDay);
      expect((await saveParameter(ktt1, 15, v0)).status).toBe(200);
      await approve();
      const evidence = await uploadEvidence(ktt2);
      const byCeo = {
        status: 409,
        code: ControlSettingChanged,
        mentions: [
          PeriodLockDeadlineDay,
          group.people.ceoHoanLong.name,
          CEO,
          await lastLineAt(PeriodLockDeadlineDay),
        ],
      };

      expect(
        await refused(() => saveParameter(ktt2, 10, v0, { evidenceFileIds: [evidence] })),
      ).toEqual(byCeo);
      expect(await attachedAtOf(evidence)).toBeNull();

      await setConfirmation(false);
      expect(await refused(() => saveParameter(ktt2, 10, v0))).toEqual(byCeo);
      expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(15);
    });

    it('E66 a waiting request is told before an old version', async () => {
      await setConfirmation(false);
      await saveParameter(ktt1, 15, null);
      await setConfirmation(true);
      await saveParameter(ktt1, 12, await versionOf(PeriodLockDeadlineDay));

      const sent = await refused(() => saveParameter(ktt2, 10, null));
      await setConfirmation(false);
      const saved = await refused(() => saveParameter(ktt2, 10, null));

      expect([sent.code, saved.code]).toEqual([
        EApiErrorCode.ApprovalAlreadyPending,
        EApiErrorCode.ApprovalTargetLocked,
      ]);
    });

    it('E76 a confirmation and a save made before it, at once: the confirmed value stays', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const confirmed = 10 + round;
        await setConfirmation(true);
        const version = await versionOf(PeriodLockDeadlineDay);
        expect((await saveParameter(ktt1, confirmed, version)).status).toBe(200);
        const { id } = await pendingRequest();
        await setConfirmation(false);
        const before = (await linesOf(PeriodLockDeadlineDay)).length;
        const pause = new Promise((resolve) => {
          setTimeout(resolve, round * RACE_STEP_MS);
        });

        const [, saved] = await Promise.all([
          approve(),
          pause.then(() => saveParameter(ktt2, 25, version)),
        ]);

        // Too early, the request is told; too late, who confirmed it. Never saved in silence.
        expect(saved.status).toBe(409);
        expect([EApiErrorCode.ApprovalTargetLocked, ControlSettingChanged]).toContain(saved.code);
        expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(confirmed);
        const lines = await linesOf(PeriodLockDeadlineDay);
        expect(lines).toHaveLength(before + 1);
        expect(lines[0]).toMatchObject({ actorId: tgd1.userId, after: { value: confirmed } });
        expect(await app.prisma.approvalRequest.findUniqueOrThrow({ where: { id } })).toMatchObject(
          {
            status: 'APPROVED',
          },
        );
      }
    });

    it('E67 a request rejected or withdrawn leaves the version as it was', async () => {
      await saveParameter(ktt1, 15, null);
      const first = await pendingRequest();
      const rejected = await app.api.post(`/approvals/${first.id}/reject`, {
        ...tgd1,
        ip: IP,
        body: { note: 'Chưa cần' },
      });
      const sentAgain = await saveParameter(ktt1, 14, null);
      const second = await pendingRequest();
      const withdrawn = await app.api.post(`/approvals/${second.id}/withdraw`, {
        ...ktt1,
        ip: IP,
      });

      const byOther = await saveParameter(ktt2, 10, null);

      expect([rejected, sentAgain, withdrawn, byOther].map(({ status }) => status)).toEqual([
        200, 200, 200, 200,
      ]);
    });

    it('E72 a CEO option is saved while a parameter waits', async () => {
      await saveParameter(ktt1, 15, null);

      expect((await saveOption(tgd1, ReminderIntervalDays, 7, null)).status).toBe(200);
      expect((await pendingRequest()).status).toBe('PENDING');
    });

    it('R71, R72 a save or a request without a version is refused', async () => {
      const missing = () => [
        patch(ktt1, `parameters/${PeriodLockDeadlineDay}`, {
          value: 15,
          reason: 'x',
          expectedConfirmationUpdatedAt: null,
        }),
        patch(tgd1, `ceo-options/${ReminderIntervalDays}`, { value: 7 }),
      ];
      const waits = await traces();
      const whileOn = await Promise.all(missing());
      expect(await traces()).toEqual(waits);
      await setConfirmation(false);
      const applies = await traces();
      const whileOff = await Promise.all(missing());

      expect([...whileOn, ...whileOff].map(({ status }) => status)).toEqual([400, 400, 400, 400]);
      expect(await traces()).toEqual(applies);
    });
  });

  describe('a CEO option', () => {
    it('H72 a setting has no version until it is saved', async () => {
      const versions = async () => {
        const { parameters, ceoOptions } = await read(ktt1);
        return [...parameters, ...ceoOptions].map(({ updatedAt }) => updatedAt);
      };
      const never = await versions();

      await saveOption(tgd1, CeoConfirmsThresholdChange, 0, null);
      await saveOption(tgd1, ReminderIntervalDays, 7, null);
      await saveParameter(ktt1, 15, null);

      expect(never).toEqual([null, null, null, null]);
      expect(await versions()).toEqual([
        expect.any(String),
        null,
        expect.any(String),
        expect.any(String),
      ]);
    });

    it('H76 of two CEOs, the first save is kept', async () => {
      const tgd2 = await secondCeo();
      await saveOption(tgd1, ReminderIntervalDays, 7, null);

      expect(await refused(() => saveOption(tgd2, ReminderIntervalDays, 3, null))).toEqual({
        status: 409,
        code: ControlSettingChanged,
        mentions: [
          ReminderIntervalDays,
          group.people.ceoHoanLong.name,
          CEO,
          await lastLineAt(ReminderIntervalDays),
        ],
      });
      expect((await settingOf(ReminderIntervalDays)).value).toBe(7);
      expect(await linesOf(ReminderIntervalDays)).toHaveLength(1);
    });

    it('H77 tells the CEO they saved it themselves', async () => {
      const version = await versionOf(CeoConfirmsThresholdChange);
      await saveOption(tgd1, CeoConfirmsThresholdChange, 0, version);

      const reply = await refused(() => saveOption(tgd1, CeoConfirmsThresholdChange, 1, version));

      expect(reply).toMatchObject({
        code: ControlSettingChangedByYou,
        mentions: [CeoConfirmsThresholdChange, expect.any(String)],
      });
      expect((await settingOf(CeoConfirmsThresholdChange)).value).toBe(0);
    });

    it('E62 of two CEOs at once, one save is kept', async () => {
      const tgd2 = await secondCeo();
      for (const version of [null, 'read']) {
        const expected = version && (await versionOf(ReminderIntervalDays));
        const before = await traces();

        const replies = await Promise.all([
          saveOption(tgd1, ReminderIntervalDays, 7, expected),
          saveOption(tgd2, ReminderIntervalDays, 3, expected),
        ]);

        expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(replies.find(({ status }) => status === 409)?.code).toBe(ControlSettingChanged);
        expect((await traces()).lines - before.lines).toBe(1);
      }
    });

    it('R76 someone who is no CEO is not told who changed it', async () => {
      await saveOption(tgd1, ReminderIntervalDays, 7, null);

      const reply = await refused(() => saveOption(ktt1, ReminderIntervalDays, 3, null));

      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.CeoOptionNotCeo]);
      expect(reply.mentions).toEqual([group.hoanLong.name]);
    });
  });

  /** US-04 V13: the switch decides whether a change waits, so it is as it was when it was read. */
  describe('the confirmation switched while a parameter is edited (Tham số bước 3, QT-88)', () => {
    const switchedBy = async () => ({
      status: 409,
      code: ControlSettingChanged,
      mentions: [
        CeoConfirmsThresholdChange,
        group.people.ceoHoanLong.name,
        CEO,
        await lastLineAt(CeoConfirmsThresholdChange),
      ],
    });
    const readSwitch = () => versionOf(CeoConfirmsThresholdChange);

    it('H94 off when read and when saved: the value is in force at once', async () => {
      await setConfirmation(false);
      const read = await readSwitch();

      const reply = await saveParameter(ktt1, 15, null, { expectedConfirmationUpdatedAt: read });

      expect(reply.status).toBe(200);
      expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(15);
      expect(await linesOf(PeriodLockDeadlineDay)).toHaveLength(1);
    });

    it('H95 on when read and when sent: the request waits with its file', async () => {
      await setConfirmation(false);
      await setConfirmation(true);
      const read = await readSwitch();
      const evidence = await uploadEvidence(ktt1);

      const reply = await saveParameter(ktt1, 15, null, {
        evidenceFileIds: [evidence],
        expectedConfirmationUpdatedAt: read,
      });

      expect(reply.status).toBe(200);
      expect(await pendingRequest()).toMatchObject({ requesterId: ktt1.userId });
      expect(await attachedAtOf(evidence)).not.toBeNull();
      expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(20);
    });

    it.each([
      ['never saved', false],
      ['saved before', true],
    ])(
      'E77 a request for the CEO, the switch (%s) turned off meanwhile, is refused and keeps no file',
      async (_case, isSavedBefore) => {
        if (isSavedBefore) {
          await setConfirmation(false);
          await setConfirmation(true);
        }
        const read = await readSwitch();
        const evidence = await uploadEvidence(ktt1);
        await setConfirmation(false);

        const reply = await refused(() =>
          saveParameter(ktt1, 15, null, {
            evidenceFileIds: [evidence],
            expectedConfirmationUpdatedAt: read,
          }),
        );

        expect(reply).toEqual(await switchedBy());
        expect(await attachedAtOf(evidence)).toBeNull();
      },
    );

    it('E78 a save at once, the switch turned on meanwhile, sends no request', async () => {
      await setConfirmation(false);
      const read = await readSwitch();
      await setConfirmation(true);

      const reply = await refused(() =>
        saveParameter(ktt1, 15, null, { expectedConfirmationUpdatedAt: read }),
      );

      expect(reply).toEqual(await switchedBy());
    });

    it('E79 the switch turned off and a request sent, at once: never in force by itself', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        await setConfirmation(true);
        const read = await readSwitch();

        const [switched, sent] = await Promise.all([
          saveOption(tgd1, CeoConfirmsThresholdChange, 0, read),
          saveParameter(ktt1, 15, null, { expectedConfirmationUpdatedAt: read }),
        ]);

        expect(switched.status).toBe(200);
        expect((await settingOf(PeriodLockDeadlineDay)).value).toBe(20);
        const waiting = await app.prisma.approvalRequest.findMany({ where: { status: 'PENDING' } });
        if (sent.status === 200) {
          expect(waiting).toHaveLength(1);
          const withdrawn = await app.api.post(`/approvals/${waiting[0]?.id}/withdraw`, {
            ...ktt1,
            ip: IP,
          });
          expect(withdrawn.status).toBe(200);
        } else {
          expect(refusalOf(sent)).toEqual(await switchedBy());
          expect(waiting).toEqual([]);
        }
      }
    });

    it('R99 a save without the version of the switch is refused', async () => {
      const before = await traces();

      const reply = await patch(ktt1, `parameters/${PeriodLockDeadlineDay}`, {
        value: 15,
        reason: 'x',
        expectedUpdatedAt: null,
      });

      expect(codesOf([reply])).toEqual([[400, EApiErrorCode.ValidationFailed]]);
      expect(JSON.stringify(reply.body)).toContain('expectedConfirmationUpdatedAt');
      expect(await traces()).toEqual(before);
    });
  });
});
