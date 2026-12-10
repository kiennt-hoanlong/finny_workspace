import {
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
import { CompanyRole, CompanyStatus } from '@prisma/client';
import { z } from 'zod';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { PartnerCodeChangeRemindersService } from '../src/modules/partners/partner-code-change-reminders.service';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import { loginResultSchema, partnerCodeChangeSchema, partnerSchema } from './support/schemas';

const { ChiefAccountant, Ceo } = ECompanyRole;
const { Skipped, Waiting } = EPartnerCodeChangeStepStatus;
const DAY_MS = 24 * 60 * 60 * 1000;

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

describe('FIN-03 QT-24.4: the notices and reminders of a code change request', () => {
  let app: ITestApp;
  let reminders: PartnerCodeChangeRemindersService;
  let hoanLong: IWorkingCompany;
  let accountant: ISignedIn;
  let chiefAccountant: ISignedIn;
  let secondChiefAccountant: ISignedIn;
  let ceo: ISignedIn;
  const names = new Map<string, string>();

  const signInAt = async (roles: CompanyRole[], name: string): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: hoanLong.id, name });
    await Promise.all(roles.map((role) => grantRole(app, user.id, hoanLong.id, role)));
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    names.set(user.id, name);
    return { id: user.id, token: session.accessToken, companyId: hoanLong.id };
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
    // change (QT-32 b).
    expect((await approve(sent, Ceo, ceo)).status).toBe(200);
    expect((await notices()).slice(3)).toEqual([
      { kind: ENotificationKind.PartnerCodeChangedControl, to: 'Tổng giám đốc' },
    ]);
  });

  it('reminds the step every 5 days, then passes the chief accountant step on (QT-24.4 a, QT-24.2 e)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    const at = (days: number): Promise<Date> => daysAfterSending(sent, days);
    await app.prisma.notificationOutbox.deleteMany();

    expect(await reminders.remindAll(await at(4))).toEqual({ reminded: 0, passedOn: 0 });
    expect(await reminders.remindAll(await at(5))).toEqual({ reminded: 1, passedOn: 0 });
    // The run of the same day again, as a second backend would make it.
    expect(await reminders.remindAll(await at(5))).toEqual({ reminded: 0, passedOn: 0 });
    expect(await reminders.remindAll(await at(10))).toEqual({ reminded: 1, passedOn: 0 });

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

    expect(await reminders.remindAll(await at(14))).toEqual({ reminded: 0, passedOn: 0 });
    expect(await reminders.remindAll(await at(15))).toEqual({ reminded: 0, passedOn: 1 });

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
    expect(await reminders.remindAll(await at(19))).toEqual({ reminded: 0, passedOn: 0 });
    expect(await reminders.remindAll(await at(20))).toEqual({ reminded: 1, passedOn: 0 });
    expect(
      await app.prisma.partnerCodeChangeReminder.findFirst({ where: { approverRole: Ceo } }),
    ).toMatchObject({ seq: 1, waitedDays: 5 });

    const approved = await approve(sent, Ceo, ceo);
    expect(approved.status).toBe(200);
    expect(partnerCodeChangeSchema.parse(approved.data).status).toBe(
      EPartnerCodeChangeStatus.Approved,
    );
    expect(await reminders.remindAll(await at(40))).toEqual({ reminded: 0, passedOn: 0 });
  });

  it('keeps reminding the chief accountant when the CEO sent the request (QT-24.3 b)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', ceo);
    const at = (days: number): Promise<Date> => daysAfterSending(sent, days);

    await reminders.remindAll(await at(5));
    await reminders.remindAll(await at(10));

    expect(await reminders.remindAll(await at(15))).toEqual({ reminded: 1, passedOn: 0 });
    expect(stepsOf(await read(sent, ceo))[0]).toEqual({
      role: ChiefAccountant,
      status: Waiting,
      skipReason: null,
    });
  });

  it('waits without reminders while the company is inactive (QT-24.2 g)', async () => {
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', accountant);
    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: CompanyStatus.INACTIVE },
    });

    expect(await reminders.remindAll(await daysAfterSending(sent, 6))).toEqual({
      reminded: 0,
      passedOn: 0,
    });

    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: CompanyStatus.ACTIVE },
    });
    expect(await reminders.remindAll(await daysAfterSending(sent, 7))).toEqual({
      reminded: 1,
      passedOn: 0,
    });
    expect(await app.prisma.partnerCodeChangeReminder.findMany()).toMatchObject([
      { seq: 1, waitedDays: 7 },
    ]);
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
      data: { status: CompanyStatus.INACTIVE },
    });
    expect(await waitingFor(chiefAccountant)).toEqual([]);
  });
});
