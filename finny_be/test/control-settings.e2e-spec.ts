import { EApiErrorCode, EAuditAction, ECompanyStatus, EControlSettingKey } from '@finny/shared';
import { OutboxStatus } from '@prisma/client';
import { z } from 'zod';
import { ApprovalsService } from '../src/modules/approvals/approvals.service';
import { IGroup, ISession, openSession, PASSWORD, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { errorCodeSchema, mentionsSchema } from './support/schemas';

const IP = '203.0.113.143';
const { PeriodLockDeadlineDay, CeoConfirmsThresholdChange, ReminderIntervalDays } =
  EControlSettingKey;

const settingSchema = z.looseObject({
  key: z.string(),
  value: z.number(),
  updatedAt: z.iso.datetime().nullable(),
  pending: z.looseObject({ requestId: z.uuid(), value: z.number() }).nullable(),
});
const settingsSchema = z.looseObject({
  parameters: z.array(settingSchema),
  ceoOptions: z.array(settingSchema),
  requiresCeoConfirmation: z.boolean(),
  canEditCeoOptions: z.boolean(),
});

describe('FIN-02 UC 4.7: control parameters and CEO options', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let tgd: ISession;

  const read = async (session: ISession) =>
    settingsSchema.parse((await app.api.get('/control-settings', { token: session.token })).data);
  const lockDayOf = async (session: ISession) =>
    (await read(session)).parameters.find((item) => item.key === PeriodLockDeadlineDay);
  const versionOf = async (session: ISession, key: EControlSettingKey) => {
    const { parameters, ceoOptions } = await read(session);
    return [...parameters, ...ceoOptions].find((item) => item.key === key)?.updatedAt;
  };
  const changeParameter = async (session: ISession, body: object): Promise<IReply> =>
    app.api.patch(`/control-settings/parameters/${PeriodLockDeadlineDay}`, {
      ...session,
      ip: IP,
      body: {
        value: 15,
        reason: 'Rút ngắn hạn khóa kỳ',
        expectedUpdatedAt: await versionOf(session, PeriodLockDeadlineDay),
        expectedConfirmationUpdatedAt: await versionOf(session, CeoConfirmsThresholdChange),
        ...body,
      },
    });
  const changeOption = async (session: ISession, key: EControlSettingKey, value: number) =>
    app.api.patch(`/control-settings/ceo-options/${key}`, {
      ...session,
      ip: IP,
      body: { value, expectedUpdatedAt: await versionOf(session, key) },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const { chiefAccountant, ceoHoanLong } = group.people;
    ktt = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.hoanLong.id });
    tgd = await openSession(app, ceoHoanLong.email, { ip: IP, companyId: group.hoanLong.id });
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  it('H20 every company starts with the values set at installation', async () => {
    const settings = await read(ktt);

    expect(settings.parameters.map((item) => item.value)).toEqual([20, 90]);
    expect(settings.ceoOptions.map((item) => item.value)).toEqual([1, 5]);
    expect(settings).toMatchObject({ requiresCeoConfirmation: true, canEditCeoOptions: false });
  });

  it('H22, H23 with the confirmation on the value waits, then applies once the CEO confirms', async () => {
    const sent = await changeParameter(ktt, {});
    const waiting = await lockDayOf(ktt);
    const request = await app.prisma.approvalRequest.findFirstOrThrow();

    const approved = await app.api.post(`/approvals/${request.id}/approve`, {
      ...tgd,
      ip: IP,
      confirmPassword: PASSWORD,
    });

    expect(sent.status).toBe(200);
    expect(waiting).toMatchObject({ value: 20, pending: { value: 15 } });
    expect(approved.status).toBe(200);
    expect(await lockDayOf(ktt)).toMatchObject({ value: 15, pending: null });
  });

  it('E21 two parallel requests for one parameter keep one waiting', async () => {
    const replies = await Promise.all([changeParameter(ktt, {}), changeParameter(ktt, {})]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    expect(await app.prisma.approvalRequest.count({ where: { status: 'PENDING' } })).toBe(1);
  });

  it('H21, R41 with the confirmation off the value applies at once, never without a reason', async () => {
    await changeOption(tgd, CeoConfirmsThresholdChange, 0);

    const empty = await changeParameter(ktt, { reason: '  ' });
    const saved = await changeParameter(ktt, {});

    expect(mentionsSchema.parse(empty.body).code).toBe(EApiErrorCode.ControlReasonRequired);
    expect(saved.status).toBe(200);
    expect(await lockDayOf(ktt)).toMatchObject({ value: 15, pending: null });
    expect(
      await app.prisma.notificationOutbox.count({ where: { kind: 'CONTROL_SETTING_CHANGED' } }),
    ).toBe(1);
  });

  it('E22 turning the confirmation off keeps the waiting request; the parameter stays locked', async () => {
    await changeParameter(ktt, {});
    const request = await app.prisma.approvalRequest.findFirstOrThrow();
    await changeOption(tgd, CeoConfirmsThresholdChange, 0);

    const blocked = await changeParameter(ktt, { value: 10 });
    const other = await app.api.patch(
      `/control-settings/parameters/${EControlSettingKey.FsIssueDeadlineDays}`,
      {
        ...ktt,
        ip: IP,
        body: {
          value: 60,
          reason: 'Kịp kiểm toán',
          expectedUpdatedAt: null,
          expectedConfirmationUpdatedAt: await versionOf(ktt, CeoConfirmsThresholdChange),
        },
      },
    );

    expect(blocked.status).toBe(409);
    expect(mentionsSchema.parse(blocked.body).code).toBe(EApiErrorCode.ApprovalTargetLocked);
    expect(await lockDayOf(ktt)).toMatchObject({ value: 20, pending: { value: 15 } });
    expect(other.status).toBe(200);
    const approved = await app.api.post(`/approvals/${request.id}/approve`, {
      ...tgd,
      ip: IP,
      confirmPassword: PASSWORD,
    });
    expect(approved.status).toBe(200);
    expect(await lockDayOf(ktt)).toMatchObject({ value: 15, pending: null });
  });

  it('H31, R50 only a CEO of the company changes a CEO option', async () => {
    const refused = await changeOption(ktt, ReminderIntervalDays, 7);
    const saved = await changeOption(tgd, ReminderIntervalDays, 7);

    expect(refused.status).toBe(403);
    expect(mentionsSchema.parse(refused.body).code).toBe(EApiErrorCode.CeoOptionNotCeo);
    expect(saved.status).toBe(200);
    expect((await read(ktt)).ceoOptions[1]?.value).toBe(7);
  });

  it('H40 a request is reminded by the days of its company', async () => {
    await changeOption(tgd, ReminderIntervalDays, 3);
    await changeParameter(ktt, {});
    const request = await app.prisma.approvalRequest.findFirstOrThrow();
    const after = (days: number) => new Date(request.createdAt.getTime() + days * 86_400_000);
    const approvals = app.get(ApprovalsService);

    expect(await approvals.remindDue(after(2))).toBe(0);
    expect(await approvals.remindDue(after(3))).toBe(1);
  });

  const withdraw = (session: ISession, id: string) =>
    app.api.post(`/approvals/${id}/withdraw`, { ...session, ip: IP });
  const findRequest = () => app.prisma.approvalRequest.findFirstOrThrow();

  it.each([
    ['confirmed', 'approve', {}, 'APPROVED'],
    ['rejected', 'reject', { note: 'Chưa cần đổi' }, 'REJECTED'],
  ])(
    'US-04 R82 a request the CEO %s is not withdrawn (QT-83 c)',
    async (_case, decision, body, status) => {
      await changeParameter(ktt, {});
      const { id } = await findRequest();
      const decided = await app.api.post(`/approvals/${id}/${decision}`, {
        ...tgd,
        ip: IP,
        body,
        confirmPassword: PASSWORD,
      });

      const reply = await withdraw(ktt, id);

      expect(decided.status).toBe(200);
      expect(reply.status).toBe(409);
      expect(mentionsSchema.parse(reply.body).code).toBe(EApiErrorCode.ApprovalWithdrawDecided);
      expect((await findRequest()).status).toBe(status);
    },
  );

  describe('US-04 an inactive company is view only (QT-83 c2, FIN-01 QT-16.2 a)', () => {
    const stopCompany = () =>
      app.prisma.company.update({
        where: { id: group.hoanLong.id },
        data: { status: ECompanyStatus.Inactive },
      });
    /** Everything a write would leave behind. */
    const traces = async () => ({
      settings: await app.prisma.companyControlSetting.findMany({ orderBy: { key: 'asc' } }),
      requests: await app.prisma.approvalRequest.findMany(),
      lines: await app.prisma.auditLog.count({ where: { action: EAuditAction.ChangePolicy } }),
    });

    it.each([
      ['R93 a parameter', () => changeParameter(ktt, {})],
      ['R94 a CEO option', () => changeOption(tgd, CeoConfirmsThresholdChange, 0)],
    ])('%s is not changed', async (_case, send) => {
      await stopCompany();
      const before = await traces();

      const reply = await send();

      expect(reply.status).toBe(403);
      expect(errorCodeSchema.parse(reply.body).code).toBe(EApiErrorCode.CompanyInactive);
      expect(await traces()).toEqual(before);
    });

    it('R95 a request that waits is not withdrawn, even by its requester', async () => {
      await changeParameter(ktt, {});
      const { id } = await findRequest();
      await stopCompany();
      const before = await traces();

      const reply = await withdraw(ktt, id);

      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.ApprovalCompanyInactive,
        mentions: ['Hoàn Long'],
      });
      expect(await traces()).toEqual(before);
      expect((await findRequest()).status).toBe('PENDING');
    });
  });

  describe('US-04 a reason sent around the form (2.3 dòng 9, MSG-CHUNG-21)', () => {
    const traces = async () => ({
      settings: await app.prisma.companyControlSetting.findMany({ orderBy: { key: 'asc' } }),
      requests: await app.prisma.approvalRequest.count(),
      lines: await app.prisma.auditLog.count({ where: { action: EAuditAction.ChangePolicy } }),
    });

    it('R100, E90 the confirmation off: 1.001 characters are refused, 1.000 are saved', async () => {
      await changeOption(tgd, CeoConfirmsThresholdChange, 0);
      const before = await traces();

      const long = await changeParameter(ktt, { reason: 'a'.repeat(1001) });
      expect(long.status).toBe(400);
      expect(long.code).toBe(EApiErrorCode.ControlReasonTooLong);
      expect(await traces()).toEqual(before);

      expect((await changeParameter(ktt, { reason: 'a'.repeat(1000) })).status).toBe(200);
      expect(await lockDayOf(ktt)).toMatchObject({ value: 15, pending: null });
    });

    it('R101 the confirmation on: the limit stays the 500 of the send dialog', async () => {
      const before = await traces();

      for (const length of [501, 1001]) {
        const reply = await changeParameter(ktt, { reason: 'a'.repeat(length) });
        expect(reply.status).toBe(400);
        expect(reply.code).toBe(EApiErrorCode.ApprovalReasonTooLong);
      }
      expect(await traces()).toEqual(before);
    });
  });
});
