import {
  ECompanyRole,
  EPartnerDuplicateSignal,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSource,
  EPartnerStatus,
  EPermissionAction,
  ICodedRef,
  IPartner,
  ISavedPartner,
  IWorkingCompany,
  PARTNER_DUPLICATE_SUGGESTIONS_MAX,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { ScheduledJobsService } from '../src/common/jobs/scheduled-jobs.service';
import { PartnerDuplicateScanService } from '../src/modules/partners/partner-duplicate-scan.service';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { addWalkInPartner, allowPartnerDirectory, partnerBody } from './support/partners';
import {
  loginResultSchema,
  partnerDuplicateSuggestionSchema,
  savedPartnerSchema,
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
  /** "Không phải, thêm đối tác mới" remembers the pair (QT-22 e). */
  let accountant: ISignedIn;
  /** "Không phải, thêm đối tác mới" leaves a merge suggestion waiting (QT-22 f). */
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
  ): Promise<ISavedPartner> => {
    const reply = await post('/partners', partnerBody({ code, name, ...body }), as);
    expect(reply.status).toBe(201);
    return savedPartnerSchema.parse(reply.data);
  };

  /** How a save names the other partner of a suggestion it made. */
  const refOf = ({ id, code, name }: IPartner): ICodedRef => ({ id, code, name });

  /** The suggestion that pairs `first` with another partner, waiting. */
  const waitingIdOf = async (first: IPartner): Promise<string> =>
    (
      await app.prisma.partnerMergeSuggestion.findFirstOrThrow({
        where: { firstPartnerId: first.id, status: Pending },
        select: { id: true },
      })
    ).id;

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

  it(`offers the ${PARTNER_DUPLICATE_SUGGESTIONS_MAX} strongest suggestions at most, leaving the weakest out (QT-21 e)`, async () => {
    const branches = Array.from(
      { length: 21 },
      (_, index) => `KH-${String(index + 1).padStart(2, '0')}`,
    );
    for (const code of branches) {
      await createPartner(code, `Minh An chi nhánh ${code}`);
    }
    await createPartner('NCC-01', 'Minh An');
    await createPartner('NCC-02', 'Hà Thành', { phone: '0912 345 678' });

    const reply = await post('/partners/duplicate-suggestions', {
      name: 'Cty Minh An',
      taxCode: '0101234567',
      phone: '0912.345.678',
    });

    expect(reply.status).toBe(200);
    // 24 partners match: by tax code, by name, by a close name (21 of them), by phone. The
    // strongest come first; the last close names and the phone are left out.
    expect(
      z
        .array(partnerDuplicateSuggestionSchema)
        .parse(reply.data)
        .map(({ partner, signals }) => [partner.code, signals]),
    ).toEqual([
      ['DT00125', [TaxCode, SimilarName]],
      ['NCC-01', [SameName]],
      ...branches
        .slice(0, PARTNER_DUPLICATE_SUGGESTIONS_MAX - 2)
        .map((code) => [code, [SimilarName]]),
    ]);
  });

  it('offers the partner kept for one merged into it, and names the merged one (QT-21 f)', async () => {
    const merged = await createPartner('DT00131', 'Hà Thành', { taxCode: '0109999999' });
    await app.prisma.partner.update({
      where: { id: merged.id },
      data: { status: EPartnerStatus.Merged, mergedIntoId: minhAn.id },
    });

    const reply = await post('/partners/duplicate-suggestions', {
      name: 'Đông Đô',
      taxCode: '0109999999',
    });

    expect(z.array(partnerDuplicateSuggestionSchema).parse(reply.data)).toMatchObject([
      { partner: refOf(minhAn), signals: [TaxCode], matchedMerged: refOf(merged) },
    ]);
  });

  it('names the first by code of two merged partners one number matches (QT-21 f)', async () => {
    for (const code of ['DT00132', 'DT00131']) {
      const { id } = await createPartner(code, 'Hà Thành', { taxCode: '0109999999' });
      await app.prisma.partner.update({
        where: { id },
        data: { status: EPartnerStatus.Merged, mergedIntoId: minhAn.id },
      });
    }

    const reply = await post('/partners/duplicate-suggestions', {
      name: 'Đông Đô',
      taxCode: '0109999999',
    });

    expect(z.array(partnerDuplicateSuggestionSchema).parse(reply.data)).toMatchObject([
      { partner: refOf(minhAn), signals: [TaxCode], matchedMerged: { code: 'DT00131' } },
    ]);
  });

  it('suggests a merge when someone not an accountant creates despite the hint (QT-22 f)', async () => {
    const created = await createPartner(null, 'Cty Minh An', {
      taxCode: '0101234567',
      isSupplier: true,
      notDuplicateOfIds: [minhAn.id],
    });

    // The save answers with it, for "Đã tạo đề xuất gộp để kế toán xem lại" (UC 4.2 bước 6).
    expect(created.createdMergeSuggestions).toEqual([
      { id: await waitingIdOf(created), other: refOf(minhAn) },
    ]);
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

    expect(created.createdMergeSuggestions).toEqual([]);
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

  it('answers "Không phải, thêm đối tác mới" on a quick create as on the form, the partner made "Tạo nhanh" (UC 4.4 4a)', async () => {
    const shop = await createPartner('KH-01', 'Minh An Hà Nội', { phone: '024 3888 0002' });
    // The dialog shows what the name may duplicate; "Không phải, thêm đối tác mới" sends every one
    // back.
    const quickCreate = async (name: string, body: object, as: ISignedIn): Promise<IPartner> => {
      const hints = await post('/partners/duplicate-suggestions', { name, ...body }, as);
      const shownIds = z
        .array(partnerDuplicateSuggestionSchema)
        .parse(hints.data)
        .map(({ partner }) => partner.id);
      return createPartner(
        null,
        name,
        {
          ...body,
          isSupplier: true,
          source: EPartnerSource.QuickCreate,
          notDuplicateOfIds: shownIds,
        },
        as,
      );
    };

    // An accountant: the pair is remembered, and the scan leaves it (QT-22 e).
    const byAccountant = await quickCreate('Vật tư Minh An', {}, accountant);
    expect(await suggestionsOf(byAccountant)).toEqual([
      expect.objectContaining({
        secondPartnerId: minhAn.id,
        signals: [SameName],
        origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
        status: Rejected,
        decidedById: accountant.id,
      }),
    ]);
    expect(await scan()).toBe(0);
    // A requester given the Create cell: a suggestion waits for each pair shown (QT-22 f).
    const byClerk = await quickCreate(
      'Cty Minh An',
      { taxCode: '0101234567', phone: '024.3888.0002' },
      clerk,
    );
    const waiting = {
      firstPartnerId: byClerk.id,
      origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
      status: Pending,
      createdById: clerk.id,
      decidedById: null,
      rejectReason: null,
    };
    const suggestions = await suggestionsOf(byClerk);
    expect(suggestions).toHaveLength(3);
    expect(suggestions).toEqual(
      expect.arrayContaining([
        { ...waiting, secondPartnerId: minhAn.id, signals: [TaxCode, SimilarName] },
        { ...waiting, secondPartnerId: shop.id, signals: [SimilarName, Phone] },
        { ...waiting, secondPartnerId: byAccountant.id, signals: [SimilarName] },
      ]),
    );
    expect([byAccountant.source, byClerk.source]).toEqual([
      EPartnerSource.QuickCreate,
      EPartnerSource.QuickCreate,
    ]);
  });

  it('takes "Khách lẻ" for a duplicate of nobody, typed in or scanned (QT-21 a, QT-23 b, QT-37 e)', async () => {
    const walkIn = await addWalkInPartner(app);
    // What a user added to it since.
    await app.prisma.partner.update({
      where: { id: walkIn.id },
      data: { phone: '024 3888 0002', email: 'banle@hoanlong.vn' },
    });
    const alike = { name: 'Khách lẻ', phone: '024.3888.0002', email: 'banle@hoanlong.vn' };

    const hints = await post('/partners/duplicate-suggestions', alike);
    expect(hints.status).toBe(200);
    expect(partnerDuplicateSuggestionSchema.array().parse(hints.data)).toEqual([]);

    const { name, ...contact } = alike;
    const created = await createPartner('DT00130', name, {
      ...contact,
      // As the dialog would send it, had it shown "Khách lẻ".
      notDuplicateOfIds: [walkIn.id],
    });
    expect(created.createdMergeSuggestions).toEqual([]);

    expect(await scan()).toBe(0);
    const edited = await app.api.patch(`/partners/${walkIn.id}`, {
      token: accountant.token,
      companyId: accountant.companyId,
      body: { note: 'Bán lẻ thu tiền ngay' },
    });
    expect(edited.status).toBe(200);
    expect(savedPartnerSchema.parse(edited.data).createdMergeSuggestions).toEqual([]);
    expect(await app.prisma.partnerMergeSuggestion.count()).toBe(0);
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
    // For "Đối tác này có dấu hiệu trùng với DT00125…" (UC 4.2 luồng sửa bước 4).
    expect(savedPartnerSchema.parse(reply.data).createdMergeSuggestions).toEqual([
      { id: await waitingIdOf(later), other: refOf(minhAn) },
    ]);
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

  it('suggests no remembered pair once an edit is saved (QT-23 b, d)', async () => {
    const later = await createPartner('NCC-09', 'Giấy An Phát');
    const suggested = await post('/partner-merge-suggestions', {
      firstPartnerId: later.id,
      secondPartnerId: minhAn.id,
    });
    const suggestionId = z.object({ suggestion: z.object({ id: z.uuid() }) }).parse(suggested.data)
      .suggestion.id;
    const rejected = await post(
      `/partner-merge-suggestions/${suggestionId}/reject`,
      { reason: 'Hai đơn vị khác nhau' },
      accountant,
    );
    expect(rejected.status).toBe(200);

    const reply = await app.api.patch(`/partners/${later.id}`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: { taxCode: '0101234567' },
    });

    expect(reply.status).toBe(200);
    expect(savedPartnerSchema.parse(reply.data).createdMergeSuggestions).toEqual([]);
    expect(await suggestionsOf(later)).toEqual([
      expect.objectContaining({
        secondPartnerId: minhAn.id,
        status: Rejected,
        decidedById: accountant.id,
        rejectReason: 'Hai đơn vị khác nhau',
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
