import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  IPartner,
  IPartnerCodeChange,
  EPermissionAction,
  IWorkingCompany,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { CompanyRole, CompanyStatus } from '@prisma/client';
import { z } from 'zod';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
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
      viewer: { decidableRole: null },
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
    expect(statusAndCode(await approve(sent, ChiefAccountant, chiefAccountant))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangeDecided,
    ]);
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

  it('skips the chief accountant step when a chief accountant sends: only the CEO approves (P0-S5)', async () => {
    const partner = await createPartner('KH0007');

    const sent = await send(partner, 'KH-ANPHAT', chiefAccountant);

    expect(sent.submitterRoles).toEqual([ChiefAccountant]);
    expect(stepsOf(sent)).toEqual([
      stepRow(ChiefAccountant, Skipped, 'HL', SubmitterHoldsRole),
      stepRow(Ceo, Waiting),
    ]);
    expect(sent.viewer).toEqual({ canWithdraw: true, decidableRole: null });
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

  it('lets only a holder of the role of the waiting step decide it: never the submitter, never one person both steps', async () => {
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
    const again = await withdraw(sent, accountant);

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
    expect(statusAndCode(again)).toEqual([409, EApiErrorCode.PartnerCodeChangeDecided]);
    expect(statusAndCode(await approve(sent, ChiefAccountant, chiefAccountant))).toEqual([
      409,
      EApiErrorCode.PartnerCodeChangeDecided,
    ]);
    await expect(pendingOf(partner, accountant)).resolves.toBeNull();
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

  it('refuses the last approval when another partner took the code meanwhile, and the request still waits', async () => {
    const partner = await createPartner('KH0007');
    const sent = await send(partner, 'KH-ANPHAT', chiefAccountant);
    await createPartner('KH-ANPHAT');

    const approval = await approve(sent, Ceo, ceo);

    expect(statusAndCode(approval)).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    await expect(read(sent, ceo)).resolves.toMatchObject({
      status: Pending,
      viewer: { decidableRole: Ceo },
    });
    await expect(codeOf(partner)).resolves.toBe('KH0007');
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

  it('blocks every command while the request company is inactive (UC 4.10 4f)', async () => {
    const partner = await createPartner('KH0007');
    const other = await createPartner('KH0008');
    const sent = await send(partner, 'KH-ANPHAT', accountant);
    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: CompanyStatus.INACTIVE },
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
