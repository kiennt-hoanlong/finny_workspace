import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import { z } from 'zod';
import { PolicyReadsService } from '../src/modules/accounting-policies/policy-reads.service';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { allow, IGroup, ISession, openSession, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { fieldsRejectedSchema } from './support/schemas';

const IP = '203.0.113.142';
const { FixedAssetThreshold, SettlementRate, ToolAllocationMaxMonths } = EAccountingPolicyKey;

const policyYearSchema = z.looseObject({
  fiscalYearId: z.uuid(),
  year: z.number().int(),
  isApplied: z.boolean(),
  choices: z.array(
    z.looseObject({
      key: z.string(),
      value: z.string(),
      updatedAt: z.iso.datetime().nullable(),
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
  const apply = (session: ISession, fiscalYearId: string, body?: object): Promise<IReply> =>
    app.api.post(`/accounting-policies/${fiscalYearId}/apply`, {
      ...session,
      ip: IP,
      ...(body === undefined ? {} : { body }),
    });
  const versionOf = async (session: ISession, fiscalYearId: string, key: EAccountingPolicyKey) =>
    (await read(session, fiscalYearId)).choices.find((choice) => choice.key === key)?.updatedAt;
  const edit = async (session: ISession, fiscalYearId: string, body: object): Promise<IReply> =>
    app.api.patch(`/accounting-policies/${fiscalYearId}/${ToolAllocationMaxMonths}`, {
      ...session,
      ip: IP,
      body: {
        value: '24',
        legalBasis: 'Quy chế riêng',
        regulationId: null,
        reason: 'Công cụ dùng không quá 2 năm',
        expectedUpdatedAt: await versionOf(session, fiscalYearId, ToolAllocationMaxMonths),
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
        body: {
          value: 'a'.repeat(length),
          legalBasis: 'TT 99',
          regulationId: null,
          reason: 'x',
          expectedUpdatedAt: await versionOf(ktt, year2027, SettlementRate),
        },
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

  it('US-04 R102, E91 a reason over 1.000 characters is refused by both commands; 1.000 are saved', async () => {
    const regulationId = (await regulation(group.hoanLong.id)).id;
    const lines = () =>
      app.prisma.auditLog.count({ where: { action: 'CHANGE_POLICY', objectId: year2027 } });
    const rows = () =>
      app.prisma.accountingPolicyChoice.findMany({ where: { fiscalYearId: year2027 } });
    const tooLong = (field: string) => [
      { field, code: EApiErrorCode.PolicyReasonTooLong, mentions: [] },
    ];

    const applied = await apply(ktt, year2027, {
      choices: [
        {
          key: ToolAllocationMaxMonths,
          value: '24',
          legalBasis: 'Quy chế riêng',
          regulationId,
          reason: 'a'.repeat(1001),
        },
      ],
    });
    expect(fieldsRejectedSchema.parse(applied.body).fieldErrors).toEqual(
      tooLong(`choices.${ToolAllocationMaxMonths}.reason`),
    );
    expect([await rows(), await lines()]).toEqual([[], 0]);

    await apply(ktt, year2027);
    const before = [await rows(), await lines()];
    const edited = await edit(ktt, year2027, { regulationId, reason: 'a'.repeat(1001) });
    expect(edited.status).toBe(400);
    expect(fieldsRejectedSchema.parse(edited.body).fieldErrors).toEqual(tooLong('reason'));
    expect([await rows(), await lines()]).toEqual(before);

    const saved = await edit(ktt, year2027, { regulationId, reason: 'a'.repeat(1000) });
    expect(saved.status).toBe(200);
  });

  it('R59 an amount of more than 13 digits is refused by both commands, and nothing is saved', async () => {
    const huge = {
      value: '9'.repeat(400),
      legalBasis: 'TT 45',
      regulationId: (await regulation(group.hoanLong.id)).id,
      reason: 'Tài sản lớn',
    };
    const refused = await apply(ktt, year2027, {
      choices: [{ ...huge, key: FixedAssetThreshold }],
    });
    await apply(ktt, year2027);
    const edited = await app.api.patch(`/accounting-policies/${year2027}/${FixedAssetThreshold}`, {
      ...ktt,
      ip: IP,
      body: {
        ...huge,
        value: '10000000000000',
        expectedUpdatedAt: await versionOf(ktt, year2027, FixedAssetThreshold),
      },
    });

    expect(fieldsRejectedSchema.parse(refused.body).fieldErrors).toEqual([
      {
        field: `choices.${FixedAssetThreshold}.value`,
        code: EApiErrorCode.PolicyValueTooLong,
        mentions: [],
      },
    ]);
    expect(fieldsRejectedSchema.parse(edited.body).fieldErrors).toEqual([
      { field: 'value', code: EApiErrorCode.PolicyValueTooLong, mentions: [] },
    ]);
    expect(
      await app.prisma.accountingPolicyChoice.findFirstOrThrow({
        where: { fiscalYearId: year2027, policyKey: FixedAssetThreshold },
        select: { value: true },
      }),
    ).toEqual({ value: '30000000' });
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

  describe('applying the values of the screen (bước 3, issue #88)', () => {
    const { FixedAssetThreshold, CashFlowMethod } = EAccountingPolicyKey;
    const threshold = (regulationId: string | null, value = '20000000') => ({
      key: FixedAssetThreshold,
      value,
      legalBasis: 'Quy chế 03/2027/QC-HL',
      regulationId,
      reason: 'Tài sản nhỏ',
    });
    const months = (regulationId: string | null, value = '24') => ({
      ...threshold(regulationId, value),
      key: ToolAllocationMaxMonths,
    });
    const valueOf = async (fiscalYearId: string, key: string) =>
      (await read(ktt, fiscalYearId)).choices.find((choice) => choice.key === key)?.value;
    const countNotices = () =>
      app.prisma.notificationOutbox.count({ where: { kind: 'CONTROL_POLICY_CHANGED' } });
    const logLines = () => app.prisma.auditLog.count({ where: { action: 'CHANGE_POLICY' } });

    it('H30, H32: saves what is on the screen, a line of the log and a notice for each change', async () => {
      const ground = await regulation(group.hoanLong.id);
      const linesBefore = await logLines();

      const reply = await apply(ktt, year2027, {
        choices: [threshold(ground.id), months(ground.id)],
      });

      expect(reply.status).toBe(200);
      expect(await valueOf(year2027, FixedAssetThreshold)).toBe('20000000');
      expect(await valueOf(year2027, ToolAllocationMaxMonths)).toBe('24');
      expect((await logLines()) - linesBefore).toBe(3);
      expect(await countNotices()).toBe(2);
    });

    it('H30: takes the 11 choices as the screen sends them, dòng 1 and 10 among them', async () => {
      const ground = await regulation(group.hoanLong.id);
      const shown = (await read(ktt, year2027)).choices.map((choice) => ({
        key: choice.key,
        value: choice.value,
        legalBasis: z.string().parse(choice.legalBasis),
        regulationId: choice.regulation?.id ?? null,
        reason: null,
      }));

      const reply = await apply(ktt, year2027, {
        choices: shown.map((choice) =>
          choice.key === FixedAssetThreshold ? threshold(ground.id) : choice,
        ),
      });

      expect(shown).toHaveLength(11);
      expect(reply.status).toBe(200);
      expect((await read(ktt, year2027)).choices.map(({ key, value }) => [key, value])).toEqual(
        shown.map(({ key, value }) => [key, key === FixedAssetThreshold ? '20000000' : value]),
      );
      expect(await countNotices()).toBe(1);
    });

    it('R47: the log that fails once the choices are written undoes them, and tells nobody', async () => {
      const ground = await regulation(group.hoanLong.id);
      const record = jest
        .spyOn(app.get(AuditLogService), 'record')
        .mockRejectedValueOnce(new Error('disk full'));

      const reply = await apply(ktt, year2027, { choices: [threshold(ground.id)] });
      record.mockRestore();

      expect(reply.status).toBe(500);
      expect(JSON.stringify(reply.body)).not.toContain('disk full');
      expect(await app.prisma.accountingPolicyChoice.count()).toBe(0);
      expect(await countNotices()).toBe(0);
      expect((await read(ktt, year2027)).isApplied).toBe(false);
    });

    it('E81: the next year keeps a value off the law without telling it again', async () => {
      const ground = await regulation(group.hoanLong.id);
      await apply(ktt, year2027, { choices: [threshold(ground.id)] });
      const year2028 = await openYear(group.hoanLong.id, 2028);

      expect((await apply(ktt, year2028, { choices: [threshold(ground.id)] })).status).toBe(200);
      expect(await valueOf(year2028, FixedAssetThreshold)).toBe('20000000');
      expect(await countNotices()).toBe(1);
    });

    it('E82: no body, an empty one and an empty list apply what is suggested', async () => {
      const others = [
        await openYear(group.hoanLong.id, 2028),
        await openYear(group.hoanLong.id, 2029),
      ];

      const replies = [
        await apply(ktt, year2027),
        await apply(ktt, others[0] ?? '', {}),
        await apply(ktt, others[1] ?? '', { choices: [] }),
      ];

      expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(await app.prisma.accountingPolicyChoice.count()).toBe(33);
    });

    it('E85: of two at once with different values, one is saved whole', async () => {
      const ground = await regulation(group.hoanLong.id);

      const replies = await Promise.all([
        apply(ktt, year2027, { choices: [threshold(ground.id, '20000000')] }),
        apply(ktt, year2027, { choices: [threshold(ground.id, '25000000')] }),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const winner = replies[0]?.status === 200 ? '20000000' : '25000000';
      expect(await valueOf(year2027, FixedAssetThreshold)).toBe(winner);
      expect(await countNotices()).toBe(1);
      expect(await app.prisma.accountingPolicyChoice.count()).toBe(11);
    });

    it('R35 to R40, R42, R43: refuses every wrong value at once, and nothing is saved', async () => {
      const ofMindra = await regulation(group.mindra.id);
      const ground = await regulation(group.hoanLong.id);
      const linesBefore = await logLines();

      const wrong = await apply(ktt, year2027, {
        choices: [
          threshold(null),
          months(ground.id, '37'),
          { ...months(ground.id, 'Khi dùng ngay'), key: EAccountingPolicyKey.ToolExpenseAtOnce },
        ],
      });
      const foreign = await apply(ktt, year2027, { choices: [threshold(ofMindra.id)] });
      const fixed = await apply(ktt, year2027, {
        choices: [{ ...threshold(ground.id, 'Gián tiếp'), key: CashFlowMethod }],
      });
      const unknown = await apply(ktt, year2027, {
        choices: [{ ...threshold(ground.id), key: 'NOT_A_CHOICE' }],
      });
      const twice = await apply(ktt, year2027, {
        choices: [threshold(ground.id), threshold(ground.id, '25000000')],
      });

      expect(
        fieldsRejectedSchema.parse(wrong.body).fieldErrors.map(({ field, code }) => [field, code]),
      ).toEqual([
        [`choices.${FixedAssetThreshold}.regulationId`, EApiErrorCode.PolicyRegulationRequired],
        [`choices.${ToolAllocationMaxMonths}.value`, EApiErrorCode.PolicyMonthsOutOfRange],
      ]);
      expect(fieldsRejectedSchema.parse(foreign.body).fieldErrors[0]).toMatchObject({
        field: `choices.${FixedAssetThreshold}.regulationId`,
        code: EApiErrorCode.PolicyRegulationRequired,
      });
      expect([fixed.status, fixed.code]).toEqual([409, EApiErrorCode.PolicyFixed]);
      expect([unknown.status, twice.status]).toEqual([400, 400]);
      expect(await app.prisma.accountingPolicyChoice.count()).toBe(0);
      expect(await logLines()).toBe(linesBefore);
      expect(await countNotices()).toBe(0);

      await apply(ktt, year2027);
      const again = await apply(ktt, year2027, { choices: [threshold(ground.id)] });
      expect(again.code).toBe(EApiErrorCode.PolicyYearAlreadyApplied);
      expect(await valueOf(year2027, FixedAssetThreshold)).toBe('30000000');
    });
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
