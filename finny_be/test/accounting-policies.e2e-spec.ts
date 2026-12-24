import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import { z } from 'zod';
import { PolicyReadsService } from '../src/modules/accounting-policies/policy-reads.service';
import { allow, IGroup, ISession, openSession, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { fieldsRejectedSchema } from './support/schemas';

const IP = '203.0.113.142';
const { SettlementRate, ToolAllocationMaxMonths } = EAccountingPolicyKey;

const policyYearSchema = z.looseObject({
  fiscalYearId: z.uuid(),
  year: z.number().int(),
  isApplied: z.boolean(),
  choices: z.array(
    z.looseObject({
      key: z.string(),
      value: z.string(),
      regulation: z.looseObject({ id: z.uuid(), documentNo: z.string() }).nullable(),
    }),
  ),
});

describe('FIN-02 UC 4.7: accounting policy choices', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let year2027: string;

  const openYear = async (companyId: string, year: number) =>
    (
      await app.prisma.fiscalYear.create({
        data: {
          companyId,
          year,
          startDate: new Date(`${year}-01-01T00:00:00Z`),
          endDate: new Date(`${year}-12-31T00:00:00Z`),
        },
      })
    ).id;
  const read = async (session: ISession, fiscalYearId: string) =>
    policyYearSchema.parse(
      (await app.api.get(`/accounting-policies/${fiscalYearId}`, { token: session.token })).data,
    );
  const apply = (session: ISession, fiscalYearId: string): Promise<IReply> =>
    app.api.post(`/accounting-policies/${fiscalYearId}/apply`, { ...session, ip: IP });
  const edit = (session: ISession, fiscalYearId: string, body: object): Promise<IReply> =>
    app.api.patch(`/accounting-policies/${fiscalYearId}/${ToolAllocationMaxMonths}`, {
      ...session,
      ip: IP,
      body: {
        value: '24',
        legalBasis: 'Quy chế riêng',
        regulationId: null,
        reason: 'Công cụ dùng không quá 2 năm',
        ...body,
      },
    });
  const regulation = async (companyId: string) =>
    app.prisma.accountingRegulation.create({
      data: {
        companyId,
        documentNo: '03/2027/QC-HL',
        issuedOn: new Date('2026-12-01T00:00:00Z'),
        appliesFrom: new Date('2027-01-01T00:00:00Z'),
        topic: 'OTHER',
        content: 'Phân bổ công cụ',
      },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    year2027 = await openYear(group.hoanLong.id, 2027);
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  it('H10, H11 a year shows the values by law until applied, then keeps them', async () => {
    const before = await read(ktt, year2027);

    const reply = await apply(ktt, year2027);

    expect(before).toMatchObject({ isApplied: false });
    expect(before.choices).toHaveLength(11);
    expect(reply.status).toBe(200);
    expect(policyYearSchema.parse(reply.data).isApplied).toBe(true);
    expect(
      await app.prisma.accountingPolicyChoice.count({ where: { fiscalYearId: year2027 } }),
    ).toBe(11);
  });

  it('E16 two parallel applies keep 11 rows and refuse one', async () => {
    const replies = await Promise.all([apply(ktt, year2027), apply(ktt, year2027)]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    const refused = replies.find((reply) => reply.status === 409);
    expect(refused?.code).toBe(EApiErrorCode.PolicyYearAlreadyApplied);
    expect(
      await app.prisma.accountingPolicyChoice.count({ where: { fiscalYearId: year2027 } }),
    ).toBe(11);
  });

  it('R69 a text value over 500 characters is refused by its own code; 500 get past the length', async () => {
    await apply(ktt, year2027);
    const sendText = async (length: number) => {
      const reply = await app.api.patch(`/accounting-policies/${year2027}/${SettlementRate}`, {
        ...ktt,
        ip: IP,
        body: { value: 'a'.repeat(length), legalBasis: 'TT 99', regulationId: null, reason: 'x' },
      });
      return fieldsRejectedSchema.parse(reply.body).fieldErrors;
    };

    expect(await sendText(501)).toEqual([
      { field: 'value', code: EApiErrorCode.PolicyValueTooLong, mentions: [] },
    ]);
    expect((await sendText(500)).map(({ code }) => code)).toEqual([
      EApiErrorCode.PolicyRegulationRequired,
    ]);
  });

  it('H14, R22 a value off the law needs a regulation, then tells the CEO', async () => {
    await apply(ktt, year2027);
    const refused = await edit(ktt, year2027, {});
    const ground = await regulation(group.hoanLong.id);

    const saved = await edit(ktt, year2027, { regulationId: ground.id });

    expect(fieldsRejectedSchema.parse(refused.body).fieldErrors[0]?.code).toBe(
      EApiErrorCode.PolicyRegulationRequired,
    );
    expect(saved.status).toBe(200);
    expect(
      await app.prisma.notificationOutbox.count({ where: { kind: 'CONTROL_POLICY_CHANGED' } }),
    ).toBe(1);
  });

  it('H12 the next year suggests the values the year before applied', async () => {
    const ground = await regulation(group.hoanLong.id);
    await apply(ktt, year2027);
    await edit(ktt, year2027, { regulationId: ground.id });
    const year2028 = await openYear(group.hoanLong.id, 2028);

    const suggested = await read(ktt, year2028);

    expect(
      suggested.choices.find((choice) => choice.key === ToolAllocationMaxMonths),
    ).toMatchObject({ value: '24', regulation: { id: ground.id } });
  });

  it('H17 (QT-36 f) other modules read the suggestion until the year applies, then its values', async () => {
    const values = app.get(PolicyReadsService);
    const ground = await regulation(group.hoanLong.id);

    const suggested = await values.findValues(app.prisma, year2027);
    await apply(ktt, year2027);
    await edit(ktt, year2027, { regulationId: ground.id });
    const applied = await values.findValues(app.prisma, year2027);

    expect(suggested[EAccountingPolicyKey.FixedAssetThreshold]).toBe(30_000_000);
    expect(suggested[ToolAllocationMaxMonths]).toBe(36);
    expect(applied[ToolAllocationMaxMonths]).toBe(24);
    expect(applied[EAccountingPolicyKey.SettlementRate]).toBe('Đích danh từng khoản');
  });

  it('R21 someone with "Sửa" but not "Đổi chính sách" reads and cannot change (4a)', async () => {
    await allow(app, CompanyRole.MANAGER, [
      [EAuditModule.Fin02, EPermissionAction.View],
      [EAuditModule.Fin02, EPermissionAction.Update],
    ]);
    const editor = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await read(editor, year2027)).isApplied).toBe(false);
    expect((await apply(editor, year2027)).status).toBe(403);
  });

  it('R32 a year of another company is not found', async () => {
    const yearOfMindra = await openYear(group.mindra.id, 2027);

    expect((await apply(ktt, yearOfMindra)).status).toBe(404);
  });
});
