import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EPartnerStatus,
  IPartner,
  IPartnerGroup,
  PARTNER_MERGE_SOURCES_MAX,
} from '@finny/shared';
import { z } from 'zod';
import { AppException } from '../src/common/exceptions/app.exception';
import { PartnerMergeService } from '../src/modules/partners/partner-merge.service';
import { IActor, register } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  pageMetaSchema,
  partnerDuplicateGroupSchema,
  partnerGroupSchema,
  partnerSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

describe('partner merge', () => {
  let app: ITestApp;
  let actor: IActor;

  const get = (path: string): Promise<IReply> => app.api.get(path, { token: actor.accessToken });
  const post = (path: string, body: object): Promise<IReply> =>
    app.api.post(path, { token: actor.accessToken, body });
  const patch = (path: string, body: object): Promise<IReply> =>
    app.api.patch(path, { token: actor.accessToken, body });

  const createGroup = async (code: string): Promise<IPartnerGroup> => {
    const reply = await post('/partner-groups', { code, name: `Nhóm ${code}` });
    expect(reply.status).toBe(201);
    return partnerGroupSchema.parse(reply.data);
  };

  const createPartner = async (code: string, body: object = {}): Promise<IPartner> => {
    const reply = await post('/partners', { code, name: `Đối tác ${code}`, ...body });
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const findPartner = async (partner: IPartner): Promise<IPartner> =>
    partnerSchema.parse((await get(`/partners/${partner.id}`)).data);

  const merge = (target: IPartner, ...sources: IPartner[]): Promise<IReply> =>
    post(`/partners/${target.id}/merge`, { sourceIds: sources.map(({ id }) => id) });

  /** Written straight to the table: this suite is about the merge, not the account routes. */
  const addBankAccount = async (partner: IPartner, accountNo: string): Promise<void> => {
    const bank = await app.prisma.bank.upsert({
      where: { code: 'VCB' },
      update: {},
      create: {
        code: 'VCB',
        name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
        shortName: 'Vietcombank',
      },
    });
    await app.prisma.partnerBankAccount.create({
      data: { partnerId: partner.id, bankId: bank.id, accountNo },
    });
  };

  const accountNumbersOf = async (partner: IPartner): Promise<string[]> => {
    const accounts = await app.prisma.partnerBankAccount.findMany({
      where: { partnerId: partner.id },
      orderBy: { accountNo: 'asc' },
    });
    return accounts.map(({ accountNo }) => accountNo);
  };

  /** One page of `GET /partners/duplicates` as tax codes and partner codes, and the total. */
  const listDuplicates = async (
    query = '',
  ): Promise<{ groups: [string, string[]][]; total: number }> => {
    const reply = await get(`/partners/duplicates${query}`);
    expect(reply.status).toBe(200);
    return {
      groups: z
        .array(partnerDuplicateGroupSchema)
        .parse(reply.data)
        .map(({ taxCode, partners }) => [taxCode, partners.map(({ code }) => code)]),
      total: z.object({ meta: pageMetaSchema }).parse(reply.body).meta.total,
    };
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    actor = await register(app);
  });

  afterAll(() => app.close());

  it('answers only a signed-in user', async () => {
    const replies = await Promise.all([
      app.api.get('/partners/duplicates'),
      app.api.post(`/partners/${randomUUID()}/merge`, { body: { sourceIds: [randomUUID()] } }),
    ]);

    expect(replies.map((reply) => reply.status)).toEqual([401, 401]);
  });

  // P0-S3 of the FIN-03 plan.
  it('merges a duplicate into the partner kept, which takes its group and bank account', async () => {
    const daily = await createGroup('DAILY');
    const kept = await createPartner('KH0007', { taxCode: '0309876543', isCustomer: true });
    const duplicate = await createPartner('KH0012', {
      taxCode: '0309876543',
      isCustomer: true,
      groupIds: [daily.id],
    });
    await addBankAccount(duplicate, '0011004567890');
    await expect(listDuplicates()).resolves.toEqual({
      groups: [['0309876543', ['KH0007', 'KH0012']]],
      total: 1,
    });

    const reply = await merge(kept, duplicate);

    expect(reply.status).toBe(200);
    expect(partnerSchema.parse(reply.data)).toMatchObject({
      id: kept.id,
      status: EPartnerStatus.Active,
      groups: [{ id: daily.id, code: 'DAILY' }],
    });
    await expect(findPartner(duplicate)).resolves.toMatchObject({
      status: EPartnerStatus.Merged,
      mergedInto: { id: kept.id, code: 'KH0007', name: kept.name },
    });
    await expect(accountNumbersOf(kept)).resolves.toEqual(['0011004567890']);
    // What a partner picker offers.
    const active = await get('/partners?status=ACTIVE');
    expect(
      z
        .array(partnerSchema)
        .parse(active.data)
        .map(({ code }) => code),
    ).toEqual(['KH0007']);
    await expect(listDuplicates()).resolves.toEqual({ groups: [], total: 0 });

    const again = await merge(kept, duplicate);

    expect(again.status).toBe(409);
    expect(again.code).toBe(EApiErrorCode.PartnerMerged);
  });

  it('adds only the active groups and the bank accounts the partner kept lacks, once', async () => {
    const [vpp, daily, closed] = [
      await createGroup('VPP'),
      await createGroup('DAILY'),
      await createGroup('CU'),
    ];
    const kept = await createPartner('KH0001', { groupIds: [vpp.id] });
    const first = await createPartner('KH0002', { groupIds: [vpp.id, daily.id, closed.id] });
    const second = await createPartner('KH0003', { groupIds: [daily.id] });
    await patch(`/partner-groups/${closed.id}`, { isActive: false });
    await addBankAccount(kept, '0001');
    await addBankAccount(first, '0001');
    await addBankAccount(first, '0002');
    await addBankAccount(second, '0002');

    const reply = await merge(kept, first, second);

    expect(reply.status).toBe(200);
    expect(partnerSchema.parse(reply.data).groups.map(({ code }) => code)).toEqual([
      'DAILY',
      'VPP',
    ]);
    await expect(accountNumbersOf(kept)).resolves.toEqual(['0001', '0002']);
    // A merged partner keeps everything it had.
    expect((await findPartner(first)).groups.map(({ code }) => code)).toEqual([
      'CU',
      'DAILY',
      'VPP',
    ]);
    await expect(accountNumbersOf(first)).resolves.toEqual(['0001', '0002']);
  });

  it('points the partners merged earlier at the new partner kept, so no chain forms', async () => {
    const [first, second, third] = [
      await createPartner('KH0001'),
      await createPartner('KH0002'),
      await createPartner('KH0003'),
    ];
    expect((await merge(second, first)).status).toBe(200);

    expect((await merge(third, second)).status).toBe(200);

    await expect(findPartner(first)).resolves.toMatchObject({ mergedInto: { code: 'KH0003' } });
    await expect(findPartner(second)).resolves.toMatchObject({ mergedInto: { code: 'KH0003' } });
  });

  it('refuses one of our own companies or a partner waiting for a new code, and merges none', async () => {
    const mindra = await app.prisma.company.create({
      data: { code: 'MINDRA', name: 'Công ty Mindra' },
    });
    const kept = await createPartner('KH0001');
    const plain = await createPartner('KH0002');
    const internal = await createPartner('NB-MINDRA', { internalCompanyId: mindra.id });
    const renamed = await createPartner('KH0003');
    await app.prisma.partnerCodeChange.create({
      data: {
        partnerId: renamed.id,
        oldCode: 'KH0003',
        newCode: 'KH-ANPHAT',
        reason: 'Chuẩn hoá mã theo tên viết tắt',
        approverCompanyId: mindra.id,
        submittedById: actor.user.id,
      },
    });

    const replies = [await merge(kept, plain, internal), await merge(kept, plain, renamed)];

    expect(replies.map(({ status, code }) => [status, code])).toEqual([
      [409, EApiErrorCode.PartnerMergeInvalid],
      [409, EApiErrorCode.PartnerCodeChangePending],
    ]);
    for (const partner of [plain, internal, renamed]) {
      await expect(findPartner(partner)).resolves.toMatchObject({
        status: EPartnerStatus.Active,
        mergedInto: null,
      });
    }
  });

  it('refuses to keep a merged partner, or to merge a partner into itself', async () => {
    const [kept, merged, other] = [
      await createPartner('KH0001'),
      await createPartner('KH0002'),
      await createPartner('KH0003'),
    ];
    await merge(kept, merged);

    const replies = [await merge(merged, other), await merge(kept, other, kept)];

    expect(replies.map(({ status, code }) => [status, code])).toEqual([
      [409, EApiErrorCode.PartnerMerged],
      [400, EApiErrorCode.PartnerMergeInvalid],
    ]);
    await expect(findPartner(other)).resolves.toMatchObject({ status: EPartnerStatus.Active });
  });

  it('answers 404 when the partner kept or a source does not exist', async () => {
    const kept = await createPartner('KH0001');

    const replies = [
      await post(`/partners/${randomUUID()}/merge`, { sourceIds: [kept.id] }),
      await post(`/partners/${kept.id}/merge`, { sourceIds: [randomUUID()] }),
    ];

    expect(replies.map(({ status }) => status)).toEqual([404, 404]);
  });

  const someId = randomUUID();
  it.each([
    ['no source', { sourceIds: [] }],
    ['no list at all', {}],
    ['the same source twice', { sourceIds: [someId, someId] }],
    ['a source id that is not a uuid', { sourceIds: ['KH0002'] }],
    [
      'more sources than one merge takes',
      { sourceIds: Array.from({ length: PARTNER_MERGE_SOURCES_MAX + 1 }, () => randomUUID()) },
    ],
  ])('refuses %s', async (_case, body) => {
    const kept = await createPartner('KH0001');

    const reply = await post(`/partners/${kept.id}/merge`, body);

    expect(reply.status).toBe(400);
    expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
  });

  it('lets one of two merges the other way round through, never both', async () => {
    const merges = app.get(PartnerMergeService);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const [a, b] = [await createPartner(`A${round}`), await createPartner(`B${round}`)];

      const outcomes = await Promise.allSettled([
        merges.merge(a.id, { sourceIds: [b.id] }, actor.user.id),
        merges.merge(b.id, { sourceIds: [a.id] }, actor.user.id),
      ]);

      expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
      const refused = outcomes.find((outcome) => outcome.status === 'rejected');
      expect(refused?.reason).toBeInstanceOf(AppException);
      expect((refused?.reason as AppException).code).toBe(EApiErrorCode.PartnerMerged);
      const pair = await app.prisma.partner.findMany({
        where: { id: { in: [a.id, b.id] } },
        select: { status: true },
      });
      expect(pair.map(({ status }) => status).sort()).toEqual([
        EPartnerStatus.Active,
        EPartnerStatus.Merged,
      ]);
    }
  });

  it('lists the tax codes two partners or more carry, merged ones left out, a page at a time', async () => {
    await createPartner('KH0001', { taxCode: '0300000002' });
    await createPartner('KH0002', { taxCode: '0300000002' });
    const kept = await createPartner('KH0003', { taxCode: '0300000001' });
    await createPartner('KH0004', { taxCode: '0300000001' });
    const merged = await createPartner('KH0005', { taxCode: '0300000001' });
    const alone = await createPartner('KH0006', { taxCode: '0300000004' });
    const mergedAway = await createPartner('KH0007', { taxCode: '0300000004' });
    await createPartner('KH0008', { taxCode: '0300000003' });
    await createPartner('KH0009');
    await createPartner('KH0010');
    await merge(kept, merged);
    await merge(alone, mergedAway);

    const [whole, second] = [await listDuplicates(), await listDuplicates('?page=2&limit=1')];

    expect(whole).toEqual({
      groups: [
        ['0300000001', ['KH0003', 'KH0004']],
        ['0300000002', ['KH0001', 'KH0002']],
      ],
      total: 2,
    });
    expect(second).toEqual({ groups: [['0300000002', ['KH0001', 'KH0002']]], total: 2 });
  });
});
