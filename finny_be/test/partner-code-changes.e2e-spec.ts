import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPartnerSearchMatchField,
  IPartner,
  IPartnerCodeChange,
  EPermissionAction,
  IWorkingCompany,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { PartnerMisaRemindersService } from '../src/modules/partners/partner-misa-reminders.service';
import { createCompany, createEmployee, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { holdRows, waitForBlocked } from './support/overlap';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  loginResultSchema,
  partnerCodeChangePreviewSchema,
  partnerCodeChangeSchema,
  partnerListItemSchema,
  partnerSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

const { ChiefAccountant, Ceo } = ECompanyRole;
const { Pending, Approved, Rejected, Withdrawn } = EPartnerCodeChangeStatus;
const { Skipped, Waiting, Upcoming, Undecided } = EPartnerCodeChangeStepStatus;
const { SubmitterHoldsRole, NoOtherHolder } = EPartnerCodeChangeSkipReason;
const STEP_APPROVED = EPartnerCodeChangeStepStatus.Approved;
const STEP_REJECTED = EPartnerCodeChangeStepStatus.Rejected;

const REASON = 'Chuẩn hoá mã theo tên viết tắt';

interface ISignedIn {
  id: string;
  token: string;
  /** The working company, sent with each write (FIN-01 QT-08 d). */
  companyId: string;
}

/** A row of "Các bước duyệt", with its company by code. */
interface IStepRow {
  role: TPartnerCodeChangeStepRole;
  company: string;
  status: EPartnerCodeChangeStepStatus;
  skipReason: EPartnerCodeChangeSkipReason | null;
}

const stepRow = (
  role: TPartnerCodeChangeStepRole,
  status: EPartnerCodeChangeStepStatus,
  company = 'HL',
  skipReason: EPartnerCodeChangeSkipReason | null = null,
): IStepRow => ({ role, company, status, skipReason });

const stepsOf = ({ steps }: IPartnerCodeChange): IStepRow[] =>
  steps.map(({ role, company, status, skipReason }) => ({
    role,
    company: company.code,
    status,
    skipReason,
  }));

describe('FIN-03 UC 4.10: partner code changes', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  /** Holds neither role of the steps: sends, never decides. */
  let accountant: ISignedIn;
  let chiefAccountant: ISignedIn;
  let ceo: ISignedIn;

  const signInAt = async (
    company: IWorkingCompany,
    roles: CompanyRole[],
    name: string,
  ): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: company.id, name });
    await Promise.all(roles.map((role) => grantRole(app, user.id, company.id, role)));
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    return { id: user.id, token: session.accessToken, companyId: company.id };
  };

  const get = (path: string, as: Pick<ISignedIn, 'token'>): Promise<IReply> =>
    app.api.get(path, { token: as.token });
  const post = (path: string, body: object, as: ISignedIn): Promise<IReply> =>
    app.api.post(path, { token: as.token, companyId: as.companyId, body });

  let partnerCount = 0;
  /** Named without its code: a search by a code finds the partner by that code alone. */
  const createPartnerReply = (code: string): Promise<IReply> => {
    partnerCount += 1;
    return post('/partners', partnerBody({ code, name: `Đối tác số ${partnerCount}` }), accountant);
  };

  const createPartner = async (code: string): Promise<IPartner> => {
    const reply = await createPartnerReply(code);
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const codeOf = async (partner: IPartner): Promise<string> =>
    partnerSchema.parse((await get(`/partners/${partner.id}`, accountant)).data).code;

  const sendReply = (partner: IPartner, newCode: string, as: ISignedIn): Promise<IReply> =>
    post(`/partners/${partner.id}/code-changes`, { newCode, reason: REASON }, as);

  const send = async (
    partner: IPartner,
    newCode: string,
    as: ISignedIn,
  ): Promise<IPartnerCodeChange> => {
    const reply = await sendReply(partner, newCode, as);
    expect(reply.status).toBe(201);
    return partnerCodeChangeSchema.parse(reply.data);
  };

  const approve = (
    { id }: IPartnerCodeChange,
    role: TPartnerCodeChangeStepRole,
    as: ISignedIn,
  ): Promise<IReply> => post(`/partner-code-changes/${id}/approve`, { role }, as);

  const reject = (
    { id }: IPartnerCodeChange,
    role: TPartnerCodeChangeStepRole,
    reason: string,
    as: ISignedIn,
  ): Promise<IReply> => post(`/partner-code-changes/${id}/reject`, { role, reason }, as);

  const withdraw = ({ id }: IPartnerCodeChange, as: ISignedIn): Promise<IReply> =>
    post(`/partner-code-changes/${id}/withdraw`, {}, as);

  const read = async ({ id }: IPartnerCodeChange, as: ISignedIn): Promise<IPartnerCodeChange> => {
    const reply = await get(`/partner-code-changes/${id}`, as);
    expect(reply.status).toBe(200);
    return partnerCodeChangeSchema.parse(reply.data);
  };

  const pendingOf = async (
    partner: IPartner,
    as: ISignedIn,
  ): Promise<IPartnerCodeChange | null> => {
    const reply = await get(`/partners/${partner.id}/code-changes/pending`, as);
    expect(reply.status).toBe(200);
    return partnerCodeChangeSchema.nullable().parse(reply.data);
  };

  /** Answers with the request as the command left it. */
  const decided = (reply: IReply): IPartnerCodeChange => {
    expect(reply.status).toBe(200);
    return partnerCodeChangeSchema.parse(reply.data);
  };

  const statusAndCode = ({ status, code }: IReply): [number, string | undefined] => [status, code];

  /** The page of a request, which its notices link to. */
  const linkOf = ({ id }: IPartnerCodeChange): string =>
    `https://finny.test/catalogs/partners/code-changes/${id}`;

  /** What told a submitter that their request was rejected (UC 4.10 4a). */
  const rejectionNotices = () =>
    app.prisma.notificationOutbox.findMany({
      where: { kind: ENotificationKind.PartnerCodeChangeRejected },
      select: { recipientUserIds: true, payload: true },
    });

  /** Who the notices of a kind went to, an id for each notice. */
  const recipientsOf = async (kind: string): Promise<string[]> => {
    const notices = await app.prisma.notificationOutbox.findMany({
      where: { kind },
      select: { recipientUserIds: true },
    });
    return notices.flatMap(({ recipientUserIds }) => recipientUserIds).sort();
  };

  /** Who was reminded to change the code in MISA too (QT-25 d). */
  const misaReminderRecipients = (): Promise<string[]> =>
    recipientsOf(ENotificationKind.PartnerCodeChangeMisaReminder);

  /** What an approval that went through leaves: its row, and the notices it sends. */
  const leftBy = async ({
    id,
  }: IPartnerCodeChange): Promise<{ approvals: number; notices: number }> => ({
    approvals: await app.prisma.partnerCodeChangeApproval.count({ where: { changeId: id } }),
    notices: await app.prisma.notificationOutbox.count(),
  });

  const setStatusOf = ({ id }: ISignedIn, status: UserStatus) =>
    app.prisma.user.update({ where: { id }, data: { status } });

  /** What the log keeps of each approval, oldest first. */
  const approvalLines = async ({ id }: IPartnerCodeChange) => {
    const lines = await app.prisma.auditLog.findMany({
      where: {
        objectType: EAuditObjectType.PartnerCodeChange,
        objectId: id,
        action: EAuditAction.Approve,
      },
      orderBy: { seq: 'asc' },
    });
    return lines.map(({ actorId, after }) => ({ actorId, after }));
  };

  /** The texts of the mails sent to a user under `subject`: mails go out after the answer. */
  const mailsTo = async ({ id }: ISignedIn, subject: string): Promise<string[]> => {
    const { email } = await app.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { email: true },
    });
    const texts = (): string[] =>
      app.outbox
        .filter((mail) => mail.to === email && mail.subject === subject)
        .map(({ text }) => text);
    for (let round = 0; round < 80 && texts().length === 0; round += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 100);
      });
    }
    return texts();
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    // A CEO may send a request too where the matrix gives the role the Update cell (QT-19 d).
    await allowPartnerDirectory(app, { [ECompanyRole.Ceo]: [EPermissionAction.Update] });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await signInAt(hoanLong, [CompanyRole.ACCOUNTANT], 'Kế toán Hoàn Long');
    chiefAccountant = await signInAt(
      hoanLong,
      [CompanyRole.CHIEF_ACCOUNTANT],
      'Kế toán trưởng Hoàn Long',
    );
    ceo = await signInAt(hoanLong, [CompanyRole.CEO], 'Tổng giám đốc Hoàn Long');
  });

  afterAll(() => app.close());

  it('answers only a signed-in user', async () => {
    const id = randomUUID();

    const replies = await Promise.all([
      app.api.post(`/partners/${id}/code-changes`, { body: {} }),
      app.api.get(`/partners/${id}/code-changes/pending`),
      app.api.get('/partner-code-changes/preview'),
      app.api.get(`/partner-code-changes/${id}`),
      app.api.post(`/partner-code-changes/${id}/approve`, { body: {} }),
      app.api.post(`/partner-code-changes/${id}/reject`, { body: {} }),
      app.api.post(`/partner-code-changes/${id}/withdraw`, { body: {} }),
    ]);

    expect(replies.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401, 401, 401]);
  });

  // P0-S5 of the FIN-03 plan.
  it('changes KH0007 to KH-ANPHAT once the chief accountant, then the CEO, approve', async () => {
    const partner = await createPartner('KH0007');

    const sent = await send(partner, ' kh-anphat ', accountant);

    expect(sent).toMatchObject({
      partner: { id: partner.id, code: 'KH0007' },
      oldCode: 'KH0007',
      newCode: 'KH-ANPHAT',
      reason: REASON,
      status: Pending,
      company: { id: hoanLong.id, code: 'HL', isActive: true },
      submittedBy: { id: accountant.id, name: 'Kế toán Hoàn Long' },
      submitterRoles: [ECompanyRole.Accountant],
      closedAt: null,
      mergedInto: null,
      misaCompanies: [],
      viewer: { canWithdraw: true, decidableRole: null },
    });
    expect(stepsOf(sent)).toEqual([stepRow(ChiefAccountant, Waiting), stepRow(Ceo, Upcoming)]);
    await expect(codeOf(partner)).resolves.toBe('KH0007');
    await expect(pendingOf(partner, ceo)).resolves.toMatchObject({
      id: sent.id,
      viewer: { canWithdraw: false, decidableRole: null },
    });
    expect(statusAndCode(await sendReply(partner, 'KH-AP', chiefAccountant))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangePending,
    ]);
    await expect(read(sent, chiefAccountant)).resolves.toMatchObject({
      viewer: { canWithdraw: false, decidableRole: ChiefAccountant },
    });

    const afterChiefAccountant = decided(await approve(sent, ChiefAccountant, chiefAccountant));

    expect(afterChiefAccountant).toMatchObject({
      status: Pending,
      viewer: { decidableRole: null, isKeptOffCeoStep: false },
    });
    expect(stepsOf(afterChiefAccountant)).toEqual([
      stepRow(ChiefAccountant, STEP_APPROVED),
      stepRow(Ceo, Waiting),
    ]);
    expect(afterChiefAccountant.steps[0]).toMatchObject({
      decidedBy: { id: chiefAccountant.id, name: 'Kế toán trưởng Hoàn Long' },
      rejectReason: null,
    });
    await expect(codeOf(partner)).resolves.toBe('KH0007');
    await expect(read(sent, ceo)).resolves.toMatchObject({ viewer: { decidableRole: Ceo } });

    const approved = decided(await approve(sent, Ceo, ceo));

    expect(approved).toMatchObject({
      status: Approved,
      partner: { id: partner.id, code: 'KH-ANPHAT' },
      misaCompanies: [{ id: hoanLong.id, code: 'HL', name: 'Công ty Hoàn Long' }],
      viewer: { canWithdraw: false, decidableRole: null },
    });
    expect(approved.closedAt).not.toBeNull();
    expect(stepsOf(approved)).toEqual([
      stepRow(ChiefAccountant, STEP_APPROVED),
      stepRow(Ceo, STEP_APPROVED),
    ]);
    expect(approved.steps[1]).toMatchObject({ decidedBy: { id: ceo.id } });
    await expect(codeOf(partner)).resolves.toBe('KH-ANPHAT');
    const found = await get('/partners?q=KH0007', accountant);
    expect(
      z
        .array(partnerListItemSchema)
        .parse(found.data)
        .map(({ id }) => id),
    ).toEqual([partner.id]);
    await expect(pendingOf(partner, ceo)).resolves.toBeNull();
  });

  it('finds the partner by the code it had, saying the code is an old one (QT-25 b)', async () => {
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    decided(await approve(sent, ChiefAccountant, chiefAccountant));
    decided(await approve(sent, Ceo, ceo));

    const found = await get('/partners?q=KH0007', accountant);

    // The list writes "KH0007 là mã cũ của đối tác này" under KH-ANPHAT.
    expect(
      z
        .array(partnerListItemSchema)
        .parse(found.data)
        .map(({ code, searchMatches }) => ({ code, searchMatches })),
    ).toEqual([
      {
        code: 'KH-ANPHAT',
        searchMatches: [
          { field: EPartnerSearchMatchField.OldCode, value: 'KH0007', bankName: null },
        ],
      },
    ]);
  });

  it('skips the chief accountant step when a chief accountant sends: only the CEO approves (P0-S5)', async () => {
    const partner = await createPartner('KH0007');

    const sent = await send(partner, 'KH-ANPHAT', chiefAccountant);

    expect(sent.submitterRoles).toEqual([ChiefAccountant]);
    expect(stepsOf(sent)).toEqual([
      stepRow(ChiefAccountant, Skipped, 'HL', SubmitterHoldsRole),
      stepRow(Ceo, Waiting),
    ]);
    expect(sent.viewer).toEqual({
      canWithdraw: true,
      decidableRole: null,
      isKeptOffCeoStep: false,
    });
    expect(decided(await approve(sent, Ceo, ceo))).toMatchObject({
      status: Approved,
      partner: { code: 'KH-ANPHAT' },
    });
  });

  it('skips the CEO step when the CEO sends: the chief accountant approves last (UC 4.10 5b)', async () => {
    const partner = await createPartner('KH0007');

    const sent = await send(partner, 'KH-ANPHAT', ceo);

    expect(stepsOf(sent)).toEqual([
      stepRow(ChiefAccountant, Waiting),
      stepRow(Ceo, Skipped, 'HL', SubmitterHoldsRole),
    ]);
    expect(decided(await approve(sent, ChiefAccountant, chiefAccountant))).toMatchObject({
      status: Approved,
      partner: { code: 'KH-ANPHAT' },
    });
  });

  // P0-S5 of the FIN-03 plan.
  it('closes the request when the chief accountant rejects it with a reason, and keeps the code', async () => {
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);

    const blank = await reject(sent, ChiefAccountant, '   ', chiefAccountant);
    const rejected = decided(
      await reject(sent, ChiefAccountant, 'KH-ANPHAT đã dành cho khách hàng khác', chiefAccountant),
    );

    expect(statusAndCode(blank)).toEqual([400, EApiErrorCode.ValidationFailed]);
    expect(rejected).toMatchObject({
      status: Rejected,
      partner: { code: 'KH0007' },
      viewer: { canWithdraw: false, decidableRole: null },
    });
    expect(stepsOf(rejected)).toEqual([
      stepRow(ChiefAccountant, STEP_REJECTED),
      stepRow(Ceo, Undecided),
    ]);
    expect(rejected.steps[0]).toMatchObject({
      decidedBy: { id: chiefAccountant.id },
      rejectReason: 'KH-ANPHAT đã dành cho khách hàng khác',
    });
    await expect(codeOf(partner)).resolves.toBe('KH0007');
    expect(statusAndCode(await approve(sent, Ceo, ceo))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangeDecided,
    ]);
    await expect(pendingOf(partner, accountant)).resolves.toBeNull();
    expect((await sendReply(partner, 'KH-ANPHAT', accountant)).status).toBe(201);
  });

  it('tells the submitter once, with the reason, that the chief accountant rejected the request (UC 4.10 4a)', async () => {
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    const reason = 'KH-ANPHAT đã dành cho khách hàng khác';

    decided(await reject(sent, ChiefAccountant, reason, chiefAccountant));

    await expect(rejectionNotices()).resolves.toEqual([
      {
        recipientUserIds: [accountant.id],
        payload: {
          oldCode: 'KH0007',
          newCode: 'KH-ANPHAT',
          companyName: 'Công ty Hoàn Long',
          reason,
          link: linkOf(sent),
        },
      },
    ]);
    await expect(mailsTo(accountant, 'Finny: yêu cầu đổi mã bị từ chối')).resolves.toEqual([
      'Yêu cầu đổi mã KH0007 thành KH-ANPHAT của Công ty Hoàn Long bị từ chối, mã giữ nguyên. ' +
        `Lý do: ${reason}: ${linkOf(sent)}`,
    ]);
  });

  it('lets the CEO reject at their step with a reason only: the code stays and the submitter is told (UC 4.10 5a)', async () => {
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    decided(await approve(sent, ChiefAccountant, chiefAccountant));
    const reason = 'KH-ANPHAT chưa có bên MISA';

    const blank = await reject(sent, Ceo, '   ', ceo);

    expect(statusAndCode(blank)).toEqual([400, EApiErrorCode.ValidationFailed]);
    const waiting = await read(sent, ceo);
    expect(waiting).toMatchObject({ status: Pending, viewer: { decidableRole: Ceo } });
    expect(stepsOf(waiting)).toEqual([
      stepRow(ChiefAccountant, STEP_APPROVED),
      stepRow(Ceo, Waiting),
    ]);
    await expect(rejectionNotices()).resolves.toEqual([]);

    const rejected = decided(await reject(sent, Ceo, reason, ceo));

    expect(rejected).toMatchObject({
      status: Rejected,
      partner: { code: 'KH0007' },
      viewer: { canWithdraw: false, decidableRole: null },
    });
    expect(rejected.closedAt).not.toBeNull();
    expect(stepsOf(rejected)).toEqual([
      stepRow(ChiefAccountant, STEP_APPROVED),
      stepRow(Ceo, STEP_REJECTED),
    ]);
    expect(rejected.steps[1]).toMatchObject({ decidedBy: { id: ceo.id }, rejectReason: reason });
    await expect(codeOf(partner)).resolves.toBe('KH0007');
    await expect(pendingOf(partner, accountant)).resolves.toBeNull();
    await expect(rejectionNotices()).resolves.toEqual([
      {
        recipientUserIds: [accountant.id],
        payload: {
          oldCode: 'KH0007',
          newCode: 'KH-ANPHAT',
          companyName: 'Công ty Hoàn Long',
          reason,
          link: linkOf(sent),
        },
      },
    ]);
    // QT-18: the rejection is logged; the blank one left nothing.
    await expect(
      app.prisma.auditLog.findMany({
        where: {
          objectType: EAuditObjectType.PartnerCodeChange,
          objectId: sent.id,
          action: EAuditAction.Update,
        },
        select: { actorId: true, after: true },
      }),
    ).resolves.toMatchObject([
      { actorId: ceo.id, after: { status: Rejected, role: Ceo, rejectReason: reason } },
    ]);
  });

  it('lets one of two chief accountants deciding at once decide: the other is told it was decided', async () => {
    const second = await signInAt(
      hoanLong,
      [CompanyRole.CHIEF_ACCOUNTANT],
      'Kế toán trưởng thứ hai',
    );

    for (let round = 0; round < ROUNDS; round += 1) {
      const partner = await createPartner(`KH000${round}`);
      const sent = await send(partner, `KH-MOI-${round}`, accountant);

      const replies = await Promise.all([
        approve(sent, ChiefAccountant, chiefAccountant),
        reject(sent, ChiefAccountant, 'Không cần đổi', second),
      ]);

      expect(replies.map(({ status }) => status).sort((a, b) => a - b)).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.PartnerCodeChangeDecided,
      );
      await expect(
        app.prisma.partnerCodeChangeApproval.count({ where: { changeId: sent.id } }),
      ).resolves.toBe(1);
    }
  });

  it('lets one of two CEOs approving the last step at once approve: the code changes once', async () => {
    const second = await signInAt(hoanLong, [CompanyRole.CEO], 'Tổng giám đốc thứ hai');

    for (let round = 0; round < ROUNDS; round += 1) {
      const partner = await createPartner(`KH000${round}`);
      const sent = await send(partner, `KH-MOI-${round}`, chiefAccountant);
      await app.prisma.notificationOutbox.deleteMany();

      const replies = await Promise.all([approve(sent, Ceo, ceo), approve(sent, Ceo, second)]);

      expect(replies.map(statusAndCode).sort(([a], [b]) => a - b)).toEqual([
        [200, undefined],
        [409, EApiErrorCode.PartnerCodeChangeDecided],
      ]);
      await expect(codeOf(partner)).resolves.toBe(`KH-MOI-${round}`);
      // One approval; one control notice to each CEO, one reminder of MISA to the submitter.
      await expect(leftBy(sent)).resolves.toEqual({ approvals: 1, notices: 3 });
      await expect(recipientsOf(ENotificationKind.PartnerCodeChangedControl)).resolves.toEqual(
        [ceo.id, second.id].sort(),
      );
      await expect(recipientsOf(ENotificationKind.PartnerCodeChangeMisaReminder)).resolves.toEqual([
        chiefAccountant.id,
      ]);
    }
  });

  it('lets either the last approval or the withdrawal through, never both', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const partner = await createPartner(`KH000${round}`);
      // Sent by a chief accountant: the CEO step is the only one, so its approval moves the code.
      const sent = await send(partner, `KH-MOI-${round}`, chiefAccountant);

      const replies = await Promise.all([approve(sent, Ceo, ceo), withdraw(sent, chiefAccountant)]);

      expect(replies.map(statusAndCode).sort(([a], [b]) => a - b)).toEqual([
        [200, undefined],
        [409, EApiErrorCode.PartnerCodeChangeDecided],
      ]);
      const closed = await read(sent, ceo);
      const expected = closed.status === Approved ? `KH-MOI-${round}` : `KH000${round}`;
      expect([Approved, Withdrawn]).toContain(closed.status);
      await expect(codeOf(partner)).resolves.toBe(expected);
    }
  });

  it('applies a decision to the step the page showed, never to the step after it (SQ-5)', async () => {
    const second = await signInAt(
      hoanLong,
      [CompanyRole.CHIEF_ACCOUNTANT],
      'Kế toán trưởng thứ hai',
    );
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    decided(await approve(sent, ChiefAccountant, chiefAccountant));

    // The second chief accountant's page still shows the chief accountant step waiting.
    const stale = await reject(sent, ChiefAccountant, 'Không cần đổi', second);

    expect(statusAndCode(stale)).toEqual([409, EApiErrorCode.PartnerCodeChangeDecided]);
    await expect(read(sent, ceo)).resolves.toMatchObject({ status: Pending });
    expect(stepsOf(await read(sent, ceo))[1]).toEqual(stepRow(Ceo, Waiting));
  });

  it('lets only a holder of the role of the waiting step decide it: not the submitter, nor one person both steps, while somebody else can', async () => {
    const holdsBoth = await signInAt(
      hoanLong,
      [CompanyRole.CHIEF_ACCOUNTANT, CompanyRole.CEO],
      'Giữ cả hai vai trò',
    );
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    // The submitter takes the role of the step after sending.
    await grantRole(app, accountant.id, hoanLong.id, CompanyRole.CHIEF_ACCOUNTANT);

    const byCeo = await approve(sent, ChiefAccountant, ceo);
    const bySubmitter = await approve(sent, ChiefAccountant, accountant);
    decided(await approve(sent, ChiefAccountant, holdsBoth));
    const bothSteps = await approve(sent, Ceo, holdsBoth);

    expect(statusAndCode(byCeo)).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect(statusAndCode(bySubmitter)).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect(statusAndCode(bothSteps)).toEqual([403, EApiErrorCode.PermissionDenied]);
    await expect(read(sent, holdsBoth)).resolves.toMatchObject({
      viewer: { decidableRole: null },
    });
    expect(decided(await approve(sent, Ceo, ceo))).toMatchObject({ status: Approved });
  });

  it('lets only the submitter withdraw, while the request waits (UC 4.10 3d)', async () => {
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', accountant);

    const byOther = await withdraw(sent, chiefAccountant);
    const withdrawn = decided(await withdraw(sent, accountant));

    expect(statusAndCode(byOther)).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect(withdrawn).toMatchObject({
      status: Withdrawn,
      partner: { code: 'KH0007' },
      viewer: { canWithdraw: false, decidableRole: null },
    });
    expect(withdrawn.closedAt).not.toBeNull();
    expect(stepsOf(withdrawn)).toEqual([
      stepRow(ChiefAccountant, Undecided),
      stepRow(Ceo, Undecided),
    ]);
    expect(statusAndCode(await approve(sent, ChiefAccountant, chiefAccountant))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangeDecided,
    ]);
    await expect(pendingOf(partner, accountant)).resolves.toBeNull();
  });

  it('answers what the same person sends again as done, and writes it once (FIN-03 mục 6)', async () => {
    const second = await signInAt(
      hoanLong,
      [CompanyRole.CHIEF_ACCOUNTANT],
      'Kế toán trưởng thứ hai',
    );
    const countLines = (action: EAuditAction): Promise<number> =>
      app.prisma.auditLog.count({
        where: { objectType: EAuditObjectType.PartnerCodeChange, action },
      });
    const partner = await createPartner('KH0007');

    const sent = await send(partner, 'KH-ANPHAT', accountant);
    const sentAgain = await send(partner, 'KH-ANPHAT', accountant);
    const refused = [
      await sendReply(partner, 'KH-AP', accountant),
      await sendReply(partner, 'KH-ANPHAT', chiefAccountant),
    ];

    expect(sentAgain).toEqual(sent);
    expect(refused.map(statusAndCode)).toEqual(
      refused.map(() => [409, EApiErrorCode.PartnerCodeChangePending]),
    );
    expect(await countLines(EAuditAction.Create)).toBe(1);

    const approved = decided(await approve(sent, ChiefAccountant, chiefAccountant));
    const approvedAgain = decided(await approve(sent, ChiefAccountant, chiefAccountant));

    expect(approvedAgain).toEqual(approved);
    expect(statusAndCode(await approve(sent, ChiefAccountant, second))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangeDecided,
    ]);

    const rejected = decided(await reject(sent, Ceo, 'Không cần đổi', ceo));
    const rejectedAgain = decided(await reject(sent, Ceo, ' Không cần đổi ', ceo));

    expect(rejectedAgain).toEqual(rejected);
    // One approval, one rejection.
    expect(await countLines(EAuditAction.Approve)).toBe(1);
    expect(await countLines(EAuditAction.Update)).toBe(1);
    await expect(rejectionNotices()).resolves.toHaveLength(1);
    // Another reason, or an approval, is another decision.
    const others = [
      await reject(sent, Ceo, 'Mã đã dành cho đối tác khác', ceo),
      await approve(sent, Ceo, ceo),
    ];
    expect(others.map(statusAndCode)).toEqual(
      others.map(() => [409, EApiErrorCode.PartnerCodeChangeDecided]),
    );
    // Their approval of the first step stays made whatever became of the request since.
    expect(decided(await approve(sent, ChiefAccountant, chiefAccountant))).toMatchObject({
      status: Rejected,
    });

    const withdrawable = await send(partner, 'KH-ANPHAT', accountant);
    const withdrawn = decided(await withdraw(withdrawable, accountant));
    expect(decided(await withdraw(withdrawable, accountant))).toEqual(withdrawn);
    expect(statusAndCode(await withdraw(sent, accountant))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangeDecided,
    ]);
  });

  it('takes one request and one decision pressed twice at once a single time (FIN-03 mục 6)', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const partner = await createPartner(`KH000${round}`);

      const requests = await Promise.all(
        [1, 2].map(() => send(partner, `KH-MOI-${round}`, chiefAccountant)),
      );
      const [sent, sentAgain] = requests;
      if (!sent) {
        throw new Error('Nothing was sent');
      }
      expect(sentAgain?.id).toBe(sent.id);
      const replies = await Promise.all([approve(sent, Ceo, ceo), approve(sent, Ceo, ceo)]);

      expect(replies.map((reply) => decided(reply).status)).toEqual([Approved, Approved]);
      await expect(codeOf(partner)).resolves.toBe(`KH-MOI-${round}`);
      await expect(
        app.prisma.partnerCodeChange.count({ where: { partnerId: partner.id } }),
      ).resolves.toBe(1);
    }
  });

  it('keeps an old code to its partner: nobody else takes it, the partner may take it back (QT-01, UC 4.10 3a)', async () => {
    const partner = await createPartner('KH0007');
    const other = await createPartner('KH0008');
    decided(await approve(await send(partner, 'KH-ANPHAT', chiefAccountant), Ceo, ceo));

    const created = await createPartnerReply('KH0007');
    const replies = await Promise.all([
      sendReply(other, 'KH0007', accountant),
      sendReply(other, 'KH-ANPHAT', accountant),
      sendReply(other, 'KH0008', accountant),
    ]);
    const back = await send(partner, 'KH0007', chiefAccountant);
    decided(await approve(back, Ceo, ceo));

    expect(statusAndCode(created)).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    expect(replies.map(statusAndCode)).toEqual([
      [409, EApiErrorCode.PartnerCodeTaken],
      [409, EApiErrorCode.PartnerCodeTaken],
      [409, EApiErrorCode.PartnerCodeTaken],
    ]);
    await expect(codeOf(partner)).resolves.toBe('KH0007');
    expect(statusAndCode(await createPartnerReply('KH-ANPHAT'))).toEqual([
      409,
      EApiErrorCode.PartnerCodeTaken,
    ]);
  });

  it('refuses the codes of a deleted partner, and a new code longer than 30 characters (UC 4.10 3a, QT-02 a)', async () => {
    const partner = await createPartner('KH0007');
    // KH0009 became KH-SAOMAI, then was deleted: it keeps both codes (QT-12 d).
    const deleted = await createPartner('KH0009');
    decided(await approve(await send(deleted, 'KH-SAOMAI', chiefAccountant), Ceo, ceo));
    const removed = await app.api.delete(`/partners/${deleted.id}`, {
      token: accountant.token,
      companyId: accountant.companyId,
    });
    expect(removed.status).toBe(204);
    const longest = 'KH-'.padEnd(30, 'A');

    const [byCode, byOldCode, tooLong] = [
      await sendReply(partner, 'KH-SAOMAI', accountant),
      await sendReply(partner, 'kh0009', accountant),
      await sendReply(partner, `${longest}A`, accountant),
    ];

    expect([byCode, byOldCode, tooLong].map(statusAndCode)).toEqual([
      [409, EApiErrorCode.PartnerCodeTaken],
      [409, EApiErrorCode.PartnerCodeTaken],
      [400, EApiErrorCode.ValidationFailed],
    ]);
    // The length of the new code is the one fault named.
    expect(z.object({ errors: z.array(z.string()) }).parse(tooLong.body).errors).toEqual([
      'newCode must be shorter than or equal to 30 characters',
    ]);
    await expect(pendingOf(partner, accountant)).resolves.toBeNull();
    await expect(send(partner, longest, accountant)).resolves.toMatchObject({ newCode: longest });
  });

  describe('to a code of a partner merged into it (QT-01, UC 4.10 3a)', () => {
    const taken = [409, EApiErrorCode.PartnerCodeTaken];
    let kept: IPartner;
    let merged: IPartner;
    let other: IPartner;

    beforeEach(async () => {
      kept = await createPartner('DT00015');
      merged = await createPartner('KH-03');
      other = await createPartner('KH0008');
    });

    const changeCode = async (partner: IPartner, newCode: string): Promise<void> => {
      decided(await approve(await send(partner, newCode, chiefAccountant), Ceo, ceo));
      expect(await codeOf(partner)).toBe(newCode);
    };

    it('goes through for the partner kept alone, and the merged one keeps carrying the code', async () => {
      await mergeThroughSuggestion(app, kept, merged);

      const refused = [
        await sendReply(other, 'KH-03', accountant),
        await createPartnerReply('KH-03'),
      ];
      await changeCode(kept, 'KH-03');
      refused.push(await createPartnerReply('KH-03'));

      expect(refused.map(statusAndCode)).toEqual([taken, taken, taken]);
      expect(await codeOf(merged)).toBe('KH-03');
    });

    /** What the search box finds for a code, with why each partner is there. */
    const found = async (code: string, filter = '') =>
      z
        .array(partnerListItemSchema)
        .parse((await get(`/partners?q=${code}${filter}`, accountant)).data)
        .map(({ id, searchMatches }) => ({ id, searchMatches }));

    it('leaves the code to find the partner kept alone, but in the list of the merged ones (UC 4.1 4a)', async () => {
      await mergeThroughSuggestion(app, kept, merged);
      await changeCode(kept, 'KH-03');

      expect(await found('KH-03')).toEqual([{ id: kept.id, searchMatches: [] }]);
      expect(await found('KH-03', '&status=MERGED')).toEqual([
        { id: merged.id, searchMatches: [] },
      ]);
    });

    it('goes through for its old codes too, of a code change or of a file, which then find the partner kept alone', async () => {
      await changeCode(merged, 'KH-04');
      await app.prisma.partnerImportedCode.create({
        data: { code: 'MISA-03', partnerId: merged.id, createdById: accountant.id },
      });
      await mergeThroughSuggestion(app, kept, { ...merged, code: 'KH-04' });

      for (const oldCode of ['KH-03', 'MISA-03']) {
        expect(statusAndCode(await sendReply(other, oldCode, accountant))).toEqual(taken);
        expect((await found(oldCode)).map(({ id }) => id)).toEqual([merged.id]);
        await changeCode(kept, oldCode);
        expect(await found(oldCode)).toEqual([{ id: kept.id, searchMatches: [] }]);
      }
    });

    it('goes through for the last one kept, once the partner that took the code is merged in turn (QT-13.5)', async () => {
      await mergeThroughSuggestion(app, kept, merged);
      await changeCode(kept, 'KH-03');
      await mergeThroughSuggestion(app, other, { ...kept, code: 'KH-03' });

      await changeCode(other, 'KH-03');

      expect([await codeOf(merged), await codeOf(kept)]).toEqual(['KH-03', 'KH-03']);
    });
  });

  it('refuses the last approval when another partner took the code meanwhile, and the request still waits (UC 4.10 6c)', async () => {
    const partner = await createPartner('DT00126');
    const sent = await send(partner, 'DT00200', chiefAccountant);
    await createPartner('DT00200');
    await app.prisma.notificationOutbox.deleteMany();

    const approval = await approve(sent, Ceo, ceo);

    expect(statusAndCode(approval)).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    await expect(read(sent, ceo)).resolves.toMatchObject({
      status: Pending,
      viewer: { decidableRole: Ceo },
    });
    await expect(codeOf(partner)).resolves.toBe('DT00126');
    await expect(leftBy(sent)).resolves.toEqual({ approvals: 0, notices: 0 });

    // What the screen then tells the approver to do: reject it, and the sender sends another code.
    decided(await reject(sent, Ceo, 'Mã DT00200 đã có đối tác khác dùng', ceo));
    await expect(send(partner, 'DT00201', chiefAccountant)).resolves.toMatchObject({
      status: Pending,
    });
  });

  it('changes nothing when the last approval fails halfway, and the same approval sent again goes through (UC 4.10 6c)', async () => {
    const partner = await createPartner('DT00126');
    const sent = await send(partner, 'DT00200', accountant);
    decided(await approve(sent, ChiefAccountant, chiefAccountant));
    const { prisma } = app;
    const state = async () => ({
      partner: await prisma.partner.findUniqueOrThrow({ where: { id: partner.id } }),
      request: await prisma.partnerCodeChange.findUniqueOrThrow({
        where: { id: sent.id },
        select: { status: true, closedAt: true, misaCompanyIds: true },
      }),
      decisions: await prisma.partnerCodeChangeApproval.findMany({
        where: { changeId: sent.id },
        select: { approverRole: true, decidedById: true },
      }),
      notices: await prisma.notificationOutbox.count(),
      auditLines: await prisma.auditLog.count(),
    });
    const before = await state();
    // The last step of the approval, once every other row of its transaction is written.
    const failure = jest
      .spyOn(app.get(PartnerMisaRemindersService), 'recordCodeChange')
      .mockRejectedValueOnce(new Error('The connection to the database was lost'));

    const reply = await approve(sent, Ceo, ceo).finally(() => failure.mockRestore());

    expect(statusAndCode(reply)).toEqual([500, EApiErrorCode.Internal]);
    await expect(state()).resolves.toEqual(before);
    expect(before).toMatchObject({
      partner: { code: 'DT00126' },
      request: { status: Pending, closedAt: null },
      decisions: [{ approverRole: ChiefAccountant, decidedById: chiefAccountant.id }],
    });
    await expect(read(sent, ceo)).resolves.toMatchObject({
      status: Pending,
      viewer: { decidableRole: Ceo },
    });

    // "Hãy thử lại": the same approval then changes the code.
    expect(decided(await approve(sent, Ceo, ceo)).status).toBe(Approved);
    await expect(codeOf(partner)).resolves.toBe('DT00200');
  });

  it('gives the new code to one partner when another is added with it while the change is approved (UC 4.10 6c)', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const partner = await createPartner(`KH000${round}`);
      const sent = await send(partner, `KH-MOI-${round}`, chiefAccountant);
      await app.prisma.notificationOutbox.deleteMany();

      const [approval, creation] = await Promise.all([
        approve(sent, Ceo, ceo),
        createPartnerReply(`KH-MOI-${round}`),
      ]);

      const taken = [409, EApiErrorCode.PartnerCodeTaken];
      if (approval.status === 200) {
        expect(statusAndCode(creation)).toEqual(taken);
        await expect(codeOf(partner)).resolves.toBe(`KH-MOI-${round}`);
      } else {
        // Nothing of the approval is left: neither the step, nor the code, nor a notice.
        expect(statusAndCode(approval)).toEqual(taken);
        expect(creation.status).toBe(201);
        await expect(codeOf(partner)).resolves.toBe(`KH000${round}`);
        await expect(read(sent, ceo)).resolves.toMatchObject({ status: Pending });
        await expect(leftBy(sent)).resolves.toEqual({ approvals: 0, notices: 0 });
      }
    }
  });

  it('names the code a partner saved at the very moment of the last approval took', async () => {
    const partner = await createPartner('KH0007');
    const other = await createPartner('KH0008');
    const sent = await send(partner, 'KH-ANPHAT', chiefAccountant);
    // Saved, and not committed yet, when the approval asks whether the code is free.
    const letGo = await holdRows(app, (tx) =>
      tx.partner.update({ where: { id: other.id }, data: { code: 'KH-ANPHAT' } }),
    );

    const approval = approve(sent, Ceo, ceo);
    await waitForBlocked(app, 1);
    await letGo();

    const reply = await approval;
    expect(statusAndCode(reply)).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    expect(reply.body).toMatchObject({ mentions: ['KH-ANPHAT'] });
    await expect(read(sent, ceo)).resolves.toMatchObject({ status: Pending });
  });

  it('never gives the old code to a partner created while the change is approved (QT-01)', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const partner = await createPartner(`KH000${round}`);
      const sent = await send(partner, `KH-MOI-${round}`, chiefAccountant);

      const [approval, creation] = await Promise.all([
        approve(sent, Ceo, ceo),
        createPartnerReply(`KH000${round}`),
      ]);

      expect(approval.status).toBe(200);
      expect(statusAndCode(creation)).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    }
  });

  it('decides the steps at the company the request was sent at (UC 4.10 check 1)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const director = await signInAt(mindra, [CompanyRole.CEO], 'Giám đốc Mindra');
    await grantRole(app, chiefAccountant.id, mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
    const atHoanLong = await send(await createPartner('KH0007'), 'KH-ANPHAT', chiefAccountant);
    const switched = await post('/auth/active-company', { companyId: mindra.id }, chiefAccountant);
    expect(switched.status).toBe(200);
    chiefAccountant.companyId = mindra.id;

    const atMindra = await send(await createPartner('KH0008'), 'KH-SAOMAI', chiefAccountant);

    expect(atMindra.company).toMatchObject({ code: 'MDR' });
    expect(stepsOf(atMindra)).toEqual([
      stepRow(ChiefAccountant, Skipped, 'MDR', SubmitterHoldsRole),
      stepRow(Ceo, Waiting, 'MDR'),
    ]);
    await expect(read(atHoanLong, ceo)).resolves.toMatchObject({ viewer: { decidableRole: Ceo } });
    await expect(read(atMindra, ceo)).resolves.toMatchObject({ viewer: { decidableRole: null } });
    await expect(read(atHoanLong, director)).resolves.toMatchObject({
      viewer: { decidableRole: null },
    });
    await expect(read(atMindra, director)).resolves.toMatchObject({
      viewer: { decidableRole: Ceo },
    });
    expect(statusAndCode(await approve(atMindra, Ceo, ceo))).toEqual([
      403,
      EApiErrorCode.PermissionDenied,
    ]);
    expect(decided(await approve(atMindra, Ceo, director))).toMatchObject({
      status: Approved,
      misaCompanies: [{ code: 'MDR' }],
    });
  });

  it('passes the CEO step to the CEO of Hoàn Long when the company has no CEO left (UC 4.10 5c)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const mindraAccountant = await signInAt(mindra, [CompanyRole.ACCOUNTANT], 'Kế toán Mindra');
    const mindraChief = await signInAt(
      mindra,
      [CompanyRole.CHIEF_ACCOUNTANT],
      'Kế toán trưởng Mindra',
    );
    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', mindraAccountant);
    expect(stepsOf(sent)).toEqual([
      stepRow(ChiefAccountant, Waiting, 'MDR'),
      stepRow(Ceo, Upcoming, 'HL'),
    ]);
    decided(await approve(sent, ChiefAccountant, mindraChief));

    const approved = decided(await approve(sent, Ceo, ceo));

    expect(stepsOf(approved)).toEqual([
      stepRow(ChiefAccountant, STEP_APPROVED, 'MDR'),
      stepRow(Ceo, STEP_APPROVED, 'HL'),
    ]);
    expect(approved.misaCompanies.map(({ code }) => code)).toEqual(['MDR']);
  });

  it('passes the chief accountant step on when nobody else holds the role, and never lets a request through alone (QT-24.2 e, Q16)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const director = await signInAt(mindra, [CompanyRole.CEO], 'Giám đốc Mindra');

    const sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', director);

    expect(stepsOf(sent)).toEqual([
      stepRow(ChiefAccountant, Skipped, 'MDR', NoOtherHolder),
      stepRow(Ceo, Waiting, 'HL'),
    ]);
    expect(decided(await approve(sent, Ceo, ceo))).toMatchObject({ status: Approved });
  });

  describe('with nobody else left to decide the CEO step (UC 4.10 4g, BA-Q-045)', () => {
    let mindra: IWorkingCompany;
    /** The example of 4g: chief accountant of Mindra, which has no CEO, and CEO of Hoàn Long. */
    let mindraChief: ISignedIn;

    beforeEach(async () => {
      mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
      mindraChief = await signInAt(mindra, [CompanyRole.CHIEF_ACCOUNTANT], 'Kế toán trưởng Mindra');
      await grantRole(app, mindraChief.id, hoanLong.id, CompanyRole.CEO);
    });

    it('lets the submitter approve once, at that step: the code changes only then', async () => {
      const partner = await createPartner('DT00126');

      const sent = await send(partner, 'DT00200', mindraChief);

      // Hoàn Long has another CEO: they decide, not the submitter.
      const steps = [
        stepRow(ChiefAccountant, Skipped, 'MDR', SubmitterHoldsRole),
        stepRow(Ceo, Waiting, 'HL'),
      ];
      expect(stepsOf(sent)).toEqual(steps);
      expect(sent.viewer).toEqual({
        canWithdraw: true,
        decidableRole: null,
        isKeptOffCeoStep: false,
      });
      expect(statusAndCode(await approve(sent, Ceo, mindraChief))).toEqual([
        403,
        EApiErrorCode.PermissionDenied,
      ]);

      await setStatusOf(ceo, UserStatus.LOCKED);

      const last = await read(sent, mindraChief);
      expect(last).toMatchObject({
        status: Pending,
        viewer: { canWithdraw: true, decidableRole: Ceo },
      });
      expect(stepsOf(last)).toEqual(steps);
      await expect(codeOf(partner)).resolves.toBe('DT00126');

      const approved = decided(await approve(sent, Ceo, mindraChief));

      expect(approved).toMatchObject({
        status: Approved,
        partner: { code: 'DT00200' },
        viewer: { canWithdraw: false, decidableRole: null },
      });
      expect(stepsOf(approved)[1]).toEqual(stepRow(Ceo, STEP_APPROVED, 'HL'));
      await expect(codeOf(partner)).resolves.toBe('DT00200');
      // Pressed again, it is approved already (FIN-03 mục 6).
      expect(decided(await approve(sent, Ceo, mindraChief))).toEqual(approved);
      // QT-32 e: marked, for the report of exceptions. Once.
      await expect(approvalLines(sent)).resolves.toEqual([
        {
          actorId: mindraChief.id,
          after: { status: Approved, role: Ceo, approvedOwnRequest: true },
        },
      ]);
    });

    it('lets the submitter close their request themselves too: rejected or withdrawn, the code stays', async () => {
      await setStatusOf(ceo, UserStatus.LOCKED);
      const rejected = await send(await createPartner('DT00126'), 'DT00200', mindraChief);
      const withdrawn = await send(await createPartner('DT00127'), 'DT00201', mindraChief);

      const replies = [
        decided(await reject(rejected, Ceo, 'Mã DT00200 đã có đối tác khác dùng', mindraChief)),
        decided(await withdraw(withdrawn, mindraChief)),
      ];

      expect(replies.map(({ status, partner }) => [status, partner.code])).toEqual([
        [Rejected, 'DT00126'],
        [Withdrawn, 'DT00127'],
      ]);
    });

    it('lets whoever approved the chief accountant step approve the CEO step too, only once no other CEO is left (QT-24.2 d)', async () => {
      const mindraAccountant = await signInAt(mindra, [CompanyRole.ACCOUNTANT], 'Kế toán Mindra');
      const partner = await createPartner('DT00126');
      const sent = await send(partner, 'DT00200', mindraAccountant);
      // Hoàn Long has another CEO: the approver is told that the step waits for them (4d).
      expect(decided(await approve(sent, ChiefAccountant, mindraChief))).toMatchObject({
        viewer: { decidableRole: null, isKeptOffCeoStep: true },
      });
      await expect(read(sent, ceo)).resolves.toMatchObject({
        viewer: { decidableRole: Ceo, isKeptOffCeoStep: false },
      });
      expect(statusAndCode(await approve(sent, Ceo, mindraChief))).toEqual([
        403,
        EApiErrorCode.PermissionDenied,
      ]);

      await setStatusOf(ceo, UserStatus.LOCKED);

      // Their approval of the first step pressed again is done already: it never decides the second.
      expect(decided(await approve(sent, ChiefAccountant, mindraChief))).toMatchObject({
        status: Pending,
        viewer: { decidableRole: Ceo, isKeptOffCeoStep: false },
      });
      expect(decided(await approve(sent, Ceo, mindraChief))).toMatchObject({
        status: Approved,
        partner: { code: 'DT00200' },
      });
      // QT-32 e: only the second approval of the one person is marked.
      await expect(approvalLines(sent)).resolves.toEqual([
        { actorId: mindraChief.id, after: { status: Pending, role: ChiefAccountant } },
        {
          actorId: mindraChief.id,
          after: { status: Approved, role: Ceo, approvedBothSteps: true },
        },
      ]);
    });
  });

  it('counts nobody who resigned everywhere as a holder, though their account is still open (FIN-01 QT-10 b, c)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const mindraChief = await signInAt(
      mindra,
      [CompanyRole.CHIEF_ACCOUNTANT],
      'Kế toán trưởng Mindra',
    );
    await grantRole(app, mindraChief.id, hoanLong.id, CompanyRole.CEO);
    const own = await send(await createPartner('DT00126'), 'DT00200', mindraChief);
    const sent = await send(await createPartner('DT00127'), 'DT00201', accountant);
    expect(own.viewer.decidableRole).toBeNull();
    expect(stepsOf(sent)).toEqual([stepRow(ChiefAccountant, Waiting), stepRow(Ceo, Upcoming)]);

    // As the first phase of the 00:00 job leaves them: the record ended, the account not locked yet.
    await createEmployee(app, ceo.id, hoanLong.id, EmployeeStatus.RESIGNED);
    await createEmployee(app, chiefAccountant.id, hoanLong.id, EmployeeStatus.RESIGNED);

    await expect(read(own, mindraChief)).resolves.toMatchObject({ viewer: { decidableRole: Ceo } });
    expect(stepsOf(await read(sent, accountant))).toEqual([
      stepRow(ChiefAccountant, Skipped, 'HL', NoOtherHolder),
      stepRow(Ceo, Waiting),
    ]);
    expect(decided(await approve(own, Ceo, mindraChief))).toMatchObject({ status: Approved });
    expect(decided(await approve(sent, Ceo, mindraChief))).toMatchObject({ status: Approved });
  });

  it('still counts whoever resigned at one company and works at the other (FIN-01 QT-10 b)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const sent = await send(await createPartner('DT00127'), 'DT00201', accountant);

    await createEmployee(app, chiefAccountant.id, mindra.id, EmployeeStatus.RESIGNED);
    await createEmployee(app, chiefAccountant.id, hoanLong.id, EmployeeStatus.ACTIVE);

    expect(stepsOf(await read(sent, accountant))).toEqual([
      stepRow(ChiefAccountant, Waiting),
      stepRow(Ceo, Upcoming),
    ]);
    expect(decided(await approve(sent, ChiefAccountant, chiefAccountant))).toMatchObject({
      status: Pending,
    });
  });

  it('gives the CEO step to nobody of a company that stopped: it waits at the company of the request (QT-24.2 b, FIN-01 QT-16.2 a)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const director = await signInAt(mindra, [CompanyRole.CEO], 'Giám đốc Mindra');
    const partner = await createPartner('DT00126');
    const sent = await send(partner, 'DT00200', chiefAccountant);
    await setStatusOf(ceo, UserStatus.LOCKED);
    // Until Mindra stops, the step is its director's.
    await expect(read(sent, director)).resolves.toMatchObject({ viewer: { decidableRole: Ceo } });

    await app.prisma.company.update({
      where: { id: mindra.id },
      data: { status: ECompanyStatus.Inactive },
    });

    const waiting = await read(sent, director);
    expect(waiting).toMatchObject({ status: Pending, viewer: { decidableRole: null } });
    expect(stepsOf(waiting)).toEqual([
      stepRow(ChiefAccountant, Skipped, 'HL', SubmitterHoldsRole),
      stepRow(Ceo, Waiting, 'HL'),
    ]);
    expect(statusAndCode(await approve(sent, Ceo, director))).toEqual([
      403,
      EApiErrorCode.PermissionDenied,
    ]);
    await expect(codeOf(partner)).resolves.toBe('DT00126');
  });

  it('keeps the request waiting while no company has an active CEO, until somebody takes the role (QT-24.2 b)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const director = await signInAt(mindra, [CompanyRole.CEO], 'Giám đốc Mindra');
    const partner = await createPartner('DT00126');
    const sent = await send(partner, 'DT00200', accountant);
    await setStatusOf(ceo, UserStatus.LOCKED);
    await setStatusOf(director, UserStatus.LOCKED);

    const afterChief = decided(await approve(sent, ChiefAccountant, chiefAccountant));

    // Neither approved nor rejected by itself: nobody may decide the step.
    expect(afterChief).toMatchObject({ status: Pending, closedAt: null });
    expect(stepsOf(afterChief)).toEqual([
      stepRow(ChiefAccountant, STEP_APPROVED),
      stepRow(Ceo, Waiting),
    ]);
    await expect(codeOf(partner)).resolves.toBe('DT00126');
    for (const viewer of [accountant, chiefAccountant]) {
      await expect(read(sent, viewer)).resolves.toMatchObject({ viewer: { decidableRole: null } });
      expect(statusAndCode(await approve(sent, Ceo, viewer))).toEqual([
        403,
        EApiErrorCode.PermissionDenied,
      ]);
    }

    const newCeo = await signInAt(hoanLong, [CompanyRole.CEO], 'Tổng giám đốc mới');

    await expect(read(sent, newCeo)).resolves.toMatchObject({ viewer: { decidableRole: Ceo } });
    expect(decided(await approve(sent, Ceo, newCeo))).toMatchObject({
      status: Approved,
      partner: { code: 'DT00200' },
    });
  });

  describe('sent by the head of sales, a requester given the Update cell (UC 4.10 check 2, 4)', () => {
    let mindra: IWorkingCompany;
    let director: ISignedIn;

    /**
     * Manager and requester at Hoàn Long, requester at Mindra (FIN-03 §1), working at `company`:
     * holds the role of no step, so sends and never decides.
     */
    const signInSalesHead = async (company: IWorkingCompany): Promise<ISignedIn> => {
      const salesHead = await signInAt(
        company,
        [CompanyRole.REQUESTER],
        'Trưởng bộ phận kinh doanh',
      );
      const other = company.id === hoanLong.id ? mindra : hoanLong;
      await grantRole(app, salesHead.id, other.id, CompanyRole.REQUESTER);
      await grantRole(app, salesHead.id, hoanLong.id, CompanyRole.MANAGER);
      return salesHead;
    };

    beforeEach(async () => {
      await allowPartnerDirectory(app, { [ECompanyRole.Requester]: [EPermissionAction.Update] });
      mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
      director = await signInAt(mindra, [CompanyRole.CEO], 'Giám đốc Mindra');
      // The chief accountant holds the role at both companies (FIN-03 §1).
      await grantRole(app, chiefAccountant.id, mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
    });

    it('waits for the chief accountant, then the CEO, and reminds the sender and the chief accountant of MISA once each', async () => {
      const salesHead = await signInSalesHead(hoanLong);
      const partner = await createPartner('DT00127');

      const sent = await send(partner, 'DT00210', salesHead);

      expect(stepsOf(sent)).toEqual([stepRow(ChiefAccountant, Waiting), stepRow(Ceo, Upcoming)]);
      await expect(read(sent, ceo)).resolves.toMatchObject({ viewer: { decidableRole: null } });
      expect(statusAndCode(await approve(sent, Ceo, ceo))).toEqual([
        409,
        EApiErrorCode.PartnerCodeChangeDecided,
      ]);

      decided(await approve(sent, ChiefAccountant, chiefAccountant));

      await expect(codeOf(partner)).resolves.toBe('DT00127');
      await expect(read(sent, ceo)).resolves.toMatchObject({ viewer: { decidableRole: Ceo } });

      expect(decided(await approve(sent, Ceo, ceo))).toMatchObject({
        status: Approved,
        partner: { code: 'DT00210' },
      });
      await expect(codeOf(partner)).resolves.toBe('DT00210');
      await expect(misaReminderRecipients()).resolves.toEqual(
        [salesHead.id, chiefAccountant.id].sort(),
      );
    });

    it('reminds the sender and the director of MISA once each when Mindra has no chief accountant left (FIN-04 QT-44)', async () => {
      const salesHead = await signInSalesHead(mindra);
      const partner = await createPartner('DT00127');
      const sent = await send(partner, 'DT00210', salesHead);
      expect(stepsOf(sent)).toEqual([
        stepRow(ChiefAccountant, Waiting, 'MDR'),
        stepRow(Ceo, Upcoming, 'MDR'),
      ]);
      decided(await approve(sent, ChiefAccountant, chiefAccountant));
      await app.prisma.user.update({
        where: { id: chiefAccountant.id },
        data: { status: UserStatus.LOCKED },
      });

      const approved = decided(await approve(sent, Ceo, director));

      expect(approved).toMatchObject({
        status: Approved,
        partner: { code: 'DT00210' },
        misaCompanies: [{ code: 'MDR' }],
      });
      expect(stepsOf(approved)).toEqual([
        stepRow(ChiefAccountant, STEP_APPROVED, 'MDR'),
        stepRow(Ceo, STEP_APPROVED, 'MDR'),
      ]);
      await expect(misaReminderRecipients()).resolves.toEqual([salesHead.id, director.id].sort());
    });
  });

  it('blocks every command while the request company is inactive (UC 4.10 4f)', async () => {
    const partner = await createPartner('KH0007');
    const other = await createPartner('KH0008');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: ECompanyStatus.Inactive },
    });

    const replies = await Promise.all([
      approve(sent, ChiefAccountant, chiefAccountant),
      reject(sent, ChiefAccountant, 'Không cần đổi', chiefAccountant),
      withdraw(sent, accountant),
      sendReply(other, 'KH-SAOMAI', accountant),
    ]);

    expect(replies.map(statusAndCode)).toEqual([
      [403, EApiErrorCode.CompanyInactive],
      [403, EApiErrorCode.CompanyInactive],
      [403, EApiErrorCode.CompanyInactive],
      [403, EApiErrorCode.CompanyInactive],
    ]);
    await expect(read(sent, accountant)).resolves.toMatchObject({
      status: Pending,
      company: { isActive: false },
      viewer: { canWithdraw: false, decidableRole: null },
    });
  });

  describe('waiting at a company that stopped (QT-24.2 g, issue #119)', () => {
    let mindra: IWorkingCompany;
    let mindraAccountant: ISignedIn;
    let mindraChief: ISignedIn;
    let sent: IPartnerCodeChange;

    const setMindra = (status: ECompanyStatus) =>
      app.prisma.company.update({ where: { id: mindra.id }, data: { status } });

    const waitingFor = async (as: Pick<ISignedIn, 'token'>): Promise<IPartnerCodeChange[]> => {
      const reply = await get('/partner-code-changes/waiting-for-me', as);
      expect(reply.status).toBe(200);
      return z.array(partnerCodeChangeSchema).parse(reply.data);
    };

    beforeEach(async () => {
      mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
      mindraAccountant = await signInAt(mindra, [CompanyRole.ACCOUNTANT], 'Kế toán Mindra');
      mindraChief = await signInAt(mindra, [CompanyRole.CHIEF_ACCOUNTANT], 'Kế toán trưởng Mindra');
      await grantRole(app, mindraChief.id, hoanLong.id, CompanyRole.CHIEF_ACCOUNTANT);
      sent = await send(await createPartner('KH0007'), 'KH-ANPHAT', mindraAccountant);
    });

    it('stays in the list of whose turn it is, among those of the other companies (TASK-1334 H11)', async () => {
      await send(await createPartner('KH0008'), 'KH-MINHAN', accountant);
      await send(await createPartner('KH0009'), 'KH-SAOMAI', accountant);
      await setMindra(ECompanyStatus.Inactive);

      const listed = await waitingFor(mindraChief);

      expect(
        listed.map(({ newCode, company }) => [newCode, company.code, company.isActive]),
      ).toEqual([
        ['KH-ANPHAT', 'MDR', false],
        ['KH-MINHAN', 'HL', true],
        ['KH-SAOMAI', 'HL', true],
      ]);
    });

    it('says the same rights in the list as on its page, stopped then active again (TASK-1334 E25)', async () => {
      await setMindra(ECompanyStatus.Inactive);
      const stopped = await waitingFor(mindraChief);
      const stoppedPage = await read(sent, mindraChief);
      await setMindra(ECompanyStatus.Active);
      const active = await waitingFor(mindraChief);
      const activePage = await read(sent, mindraChief);

      expect(stopped).toEqual([stoppedPage]);
      expect(stoppedPage).toMatchObject({
        company: { isActive: false },
        viewer: { canWithdraw: false, decidableRole: null },
      });
      expect(active).toEqual([activePage]);
      expect(activePage).toMatchObject({
        company: { isActive: true },
        viewer: { canWithdraw: false, decidableRole: ChiefAccountant },
      });
    });

    it('is not listed for those whose turn it is not, nor for its sender (TASK-1334 E21, E22)', async () => {
      const director = await signInAt(mindra, [CompanyRole.CEO], 'Giám đốc Mindra');
      await setMindra(ECompanyStatus.Inactive);

      const lists = await Promise.all(
        [mindraChief, director, ceo, chiefAccountant, mindraAccountant].map(waitingFor),
      );

      expect(lists.map((list) => list.map(({ id }) => id))).toEqual([[sent.id], [], [], [], []]);
    });

    it('is listed for someone whose only role is there, once signed in again (TASK-1334 E23)', async () => {
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: mindraChief.id, companyId: hoanLong.id },
      });
      await setMindra(ECompanyStatus.Inactive);
      const { email } = await app.prisma.user.findUniqueOrThrow({
        where: { id: mindraChief.id },
        select: { email: true },
      });

      const session = loginResultSchema.parse((await signIn(app, email)).data);
      const as = { token: session.accessToken };

      expect(session.user.activeCompany).toMatchObject({ id: mindra.id, isActive: false });
      expect((await get('/me/approver-status', as)).data).toEqual({ showsPendingApprovals: true });
      expect((await waitingFor(as)).map(({ id }) => id)).toEqual([sent.id]);
    });

    it('is neither decided nor withdrawn, and keeps waiting in the list (TASK-1334 R13)', async () => {
      await setMindra(ECompanyStatus.Inactive);
      const atHoanLong = { ...mindraChief, companyId: hoanLong.id };
      const moved = await app.api.post('/auth/active-company', {
        token: mindraChief.token,
        body: { companyId: hoanLong.id },
      });
      expect(moved.status).toBeLessThan(300);

      const replies = [
        await approve(sent, ChiefAccountant, atHoanLong),
        await reject(sent, ChiefAccountant, 'Không cần đổi', atHoanLong),
        await withdraw(sent, mindraAccountant),
      ];

      expect(replies.map(statusAndCode)).toEqual([
        [403, EApiErrorCode.CompanyInactive],
        [403, EApiErrorCode.CompanyInactive],
        [403, EApiErrorCode.CompanyInactive],
      ]);
      expect(await app.prisma.partnerCodeChangeApproval.count()).toBe(0);
      expect(await waitingFor(mindraChief)).toMatchObject([{ id: sent.id, status: Pending }]);
    });
  });

  it('rejects the waiting request of a partner merged, naming the partner kept (QT-13.6 a)', async () => {
    const kept = await createPartner('KH0001');
    const merged = await createPartner('KH0007');
    const sent = await send(merged, 'KH-ANPHAT', accountant);
    const suggestion = await post(
      '/partner-merge-suggestions',
      { firstPartnerId: merged.id, secondPartnerId: kept.id },
      accountant,
    );
    const { id } = z
      .object({ suggestion: z.object({ id: z.uuid() }) })
      .parse(suggestion.data).suggestion;
    const confirmed = await post(
      `/partner-merge-suggestions/${id}/confirm`,
      { keepPartnerId: kept.id, typedCode: 'KH0007' },
      accountant,
    );
    expect(confirmed.status).toBe(200);

    const closed = await read(sent, accountant);

    expect(closed).toMatchObject({
      status: Rejected,
      mergedInto: { id: kept.id, code: 'KH0001' },
      viewer: { canWithdraw: false, decidableRole: null },
    });
    expect(stepsOf(closed)).toEqual([stepRow(ChiefAccountant, Undecided), stepRow(Ceo, Undecided)]);
    expect(statusAndCode(await sendReply(merged, 'KH-MOI', accountant))).toEqual([
      409,
      EApiErrorCode.PartnerMerged,
    ]);
  });

  it('refuses a new code that is the current one, or carried by another partner, and a missing reason', async () => {
    const partner = await createPartner('KH0007');
    await createPartner('KH0008');

    const replies = await Promise.all([
      sendReply(partner, 'kh0007', accountant),
      sendReply(partner, 'KH0008', accountant),
      post(
        `/partners/${partner.id}/code-changes`,
        { newCode: 'KH-ANPHAT', reason: ' ' },
        accountant,
      ),
      sendReply(partner, 'KH ANPHAT', accountant),
      sendReply({ ...partner, id: randomUUID() }, 'KH-ANPHAT', accountant),
    ]);

    expect(replies.map(statusAndCode)).toEqual([
      [409, EApiErrorCode.PartnerCodeTaken],
      [409, EApiErrorCode.PartnerCodeTaken],
      [400, EApiErrorCode.ValidationFailed],
      [400, EApiErrorCode.ValidationFailed],
      [404, EApiErrorCode.NotFound],
    ]);
    await expect(pendingOf(partner, accountant)).resolves.toBeNull();
  });

  it('previews the steps a request of the caller would take at their working company', async () => {
    const noCompany = await createUser(app, { name: 'Chưa có công ty' });
    const session = loginResultSchema.parse((await signIn(app, noCompany.email)).data);

    const byChiefAccountant = await get('/partner-code-changes/preview', chiefAccountant);
    const byAccountant = await get('/partner-code-changes/preview', accountant);
    const withoutCompany = await get('/partner-code-changes/preview', {
      token: session.accessToken,
    });

    expect(partnerCodeChangePreviewSchema.parse(byChiefAccountant.data)).toEqual({
      company: { id: hoanLong.id, code: 'HL', name: 'Công ty Hoàn Long', isActive: true },
      steps: [
        {
          role: ChiefAccountant,
          company: { id: hoanLong.id, code: 'HL', name: 'Công ty Hoàn Long' },
          skipReason: SubmitterHoldsRole,
        },
        {
          role: Ceo,
          company: { id: hoanLong.id, code: 'HL', name: 'Công ty Hoàn Long' },
          skipReason: null,
        },
      ],
    });
    expect(
      partnerCodeChangePreviewSchema
        .parse(byAccountant.data)
        .steps.map(({ skipReason }) => skipReason),
    ).toEqual([null, null]);
    expect(statusAndCode(withoutCompany)).toEqual([403, EApiErrorCode.PermissionDenied]);
  });
});
