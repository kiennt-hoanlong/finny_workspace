import {
  ECompanyStatus,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPermissionAction,
  IPartner,
  IPartnerCodeChange,
  IWorkingCompany,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { CompanyRole, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { ScheduledJobsService } from '../src/common/jobs/scheduled-jobs.service';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import {
  ICodeChangeReminderRun,
  PartnerCodeChangeRemindersService,
} from '../src/modules/partners/partner-code-change-reminders.service';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import { loginResultSchema, partnerCodeChangeSchema, partnerSchema } from './support/schemas';

const { ChiefAccountant, Ceo } = ECompanyRole;
const { Skipped, Waiting } = EPartnerCodeChangeStepStatus;
const DAY_MS = 24 * 60 * 60 * 1000;

/** What a run of the 08:00 job did. */
const ran = (reminded: number, passedOn: number, moved = 0): ICodeChangeReminderRun => ({
  reminded,
  passedOn,
  moved,
});

interface ISignedIn {
  id: string;
  token: string;
  companyId: string;
}

/** A notice as the outbox holds it, recipients by name. */
interface INoticeRow {
  kind: string;
  to: string;
  waitedDays?: number;
}

/** By recipient, then kind: the order of the notices of one transaction is not fixed. */
const byRecipient = (rows: readonly INoticeRow[]): INoticeRow[] =>
  [...rows].sort(
    (first, second) => first.to.localeCompare(second.to) || first.kind.localeCompare(second.kind),
  );

describe('FIN-03 QT-24.4: the notices and reminders of a code change request', () => {
  let app: ITestApp;
  let reminders: PartnerCodeChangeRemindersService;
  let hoanLong: IWorkingCompany;
  let accountant: ISignedIn;
  let chiefAccountant: ISignedIn;
  let secondChiefAccountant: ISignedIn;
  let ceo: ISignedIn;
  const names = new Map<string, string>();

  const signInAt = async (
    roles: CompanyRole[],
    name: string,
    company: IWorkingCompany = hoanLong,
  ): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: company.id, name });
    await Promise.all(roles.map((role) => grantRole(app, user.id, company.id, role)));
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    names.set(user.id, name);
    return { id: user.id, token: session.accessToken, companyId: company.id };
  };

  const post = (path: string, body: object, as: ISignedIn): Promise<IReply> =>
    app.api.post(path, { token: as.token, companyId: as.companyId, body });

  let partnerCount = 0;
  const createPartner = async (code: string): Promise<IPartner> => {
    partnerCount += 1;
    const reply = await post(
      '/partners',
      partnerBody({ code, name: `Đối tác số ${partnerCount}` }),
      accountant,
    );
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const send = async (
    partner: IPartner,
    newCode: string,
    as: ISignedIn,
  ): Promise<IPartnerCodeChange> => {
    const reply = await post(
      `/partners/${partner.id}/code-changes`,
      { newCode, reason: 'Chuẩn hoá mã' },
      as,
    );
    expect(reply.status).toBe(201);
    return partnerCodeChangeSchema.parse(reply.data);
  };

  const approve = (
    { id }: IPartnerCodeChange,
    role: TPartnerCodeChangeStepRole,
    as: ISignedIn,
  ): Promise<IReply> => post(`/partner-code-changes/${id}/approve`, { role }, as);

  const read = async ({ id }: IPartnerCodeChange, as: ISignedIn): Promise<IPartnerCodeChange> => {
    const reply = await app.api.get(`/partner-code-changes/${id}`, { token: as.token });
    expect(reply.status).toBe(200);
    return partnerCodeChangeSchema.parse(reply.data);
  };

  const waitingFor = async (as: ISignedIn): Promise<string[]> => {
    const reply = await app.api.get('/partner-code-changes/waiting-for-me', { token: as.token });
    expect(reply.status).toBe(200);
    return z
      .array(partnerCodeChangeSchema)
      .parse(reply.data)
      .map(({ newCode }) => newCode);
  };

  /** The notices recorded so far: by transaction, oldest first, then by recipient. */
  const notices = async (): Promise<INoticeRow[]> => {
    const rows = await app.prisma.notificationOutbox.findMany();
    return rows
      .map(({ kind, recipientUserIds, payload, createdAt }) => {
        const { waitedDays } = z.object({ waitedDays: z.number().optional() }).parse(payload);
        const [recipientId = ''] = recipientUserIds;
        const to = names.get(recipientId) ?? recipientId;
        return {
          createdAt,
          row: waitedDays === undefined ? { kind, to } : { kind, to, waitedDays },
        };
      })
      .sort(
        (first, second) =>
          first.createdAt.getTime() - second.createdAt.getTime() ||
          first.row.to.localeCompare(second.row.to),
      )
      .map(({ row }) => row);
  };

  /** The moment `days` whole days after the request was sent. */
  const daysAfterSending = async ({ id }: IPartnerCodeChange, days: number): Promise<Date> => {
    const row = await app.prisma.partnerCodeChange.findUniqueOrThrow({ where: { id } });
    return new Date(row.submittedAt.getTime() + days * DAY_MS);
  };

  /** The lines of the steps that moved by themselves (QT-24.2 b, e), oldest first. */
  const moves = async () => {
    const lines = await app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.PartnerCodeChange, source: EAuditSource.Schedule },
      orderBy: { seq: 'asc' },
    });
    const isMove = (values: unknown): boolean =>
      z.object({ waitingRole: z.string() }).safeParse(values).success;
    return lines.flatMap(({ before, after }) => (isMove(before) ? [{ before, after }] : []));
  };

  const stepsOf = ({ steps }: IPartnerCodeChange) =>
    steps.map(({ role, status, skipReason }) => ({ role, status, skipReason }));

  beforeAll(async () => {
    app = await startApp();
    reminders = app.get(PartnerCodeChangeRemindersService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    names.clear();
    await allowPartnerDirectory(app, { [Ceo]: [EPermissionAction.Update] });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await signInAt([CompanyRole.ACCOUNTANT], 'Kế toán');
    chiefAccountant = await signInAt([CompanyRole.CHIEF_ACCOUNTANT], 'Kế toán trưởng');
    secondChiefAccountant = await signInAt([CompanyRole.CHIEF_ACCOUNTANT], 'Kế toán trưởng 2');
    ceo = await signInAt([CompanyRole.CEO], 'Tổng giám đốc');
  });

  afterAll(() => app.close());

  it('tells every holder of the step that comes up, never the submitter (QT-24.4 c)', async () => {
    const partner = await createPartner('KH0007');

    const sent = await send(partner, 'KH-ANPHAT', accountant);

    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Kế toán trưởng' },
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Kế toán trưởng 2' },
    ]);
    expect(await app.prisma.notificationOutbox.findFirst()).toMatchObject({
      kind: ENotificationKind.PartnerCodeChangeTurn,
      payload: {
        oldCode: 'KH0007',
        newCode: 'KH-ANPHAT',
        companyName: 'Công ty Hoàn Long',
        link: `https://finny.test/catalogs/partners/code-changes/${sent.id}`,
      },
    });

    expect((await approve(sent, ChiefAccountant, chiefAccountant)).status).toBe(200);
    expect((await notices()).slice(2)).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);

    // The last step: the partner takes the code; nobody is told of a step, every CEO of the
    // change (QT-32 b), the submitter and the chief accountants to change it in MISA (QT-25 d).
    expect((await approve(sent, Ceo, ceo)).status).toBe(200);
    expect(byRecipient((await notices()).slice(3))).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán' },
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng' },
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng 2' },
      { kind: ENotificationKind.PartnerCodeChangedControl, to: 'Tổng giám đốc' },
    ]);
    const misaReminders = await app.prisma.notificationOutbox.findMany({
      where: { kind: ENotificationKind.PartnerCodeChangeMisaReminder },
    });
    expect(misaReminders.map(({ payload }) => payload)).toEqual(
      Array.from({ length: 3 }, () => ({
        companyNames: ['Công ty Hoàn Long'],
        oldCode: 'KH0007',
        newCode: 'KH-ANPHAT',
        link: `https://finny.test/catalogs/partners/code-changes/${sent.id}`,
      })),
    );
    // QT-25 e: once; the runs after it remind of nothing.
    expect(await reminders.remindAll(await daysAfterSending(sent, 30))).toEqual(ran(0, 0));
    expect(await notices()).toHaveLength(7);
  });

  it('reminds a submitter who holds the chief accountant role once (UC 4.10 8a)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', chiefAccountant);

    expect((await approve(sent, Ceo, ceo)).status).toBe(200);

    expect(byRecipient(await notices())).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng' },
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng 2' },
      { kind: ENotificationKind.PartnerCodeChangedControl, to: 'Tổng giám đốc' },
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
  });

  it('tells a locked submitter nothing, and still reminds the chief accountants (QT-24.1 e)', async () => {
    const rejected = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    const approved = await send(await createPartner('KH0008'), 'KH-MINHAN', accountant);
    await app.prisma.user.update({
      where: { id: accountant.id },
      data: { status: UserStatus.LOCKED },
    });
    await app.prisma.notificationOutbox.deleteMany();

    const replies = [
      await post(
        `/partner-code-changes/${rejected.id}/reject`,
        { role: ChiefAccountant, reason: 'Không cần đổi' },
        chiefAccountant,
      ),
      await approve(approved, ChiefAccountant, chiefAccountant),
      await approve(approved, Ceo, ceo),
    ];

    expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
    // Neither the rejection nor the reminder of MISA goes to the submitter.
    expect(byRecipient(await notices())).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng' },
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng 2' },
      { kind: ENotificationKind.PartnerCodeChangedControl, to: 'Tổng giám đốc' },
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
  });

  it('reminds the CEO of the company when no chief accountant is left there (FIN-04 QT-44 c)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    expect((await approve(sent, ChiefAccountant, chiefAccountant)).status).toBe(200);
    await app.prisma.user.updateMany({
      where: { id: { in: [chiefAccountant.id, secondChiefAccountant.id] } },
      data: { status: UserStatus.LOCKED },
    });
    await app.prisma.notificationOutbox.deleteMany();

    expect((await approve(sent, Ceo, ceo)).status).toBe(200);

    expect(byRecipient(await notices())).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán' },
      { kind: ENotificationKind.PartnerCodeChangedControl, to: 'Tổng giám đốc' },
      { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Tổng giám đốc' },
    ]);
  });

  it('tells the CEO once that the chief accountant step passed to them when no chief accountant is left (QT-24.2 e, UC 4.10 4e)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    const at = (days: number): Promise<Date> => daysAfterSending(sent, days);
    const lockChiefAccountants = (status: UserStatus) =>
      app.prisma.user.updateMany({
        where: { id: { in: [chiefAccountant.id, secondChiefAccountant.id] } },
        data: { status },
      });
    await lockChiefAccountants(UserStatus.LOCKED);
    await app.prisma.notificationOutbox.deleteMany();

    // Two backends running the job at once.
    const dayOne = await at(1);
    const runs = await Promise.all([reminders.remindAll(dayOne), reminders.remindAll(dayOne)]);

    expect(runs.reduce((moved, run) => moved + run.moved, 0)).toBe(1);
    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
    expect(await reminders.remindAll(await at(2))).toEqual(ran(0, 0));
    expect(await moves()).toEqual([
      {
        before: { waitingRole: ChiefAccountant, waitingCompanyId: hoanLong.id },
        after: {
          waitingRole: Ceo,
          waitingCompanyId: hoanLong.id,
          skipReason: EPartnerCodeChangeSkipReason.NoOtherHolder,
        },
      },
    ]);
    // The CEO step counts its days from the move.
    expect(await reminders.remindAll(await at(5))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(await at(6))).toEqual(ran(1, 0));
    expect(
      await app.prisma.partnerCodeChangeReminder.findFirst({ where: { approverRole: Ceo } }),
    ).toMatchObject({ seq: 1, waitedDays: 5 });

    // A chief accountant active again takes the step back, and is told so once.
    await lockChiefAccountants(UserStatus.ACTIVE);
    await app.prisma.notificationOutbox.deleteMany();
    expect(await reminders.remindAll(await at(7))).toEqual(ran(0, 0, 1));
    expect(await reminders.remindAll(await at(7))).toEqual(ran(0, 0));
    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Kế toán trưởng' },
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Kế toán trưởng 2' },
    ]);
    expect(await moves()).toHaveLength(2);
  });

  it('tells of a step that moved by itself within minutes, and reminds nobody then (QT-24.4 c)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    await app.prisma.notificationOutbox.deleteMany();
    // On the sixth day a reminder is due: the run every few minutes leaves it to 08:00.
    const sixthDay = await daysAfterSending(sent, 6);
    expect(await reminders.tellMoves(sixthDay)).toEqual(ran(0, 0));

    await app.prisma.user.updateMany({
      where: { id: { in: [chiefAccountant.id, secondChiefAccountant.id] } },
      data: { status: UserStatus.LOCKED },
    });
    expect(await reminders.tellMoves(sixthDay)).toEqual(ran(0, 0, 1));
    expect(await reminders.tellMoves(sixthDay)).toEqual(ran(0, 0));

    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
    expect(await moves()).toHaveLength(1);
    expect(await app.prisma.partnerCodeChangeReminder.count()).toBe(0);
  });

  it('looks for the moves every 5 minutes, once in each step of 5 minutes', async () => {
    const jobs = app.get(ScheduledJobsService);
    let runs = 0;
    jobs.register({
      name: 'e2e-every-5-minutes',
      at: { everyMinutes: 5 },
      run: () => {
        runs += 1;
        return Promise.resolve();
      },
    });
    const movesRun = () =>
      app.prisma.scheduledJob.findUnique({ where: { name: 'partner-code-change-step-moves' } });

    // 10:06 in Vietnam, two backends at once.
    const at1006 = new Date('2026-12-11T03:06:00Z');
    await Promise.all([jobs.runDueJobs(at1006), jobs.runDueJobs(at1006)]);
    expect(runs).toBe(1);
    expect(await movesRun()).toMatchObject({ scheduledFor: new Date('2026-12-11T03:05:00Z') });
    await jobs.runDueJobs(new Date('2026-12-11T03:09:59Z'));
    expect(runs).toBe(1);
    await jobs.runDueJobs(new Date('2026-12-11T03:10:00Z'));
    expect(runs).toBe(2);
    expect(await movesRun()).toMatchObject({
      scheduledFor: new Date('2026-12-11T03:10:00Z'),
      finishedAt: expect.any(Date) as unknown,
    });
  });

  it('tells the CEO of Hoàn Long once that the CEO step passed to them when the company has no CEO left (UC 4.10 5c)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const mindraAccountant = await signInAt([CompanyRole.ACCOUNTANT], 'Kế toán Mindra', mindra);
    const director = await signInAt([CompanyRole.CEO], 'Giám đốc Mindra', mindra);
    // Mindra has no chief accountant: its director decides.
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', mindraAccountant);
    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Giám đốc Mindra' },
    ]);
    await app.prisma.user.update({
      where: { id: director.id },
      data: { status: UserStatus.LOCKED },
    });
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await daysAfterSending(sent, 1))).toEqual(ran(0, 0, 1));
    expect(await reminders.remindAll(await daysAfterSending(sent, 1))).toEqual(ran(0, 0));

    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
    expect(await moves()).toEqual([
      {
        before: { waitingRole: Ceo, waitingCompanyId: mindra.id },
        after: { waitingRole: Ceo, waitingCompanyId: hoanLong.id, skipReason: null },
      },
    ]);
    expect((await approve(sent, Ceo, ceo)).status).toBe(200);
  });

  it('tells nobody again of a request sent before its turns were kept', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    await app.prisma.partnerCodeChangeTurn.deleteMany();
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await daysAfterSending(sent, 1))).toEqual(ran(0, 0));

    expect(await notices()).toEqual([]);
    // Kept as told when it was sent: its reminders count from then, as before.
    expect(await app.prisma.partnerCodeChangeTurn.findMany()).toMatchObject([
      {
        changeId: sent.id,
        seq: 1,
        approverRole: ChiefAccountant,
        toldAt: new Date(sent.submittedAt),
      },
    ]);
    expect(await reminders.remindAll(await daysAfterSending(sent, 5))).toEqual(ran(1, 0));
  });

  it('FIN-02 H41: reminds by "Số ngày nhắc lại" of the request company (Bảng 4.7e dòng 2)', async () => {
    const sent = await send(await createPartner('KH0008'), 'KH-BINHAN', accountant);
    const { approverCompanyId } = await app.prisma.partnerCodeChange.findUniqueOrThrow({
      where: { id: sent.id },
    });
    await app.prisma.companyControlSetting.create({
      data: { companyId: approverCompanyId, key: 'REMINDER_INTERVAL_DAYS', value: '2' },
    });

    expect(await reminders.remindAll(await daysAfterSending(sent, 1))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(await daysAfterSending(sent, 2))).toEqual(ran(1, 0));
  });

  it('reminds the step every 5 days, then passes the chief accountant step on (QT-24.4 a, QT-24.2 e)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    const at = (days: number): Promise<Date> => daysAfterSending(sent, days);
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await at(4))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(await at(5))).toEqual(ran(1, 0));
    // The run of the same day again, as a second backend would make it.
    expect(await reminders.remindAll(await at(5))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(await at(10))).toEqual(ran(1, 0));

    const sentReminders = await app.prisma.partnerCodeChangeReminder.findMany({
      orderBy: { seq: 'asc' },
    });
    expect(sentReminders).toMatchObject([
      { changeId: sent.id, approverRole: ChiefAccountant, seq: 1, waitedDays: 5 },
      { changeId: sent.id, approverRole: ChiefAccountant, seq: 2, waitedDays: 10 },
    ]);
    expect(await notices()).toEqual(
      [5, 5, 10, 10].map((waitedDays, index) => ({
        kind: ENotificationKind.PartnerCodeChangeReminder,
        to: index % 2 === 0 ? 'Kế toán trưởng' : 'Kế toán trưởng 2',
        waitedDays,
      })),
    );
    const reminderNotices = await app.prisma.notificationOutbox.findMany();
    expect(reminderNotices.map(({ payload }) => payload)).toContainEqual({
      oldCode: 'KH0007',
      newCode: 'KH-ANPHAT',
      companyName: 'Công ty Hoàn Long',
      link: `https://finny.test/catalogs/partners/code-changes/${sent.id}`,
      waitedDays: 10,
    });
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await at(14))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(await at(15))).toEqual(ran(0, 1));

    expect(stepsOf(await read(sent, accountant))).toEqual([
      {
        role: ChiefAccountant,
        status: Skipped,
        skipReason: EPartnerCodeChangeSkipReason.RemindedTwice,
      },
      { role: Ceo, status: Waiting, skipReason: null },
    ]);
    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
    expect(
      await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.PartnerCodeChange, source: EAuditSource.Schedule },
      }),
    ).toMatchObject([
      {
        action: EAuditAction.Update,
        source: EAuditSource.Schedule,
        actorId: null,
        companyId: hoanLong.id,
        objectId: sent.id,
        after: { skipReason: EPartnerCodeChangeSkipReason.RemindedTwice },
      },
    ]);
    // A page left open on the chief accountant step decides nothing any more.
    expect((await approve(sent, ChiefAccountant, chiefAccountant)).code).toBe(
      EApiErrorCode.PartnerCodeChangeDecided,
    );

    // The CEO step counts its own days, from when it came up.
    expect(await reminders.remindAll(await at(19))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(await at(20))).toEqual(ran(1, 0));
    expect(
      await app.prisma.partnerCodeChangeReminder.findFirst({ where: { approverRole: Ceo } }),
    ).toMatchObject({ seq: 1, waitedDays: 5 });

    const approved = await approve(sent, Ceo, ceo);
    expect(approved.status).toBe(200);
    expect(partnerCodeChangeSchema.parse(approved.data).status).toBe(
      EPartnerCodeChangeStatus.Approved,
    );
    expect(await reminders.remindAll(await at(40))).toEqual(ran(0, 0));
  });

  it('passes the chief accountant step on when the CEO sent the request too, to the CEO of the other company (QT-24.3 e)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const director = await signInAt([CompanyRole.CEO], 'Giám đốc Mindra', mindra);
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', ceo);
    const at = (days: number): Promise<Date> => daysAfterSending(sent, days);
    expect(await reminders.remindAll(await at(5))).toEqual(ran(1, 0));
    expect(await reminders.remindAll(await at(10))).toEqual(ran(1, 0));
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await at(15))).toEqual(ran(0, 1));

    expect(stepsOf(await read(sent, ceo))).toEqual([
      {
        role: ChiefAccountant,
        status: Skipped,
        skipReason: EPartnerCodeChangeSkipReason.RemindedTwice,
      },
      { role: Ceo, status: Waiting, skipReason: null },
    ]);
    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Giám đốc Mindra' },
    ]);
    expect((await approve(sent, Ceo, ceo)).code).toBe(EApiErrorCode.PermissionDenied);
    expect((await approve(sent, Ceo, director)).status).toBe(200);
  });

  it('passes the chief accountant step on to the CEO who sent the request when no other CEO is left (QT-24.3 e, UC 4.10 4g)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', ceo);
    const at = (days: number): Promise<Date> => daysAfterSending(sent, days);
    expect(await reminders.remindAll(await at(5))).toEqual(ran(1, 0));
    expect(await reminders.remindAll(await at(10))).toEqual(ran(1, 0));
    expect(await waitingFor(ceo)).toEqual([]);
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await at(15))).toEqual(ran(0, 1));

    expect(await notices()).toEqual([
      { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Tổng giám đốc' },
    ]);
    expect(await waitingFor(ceo)).toEqual(['KH-ANPHAT']);
    const approved = await approve(sent, Ceo, ceo);
    expect(partnerCodeChangeSchema.parse(approved.data)).toMatchObject({
      status: EPartnerCodeChangeStatus.Approved,
      partner: { code: 'KH-ANPHAT' },
    });
    expect(
      await app.prisma.auditLog.findMany({
        where: {
          objectType: EAuditObjectType.PartnerCodeChange,
          objectId: sent.id,
          action: EAuditAction.Approve,
        },
      }),
    ).toMatchObject([{ actorId: ceo.id, after: { role: Ceo, approvedOwnRequest: true } }]);
  });

  describe('with nobody left to decide the CEO step but the submitter (UC 4.10 4g)', () => {
    let mindra: IWorkingCompany;
    /** Chief accountant of Mindra, and CEO of Hoàn Long, whose other CEO is locked. */
    let mindraChief: ISignedIn;

    const lock = ({ id }: ISignedIn) =>
      app.prisma.user.update({ where: { id }, data: { status: UserStatus.LOCKED } });

    beforeEach(async () => {
      mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
      mindraChief = await signInAt([CompanyRole.CHIEF_ACCOUNTANT], 'Kế toán trưởng Mindra', mindra);
      await grantRole(app, mindraChief.id, hoanLong.id, CompanyRole.CEO);
      await lock(ceo);
    });

    it('tells the submitter that it is their turn as soon as they send', async () => {
      const sent = await send(await createPartner('DT00126'), 'DT00200', mindraChief);

      expect(await notices()).toEqual([
        { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Kế toán trưởng Mindra' },
      ]);
      expect(await waitingFor(mindraChief)).toEqual(['DT00200']);
      expect(await reminders.tellMoves(await daysAfterSending(sent, 1))).toEqual(ran(0, 0));
    });

    it('tells them when the last other CEO leaves, reminds them, and tells them of the change as a CEO', async () => {
      const director = await signInAt([CompanyRole.CEO], 'Giám đốc Mindra', mindra);
      const sent = await send(await createPartner('DT00126'), 'DT00200', mindraChief);
      const at = (days: number): Promise<Date> => daysAfterSending(sent, days);
      expect(await notices()).toEqual([
        { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Giám đốc Mindra' },
      ]);
      expect(await waitingFor(mindraChief)).toEqual([]);
      await lock(director);
      await app.prisma.notificationOutbox.deleteMany();

      expect(await reminders.tellMoves(await at(1))).toEqual(ran(0, 0, 1));
      expect(await reminders.tellMoves(await at(1))).toEqual(ran(0, 0));

      expect(await waitingFor(mindraChief)).toEqual(['DT00200']);
      expect(await moves()).toEqual([
        {
          before: { waitingRole: Ceo, waitingCompanyId: mindra.id },
          after: { waitingRole: Ceo, waitingCompanyId: hoanLong.id, skipReason: null },
        },
      ]);
      // No step comes after the CEO's: the third reminder is sent as the others are.
      for (const days of [5, 10, 15]) {
        expect(await reminders.remindAll(await at(days))).toEqual(ran(1, 0));
      }
      expect(await notices()).toEqual([
        { kind: ENotificationKind.PartnerCodeChangeTurn, to: 'Kế toán trưởng Mindra' },
        ...[5, 10, 15].map((waitedDays) => ({
          kind: ENotificationKind.PartnerCodeChangeReminder,
          to: 'Kế toán trưởng Mindra',
          waitedDays,
        })),
      ]);
      await app.prisma.notificationOutbox.deleteMany();

      expect((await approve(sent, Ceo, mindraChief)).status).toBe(200);

      // BA-Q-045: no notice of its own; the control notice, as any CEO gets, and MISA once (8a).
      expect(byRecipient(await notices())).toEqual([
        { kind: ENotificationKind.PartnerCodeChangedControl, to: 'Kế toán trưởng Mindra' },
        { kind: ENotificationKind.PartnerCodeChangeMisaReminder, to: 'Kế toán trưởng Mindra' },
      ]);
    });
  });

  it('neither approves nor rejects a request while no company has an active CEO, and reminds whoever takes the role at the next run (QT-24.2 b)', async () => {
    const sent = await send(await createPartner('DT00126'), 'DT00200', accountant);
    await app.prisma.user.update({ where: { id: ceo.id }, data: { status: UserStatus.LOCKED } });
    expect((await approve(sent, ChiefAccountant, chiefAccountant)).status).toBe(200);
    // The CEO step came up with that approval: its days count from then.
    const { decidedAt } = await app.prisma.partnerCodeChangeApproval.findFirstOrThrow({
      where: { changeId: sent.id },
    });
    const at = (days: number): Date => new Date(decidedAt.getTime() + days * DAY_MS);
    await app.prisma.notificationOutbox.deleteMany();

    for (const days of [5, 10, 15, 20]) {
      expect(await reminders.remindAll(at(days))).toEqual(ran(0, 0));
    }

    expect(await notices()).toEqual([]);
    expect(await app.prisma.partnerCodeChangeReminder.count()).toBe(0);
    expect(await read(sent, accountant)).toMatchObject({
      status: EPartnerCodeChangeStatus.Pending,
      partner: { code: 'DT00126' },
    });

    const newCeo = await signInAt([CompanyRole.CEO], 'Tổng giám đốc mới');

    expect(await waitingFor(newCeo)).toEqual(['DT00200']);
    // The next 08:00, not the next fifth day; the reminders after it come 5 days apart again.
    expect(await reminders.remindAll(at(21))).toEqual(ran(1, 0));
    expect(await reminders.remindAll(at(25))).toEqual(ran(0, 0));
    expect(await reminders.remindAll(at(26))).toEqual(ran(1, 0));
    expect(await notices()).toEqual(
      [21, 26].map((waitedDays) => ({
        kind: ENotificationKind.PartnerCodeChangeReminder,
        to: 'Tổng giám đốc mới',
        waitedDays,
      })),
    );
    expect((await approve(sent, Ceo, newCeo)).status).toBe(200);
  });

  it('waits without reminders while the company is inactive (QT-24.2 g)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: ECompanyStatus.Inactive },
    });

    expect(await reminders.remindAll(await daysAfterSending(sent, 6))).toEqual(ran(0, 0));

    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: ECompanyStatus.Active },
    });
    expect(await reminders.remindAll(await daysAfterSending(sent, 7))).toEqual(ran(1, 0));
    expect(await app.prisma.partnerCodeChangeReminder.findMany()).toMatchObject([
      { seq: 1, waitedDays: 7 },
    ]);
  });

  it('neither reminds nor moves a request listed while its company is inactive, then reminds once (TASK-1334 E27)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    const setStatus = (status: ECompanyStatus) =>
      app.prisma.company.update({ where: { id: hoanLong.id }, data: { status } });
    await app.prisma.notificationOutbox.deleteMany();
    await setStatus(ECompanyStatus.Inactive);

    expect(await waitingFor(chiefAccountant)).toEqual(['KH-ANPHAT']);
    expect(await reminders.remindAll(await daysAfterSending(sent, 5))).toEqual(ran(0, 0));
    expect(await reminders.tellMoves(await daysAfterSending(sent, 5))).toEqual(ran(0, 0));
    expect(await notices()).toEqual([]);
    expect(await app.prisma.partnerCodeChangeReminder.count()).toBe(0);
    expect(await moves()).toEqual([]);
    expect(await waitingFor(chiefAccountant)).toEqual(['KH-ANPHAT']);

    await setStatus(ECompanyStatus.Active);
    expect(await reminders.remindAll(await daysAfterSending(sent, 6))).toEqual(ran(1, 0));
    expect(await reminders.remindAll(await daysAfterSending(sent, 6))).toEqual(ran(0, 0));
    expect(await app.prisma.partnerCodeChangeReminder.count()).toBe(1);
  });

  it('lists the requests whose waiting step the caller decides, oldest first', async () => {
    const first = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    await send(await createPartner('KH0008'), 'KH-MINHAN', accountant);

    expect(await waitingFor(chiefAccountant)).toEqual(['KH-ANPHAT', 'KH-MINHAN']);
    expect(await waitingFor(ceo)).toEqual([]);
    expect(await waitingFor(accountant)).toEqual([]);

    expect((await approve(first, ChiefAccountant, chiefAccountant)).status).toBe(200);

    expect(await waitingFor(chiefAccountant)).toEqual(['KH-MINHAN']);
    expect(await waitingFor(secondChiefAccountant)).toEqual(['KH-MINHAN']);
    expect(await waitingFor(ceo)).toEqual(['KH-ANPHAT']);

    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: ECompanyStatus.Inactive },
    });
    // Issue #119: a request of a company that stopped stays with whose turn it is.
    expect(await waitingFor(chiefAccountant)).toEqual(['KH-MINHAN']);
    expect(await waitingFor(ceo)).toEqual(['KH-ANPHAT']);
    expect(await waitingFor(accountant)).toEqual([]);
  });
});
