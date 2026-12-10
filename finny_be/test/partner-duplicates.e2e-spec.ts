import {
  ECompanyRole,
  EPartnerDuplicateSignal,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerStatus,
  EPermissionAction,
  IPartner,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { ScheduledJobsService } from '../src/common/jobs/scheduled-jobs.service';
import { PartnerDuplicateScanService } from '../src/modules/partners/partner-duplicate-scan.service';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  loginResultSchema,
  partnerDuplicateSuggestionSchema,
  partnerSchema,
} from './support/schemas';

const { TaxCode, SameName, SimilarName, Phone, Email } = EPartnerDuplicateSignal;
const { Pending, Rejected } = EPartnerMergeSuggestionStatus;

interface ISignedIn {
  id: string;
  token: string;
  /** The working company, sent with each write (FIN-01 QT-08 d). */
  companyId: string;
}

describe('FIN-03 QT-21 to QT-23: duplicate hints and the duplicate scan', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  /** "Không phải, tạo mới" remembers the pair (QT-22 e). */
  let accountant: ISignedIn;
  /** "Không phải, tạo mới" leaves a merge suggestion waiting (QT-22 f). */
  let clerk: ISignedIn;
  let minhAn: IPartner;

  const signInAt = async (company: IWorkingCompany, role: CompanyRole): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: company.id, name: `Người ${role}` });
    await grantRole(app, user.id, company.id, role);
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    return { id: user.id, token: session.accessToken, companyId: company.id };
  };

  const post = (path: string, body: object, as: ISignedIn = clerk): Promise<IReply> =>
    app.api.post(path, { token: as.token, companyId: as.companyId, body });

  const createPartner = async (
    code: string | null,
    name: string,
    body: object = {},
    as: ISignedIn = clerk,
  ): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody({ code, name, ...body }), as);
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const suggestionsOf = (partner: IPartner) =>
    app.prisma.partnerMergeSuggestion.findMany({
      where: { OR: [{ firstPartnerId: partner.id }, { secondPartnerId: partner.id }] },
      select: {
        firstPartnerId: true,
        secondPartnerId: true,
        signals: true,
        origin: true,
        status: true,
        createdById: true,
        decidedById: true,
        rejectReason: true,
      },
      orderBy: { createdAt: 'asc' },
    });

  const scan = (): Promise<number> => app.get(PartnerDuplicateScanService).scanAll();

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    // A requester who may add and edit partners: someone not an accountant (QT-22 f).
    await allowPartnerDirectory(app, {
      [ECompanyRole.Requester]: [EPermissionAction.Create, EPermissionAction.Update],
    });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await signInAt(hoanLong, CompanyRole.ACCOUNTANT);
    clerk = await signInAt(hoanLong, CompanyRole.REQUESTER);
    minhAn = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An', {
      taxCode: '0101234567',
      isSupplier: true,
      address: '12 Láng Hạ, Đống Đa, Hà Nội',
    });
  });

  afterAll(() => app.close());

  it('offers the partners the form may duplicate, strongest signal first (QT-21)', async () => {
    const shop = await createPartner('KH-01', 'Minh An Hà Nội', { phone: '024 3888 0002' });
    await createPartner('KH-02', 'Đông Anh');

    const reply = await post('/partners/duplicate-suggestions', {
      name: 'Cty Minh An',
      taxCode: ' 0101234567 ',
      phone: '024.3888.0002',
    });

    expect(reply.status).toBe(200);
    expect(z.array(partnerDuplicateSuggestionSchema).parse(reply.data)).toEqual([
      {
        partner: {
          id: minhAn.id,
          code: 'DT00125',
          name: 'Công ty TNHH Vật tư Minh An',
          taxCode: '0101234567',
          address: '12 Láng Hạ, Đống Đa, Hà Nội',
          status: EPartnerStatus.Active,
          isInternal: false,
        },
        signals: [TaxCode, SimilarName],
        matchedMerged: null,
      },
      expect.objectContaining({
        partner: expect.objectContaining({ id: shop.id }) as unknown,
        signals: [SimilarName, Phone],
      }),
    ]);
    const none = await post('/partners/duplicate-suggestions', { name: 'Hoàn toàn khác' });
    expect(none.data).toEqual([]);
  });

  it('suggests a merge when someone not an accountant creates despite the hint (QT-22 f)', async () => {
    const created = await createPartner(null, 'Cty Minh An', {
      taxCode: '0101234567',
      isSupplier: true,
      notDuplicateOfIds: [minhAn.id],
    });

    expect(await suggestionsOf(created)).toEqual([
      {
        firstPartnerId: created.id,
        secondPartnerId: minhAn.id,
        signals: [TaxCode, SimilarName],
        origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
        status: Pending,
        createdById: clerk.id,
        decidedById: null,
        rejectReason: null,
      },
    ]);
  });

  it('remembers the pair when an accountant creates despite the hint, and the scan leaves it (QT-22 e)', async () => {
    const created = await createPartner(
      null,
      'Vật tư Minh An',
      { isSupplier: true, notDuplicateOfIds: [minhAn.id] },
      accountant,
    );

    expect(await suggestionsOf(created)).toEqual([
      expect.objectContaining({
        secondPartnerId: minhAn.id,
        signals: [SameName],
        status: Rejected,
        createdById: accountant.id,
        decidedById: accountant.id,
        rejectReason: null,
      }),
    ]);
    expect(await scan()).toBe(0);
  });

  it('scans every pair at night, each once, never a remembered or waiting pair (QT-23)', async () => {
    const cty = await createPartner('DT00131', 'Cty Minh An', { taxCode: '0101234567' });
    const caller = await createPartner('DT00140', 'Hà Thành', { phone: '024.3888.0002' });
    await app.prisma.partner.update({
      where: { id: minhAn.id },
      data: { phone: '024 3888 0002' },
    });
    const first = await createPartner('KH-11', 'Lan Anh', { email: 'lananh@example.com' });
    const second = await createPartner('KH-12', 'Phương Linh', { email: 'LanAnh@example.com' });
    const rejected = await post('/partner-merge-suggestions', {
      firstPartnerId: first.id,
      secondPartnerId: second.id,
    });
    const suggestionId = z.object({ suggestion: z.object({ id: z.uuid() }) }).parse(rejected.data)
      .suggestion.id;
    expect(
      (
        await post(
          `/partner-merge-suggestions/${suggestionId}/reject`,
          { reason: 'Hai người khác nhau' },
          accountant,
        )
      ).status,
    ).toBe(200);
    const waiting = await createPartner('KH-21', 'Bảo Ngọc', { phone: '0912345678' });
    const other = await createPartner('KH-22', 'Ngọc Hà', { phone: '0912 345 678' });
    await post('/partner-merge-suggestions', {
      firstPartnerId: waiting.id,
      secondPartnerId: other.id,
    });
    const merged = await createPartner('KH-31', 'Cty Minh An Cũ', { taxCode: '0101234567' });
    await app.prisma.partner.update({
      where: { id: merged.id },
      data: { status: EPartnerStatus.Merged, mergedIntoId: minhAn.id },
    });

    expect(await scan()).toBe(2);

    const found = await app.prisma.partnerMergeSuggestion.findMany({
      where: { origin: EPartnerMergeSuggestionOrigin.SystemScan },
      select: {
        firstPartnerId: true,
        secondPartnerId: true,
        signals: true,
        status: true,
        createdById: true,
      },
      orderBy: { firstPartnerId: 'asc' },
    });
    expect(found).toEqual(
      expect.arrayContaining([
        {
          firstPartnerId: cty.id,
          secondPartnerId: minhAn.id,
          signals: [TaxCode, SimilarName],
          status: Pending,
          createdById: null,
        },
        {
          firstPartnerId: caller.id,
          secondPartnerId: minhAn.id,
          signals: [Phone],
          status: Pending,
          createdById: null,
        },
      ]),
    );
    expect(found).toHaveLength(2);
    expect(await scan()).toBe(0);
    expect(await suggestionsOf(first)).toEqual([
      expect.objectContaining({ status: Rejected, signals: [Email] }),
    ]);
  });

  it('scans a partner once its edit is saved (QT-23 b)', async () => {
    const later = await createPartner('NCC-09', 'Giấy An Phát');

    const reply = await app.api.patch(`/partners/${later.id}`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: { taxCode: '0101234567' },
    });

    expect(reply.status).toBe(200);
    expect(await suggestionsOf(later)).toEqual([
      expect.objectContaining({
        firstPartnerId: later.id,
        secondPartnerId: minhAn.id,
        signals: [TaxCode],
        origin: EPartnerMergeSuggestionOrigin.SystemScan,
        status: Pending,
      }),
    ]);
  });

  it('makes each daily run once, and makes up a run it missed', async () => {
    const jobs = app.get(ScheduledJobsService);
    let runs = 0;
    jobs.register({
      name: 'e2e-count',
      at: { hour: 0, minute: 0 },
      run: () => {
        runs += 1;
        return Promise.resolve();
      },
    });

    await Promise.all([jobs.runDueJobs(), jobs.runDueJobs()]);
    expect(runs).toBe(1);
    await jobs.runDueJobs();
    expect(runs).toBe(1);

    const { scheduledFor } = await app.prisma.scheduledJob.findUniqueOrThrow({
      where: { name: 'e2e-count' },
    });
    await app.prisma.scheduledJob.update({
      where: { name: 'e2e-count' },
      data: { scheduledFor: new Date((scheduledFor?.getTime() ?? 0) - 24 * 60 * 60 * 1000) },
    });
    await jobs.runDueJobs();
    expect(runs).toBe(2);
    expect(
      await app.prisma.scheduledJob.findUniqueOrThrow({ where: { name: 'e2e-count' } }),
    ).toMatchObject({ scheduledFor, finishedAt: expect.any(Date) as unknown });
  });
});
