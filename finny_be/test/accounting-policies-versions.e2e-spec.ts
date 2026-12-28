import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mentionsSchema } from './support/schemas';

const KTT1 = 'Trần Thị Một';
const IP = '203.0.113.172';
const { ToolAllocationMaxMonths, FixedAssetThreshold } = EAccountingPolicyKey;
const { PolicyChoiceChanged, PolicyChoiceChangedByYou } = EApiErrorCode;

const yearSchema = z.looseObject({
  choices: z.array(
    z.looseObject({
      key: z.string(),
      value: z.string(),
      updatedAt: z.iso.datetime().nullable(),
    }),
  ),
});

/** FIN-02 2.3 dòng 6: whoever saves a choice of an applied year first keeps it. */
describe('Accounting policy choices changed since they were read (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let companyId: string;
  let ktt1: ISession;
  let ktt2: ISession;
  let year2027: string;
  let regulationId: string;

  /** Holds that role alone, so a refusal names it. */
  const openAsChiefAccountant = async (name: string) => {
    const { id, email } = await createUser(app, { name, defaultCompanyId: companyId });
    await grantRole(app, id, companyId, CompanyRole.CHIEF_ACCOUNTANT);
    return openSession(app, email, { ip: IP, companyId });
  };
  const openYear = async (year: number) =>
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
  const read = async (fiscalYearId = year2027) =>
    yearSchema.parse(
      (await app.api.get(`/accounting-policies/${fiscalYearId}`, { token: ktt1.token })).data,
    ).choices;
  const choiceOf = async (key: EAccountingPolicyKey) => {
    const choice = (await read()).find((item) => item.key === key);
    if (!choice) throw new Error(`No choice ${key}`);
    return choice;
  };
  const versionOf = async (key: EAccountingPolicyKey) => (await choiceOf(key)).updatedAt;
  const save = (
    session: ISession,
    key: EAccountingPolicyKey,
    value: string,
    version: { expectedUpdatedAt?: unknown },
  ): Promise<IReply> =>
    app.api.patch(`/accounting-policies/${year2027}/${key}`, {
      ...session,
      ip: IP,
      body: {
        value,
        legalBasis: 'Quy chế riêng',
        regulationId,
        reason: 'Theo quy chế',
        ...version,
      },
    });
  const lines = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.ChangePolicy, objectId: year2027 },
      orderBy: { seq: 'desc' },
    });
  const traces = async () => ({
    rows: await app.prisma.accountingPolicyChoice.findMany({ orderBy: { id: 'asc' } }),
    lines: (await lines()).length,
    notices: await app.prisma.notificationOutbox.count(),
  });
  /** Sends a save that must be refused, and checks that it left nothing behind. */
  const refused = async (send: () => Promise<IReply>) => {
    const before = await traces();
    const reply = await send();
    expect(await traces()).toEqual(before);
    const { code, mentions } = mentionsSchema.parse(reply.body);
    return { status: reply.status, code, mentions };
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    companyId = group.hoanLong.id;
    ktt1 = await openAsChiefAccountant(KTT1);
    ktt2 = await openAsChiefAccountant('Phạm Thị Hai');
    year2027 = await openYear(2027);
    regulationId = (
      await app.prisma.accountingRegulation.create({
        data: {
          companyId,
          documentNo: '03/2027/QC-HL',
          issuedOn: new Date('2026-12-01T00:00:00Z'),
          appliesFrom: new Date('2027-01-01T00:00:00Z'),
          topic: 'OTHER',
          content: 'Phân bổ công cụ',
        },
      })
    ).id;
    const applied = await app.api.post(`/accounting-policies/${year2027}/apply`, {
      ...ktt1,
      ip: IP,
    });
    expect(applied.status).toBe(200);
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  it('H11 keeps the first save of a choice, naming who made it', async () => {
    const t0 = await versionOf(ToolAllocationMaxMonths);
    expect(
      (await save(ktt1, ToolAllocationMaxMonths, '24', { expectedUpdatedAt: t0 })).status,
    ).toBe(200);

    const reply = await refused(() =>
      save(ktt2, ToolAllocationMaxMonths, '30', { expectedUpdatedAt: t0 }),
    );

    expect(reply).toEqual({
      status: 409,
      code: PolicyChoiceChanged,
      mentions: [
        ToolAllocationMaxMonths,
        '2027',
        KTT1,
        CompanyRole.CHIEF_ACCOUNTANT,
        (await lines())[0]?.occurredAt.toISOString(),
      ],
    });
    expect((await choiceOf(ToolAllocationMaxMonths)).value).toBe('24');
    const again = await save(ktt2, ToolAllocationMaxMonths, '30', {
      expectedUpdatedAt: await versionOf(ToolAllocationMaxMonths),
    });
    expect(again.status).toBe(200);
  });

  it('H12 tells the caller they saved it themselves', async () => {
    const t0 = await versionOf(ToolAllocationMaxMonths);
    await save(ktt1, ToolAllocationMaxMonths, '24', { expectedUpdatedAt: t0 });

    expect(
      await refused(() => save(ktt1, ToolAllocationMaxMonths, '30', { expectedUpdatedAt: t0 })),
    ).toEqual({
      status: 409,
      code: PolicyChoiceChangedByYou,
      mentions: [ToolAllocationMaxMonths, '2027', (await lines())[0]?.occurredAt.toISOString()],
    });
  });

  it('H13 every choice of an applied year has a version, a suggested one has none', async () => {
    const applied = await read();
    const suggested = await read(await openYear(2028));

    expect(applied.every(({ updatedAt }) => updatedAt !== null)).toBe(true);
    expect(suggested).toHaveLength(11);
    expect(suggested.every(({ updatedAt }) => updatedAt === null)).toBe(true);
  });

  it('E04 of two saves of one version at once, one is kept', async () => {
    const t0 = await versionOf(ToolAllocationMaxMonths);
    const before = await traces();

    const replies = await Promise.all([
      save(ktt1, ToolAllocationMaxMonths, '24', { expectedUpdatedAt: t0 }),
      save(ktt2, ToolAllocationMaxMonths, '30', { expectedUpdatedAt: t0 }),
    ]);

    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(replies.find(({ status }) => status === 409)?.code).toBe(PolicyChoiceChanged);
    expect((await traces()).lines - before.lines).toBe(1);
    expect((await choiceOf(ToolAllocationMaxMonths)).value).toBe(
      replies[0]?.status === 200 ? '24' : '30',
    );
  });

  it('E09 a save of another choice does not stand in the way', async () => {
    const months = await versionOf(ToolAllocationMaxMonths);
    const threshold = await versionOf(FixedAssetThreshold);
    await save(ktt1, ToolAllocationMaxMonths, '24', { expectedUpdatedAt: months });

    const reply = await save(ktt2, FixedAssetThreshold, '20000000', {
      expectedUpdatedAt: threshold,
    });

    expect(reply.status).toBe(200);
  });

  it('E12 tells when this choice was saved, not another one of the year', async () => {
    const t0 = await versionOf(ToolAllocationMaxMonths);
    await save(ktt1, ToolAllocationMaxMonths, '24', { expectedUpdatedAt: t0 });
    const savedAt = (await lines())[0]?.occurredAt.toISOString();
    await save(ktt1, FixedAssetThreshold, '20000000', {
      expectedUpdatedAt: await versionOf(FixedAssetThreshold),
    });

    const { mentions } = await refused(() =>
      save(ktt2, ToolAllocationMaxMonths, '30', { expectedUpdatedAt: t0 }),
    );

    expect((await lines())[0]?.occurredAt.toISOString()).not.toBe(savedAt);
    expect(mentions[4]).toBe(savedAt);
  });

  it('E16 a choice nobody saved since the year was applied names who applied it', async () => {
    const reply = await refused(() =>
      save(ktt2, ToolAllocationMaxMonths, '30', { expectedUpdatedAt: '2026-01-01T00:00:00.000Z' }),
    );

    expect(reply.code).toBe(PolicyChoiceChanged);
    expect(reply.mentions[2]).toBe(KTT1);
  });

  it('R01, R03, R04 refuses a save whose version is missing or is no instant', async () => {
    const before = await traces();
    const versions = [
      {},
      { expectedUpdatedAt: null },
      { expectedUpdatedAt: '2026-W52-1' },
      { expectedUpdatedAt: 5 },
      { expectedUpdatedAt: '' },
    ];

    for (const version of versions) {
      const reply = await save(ktt1, ToolAllocationMaxMonths, '24', version);

      expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(JSON.stringify(reply.body)).toContain('expectedUpdatedAt');
    }
    expect(await traces()).toEqual(before);
  });

  it('R06 someone without the right is not told who changed it', async () => {
    const t0 = await versionOf(ToolAllocationMaxMonths);
    await save(ktt1, ToolAllocationMaxMonths, '24', { expectedUpdatedAt: t0 });
    await allow(app, CompanyRole.MANAGER, [
      [EAuditModule.Fin02, EPermissionAction.View],
      [EAuditModule.Fin02, EPermissionAction.Update],
    ]);
    const editor = await openSession(app, group.people.salesHead.email, { ip: IP, companyId });

    const reply = await save(editor, ToolAllocationMaxMonths, '30', { expectedUpdatedAt: t0 });

    expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect(JSON.stringify(reply.body)).not.toContain(KTT1);
  });
});
