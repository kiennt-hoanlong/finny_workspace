import {
  ECompanyStatus,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EPartnerDuplicateSignal,
  EPartnerKind,
  EPartnerSource,
  IPartner,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createCompany, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { addAccount } from './support/journal-books';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  createPartnerMergeSuggestionResultSchema,
  partnerDuplicateSuggestionSchema,
  partnerSchema,
} from './support/schemas';

const valuesSchema = z.strictObject({
  receivableAccountCode: z.string().nullable(),
  payableAccountCode: z.string().nullable(),
  creditLimit: z.string().nullable(),
  receivableCreditDays: z.number().nullable(),
  payableCreditDays: z.number().nullable(),
});

const settingSchema = z.strictObject({
  company: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }),
  isCompanyActive: z.boolean(),
  saved: valuesSchema.nullable(),
  updatedAt: z.iso.datetime().nullable(),
  applied: valuesSchema.extend({
    receivableAccountCode: z.string(),
    payableAccountCode: z.string(),
  }),
  canUpdate: z.boolean(),
});

describe('FIN-03 UC 4.7: what each company sets for a partner', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;
  let accountant: ICompanyActor;
  /** Manager at Hoàn Long, where they work, and accountant at Mindra (UC 4.3 step 2). */
  let director: ICompanyActor;
  let partner: IPartner;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const create = async (body: Record<string, unknown>): Promise<IPartner> => {
    const reply = await app.api.post('/partners', { ...as(accountant), body: partnerBody(body) });
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const settingsOf = async (actor: ICompanyActor, of: IPartner = partner) =>
    settingSchema
      .array()
      .parse((await app.api.get(`/partners/${of.id}/company-settings`, as(actor))).data);

  const put = (
    actor: ICompanyActor,
    company: IWorkingCompany,
    body: object,
    of: IPartner = partner,
  ): Promise<IReply> =>
    app.api.put(`/partners/${of.id}/company-settings/${company.id}`, { ...as(actor), body });

  const settingLines = () =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.PartnerCompanySetting },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    mindra = await createCompany(app, { code: 'MD', name: 'Công ty Mindra' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    director = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    await grantRole(app, director.user.id, mindra.id, CompanyRole.ACCOUNTANT);
    partner = await create({
      code: 'DT00140',
      name: 'Công ty CP Giáo dục Sao Việt',
      taxCode: '0101234567',
      receivableCreditDays: 30,
    });
  });

  afterAll(() => app.close());

  it('shows the companies where the user may see the directory, with the defaults (UC 4.3)', async () => {
    const defaults = {
      saved: null,
      applied: {
        receivableAccountCode: '131',
        payableAccountCode: '331',
        creditLimit: null,
        receivableCreditDays: 30,
        payableCreditDays: null,
      },
    };

    expect(await settingsOf(accountant)).toMatchObject([
      { company: { code: 'HL' }, ...defaults, canUpdate: true },
    ]);
    // The Update cell is the one held at the company of the row (QT-19 b).
    expect(await settingsOf(director)).toMatchObject([
      { company: { code: 'HL' }, ...defaults, canUpdate: false },
      { company: { code: 'MD' }, ...defaults, canUpdate: true },
    ]);
  });

  it('offers the accounts in use at the company of the row, to who may save it (Bảng 4.7)', async () => {
    await addAccount(app, '331', { type: 'LIABILITY' });
    const { id: receivableId } = await addAccount(app, '131', {});
    const ownBy = ({ id }: IWorkingCompany) => ({
      level: 2,
      parent: { connect: { id: receivableId } },
      company: { connect: { id } },
    });
    await addAccount(app, '1311', ownBy(mindra));
    await addAccount(app, '1312', ownBy(hoanLong));
    await addAccount(app, '1388', { status: 'INACTIVE' });
    const accountsAt = (actor: ICompanyActor, { id }: IWorkingCompany) =>
      app.api.get(`/partners/${partner.id}/company-settings/${id}/accounts`, as(actor));

    const offered = z
      .array(z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }))
      .parse((await accountsAt(director, mindra)).data);

    expect(offered.map(({ code }) => code)).toEqual(['131', '1311', '331']);
    // A manager there, who may not save the row.
    expect((await accountsAt(director, hoanLong)).code).toBe(EApiErrorCode.PermissionDenied);
  });

  it('saves the setting of a company with the cell held there, and logs it (UC 4.7)', async () => {
    const reply = await put(director, mindra, {
      receivableAccountCode: '1311',
      creditLimit: '500000000',
      receivableCreditDays: 45,
    });

    expect(reply.status).toBe(200);
    expect(settingSchema.parse(reply.data)).toEqual({
      company: { id: mindra.id, code: 'MD', name: 'Công ty Mindra' },
      isCompanyActive: true,
      updatedAt: expect.any(String) as string,
      saved: {
        receivableAccountCode: '1311',
        payableAccountCode: null,
        creditLimit: '500000000',
        receivableCreditDays: 45,
        payableCreditDays: null,
      },
      applied: {
        receivableAccountCode: '1311',
        payableAccountCode: '331',
        creditLimit: '500000000',
        receivableCreditDays: 45,
        payableCreditDays: null,
      },
      canUpdate: true,
    });
    expect((await put(director, hoanLong, { creditLimit: '1' })).code).toBe(
      EApiErrorCode.PermissionDenied,
    );
    // The same values again log nothing; every box emptied is the defaults again.
    expect(
      (
        await put(director, mindra, {
          receivableAccountCode: '1311',
          creditLimit: '0500000000',
          receivableCreditDays: 45,
        })
      ).status,
    ).toBe(200);
    const emptied = await put(director, mindra, {});
    expect(settingSchema.parse(emptied.data).saved).toBeNull();
    expect(await app.prisma.partnerCompanySetting.count()).toBe(0);
    const lines = await settingLines();
    expect(lines.map(({ action, companyId, actorId }) => [action, companyId, actorId])).toEqual([
      [EAuditAction.Create, mindra.id, director.user.id],
      [EAuditAction.Delete, mindra.id, director.user.id],
    ]);
  });

  it('logs a change of one field with that field alone, before and after (UC 4.7 bước 3, QT-18)', async () => {
    const saved = {
      receivableAccountCode: '1311',
      creditLimit: '500000000',
      receivableCreditDays: 45,
    };
    expect((await put(director, mindra, saved)).status).toBe(200);

    const reply = await put(director, mindra, { ...saved, receivableCreditDays: 60 });

    expect(reply.status).toBe(200);
    expect(settingSchema.parse(reply.data).applied.receivableCreditDays).toBe(60);
    const [created, changed, ...more] = await settingLines();
    expect(more).toEqual([]);
    expect([created?.action, changed?.action]).toEqual([EAuditAction.Create, EAuditAction.Update]);
    expect(changed).toMatchObject({
      objectId: created?.objectId,
      companyId: mindra.id,
      actorId: director.user.id,
    });
    expect([changed?.before, changed?.after]).toEqual([
      { receivableCreditDays: 45 },
      { receivableCreditDays: 60 },
    ]);
  });

  it('still shows the setting of a company that stopped, and no longer changes it (UC 4.7 điều kiện trước)', async () => {
    const saved = {
      receivableAccountCode: '1311',
      payableAccountCode: null,
      creditLimit: '500000000',
      receivableCreditDays: 45,
      payableCreditDays: null,
    };
    expect((await put(director, mindra, saved)).status).toBe(200);
    const other = await create({ code: 'DT00141', name: 'Công ty Giấy An Phát' });
    await app.prisma.company.update({
      where: { id: mindra.id },
      data: { status: ECompanyStatus.Inactive },
    });

    const rows = await settingsOf(director);
    const refused = await put(director, mindra, { ...saved, receivableCreditDays: 60 });

    expect(rows).toMatchObject([
      { company: { code: 'HL' }, isCompanyActive: true, saved: null, canUpdate: false },
      {
        company: { code: 'MD' },
        isCompanyActive: false,
        saved,
        applied: { ...saved, payableAccountCode: '331' },
        canUpdate: false,
      },
    ]);
    expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.CompanyInactive]);
    expect(await settingsOf(director)).toEqual(rows);
    // Its row is there as well when it never saved anything (step 1).
    expect(await settingsOf(director, other)).toMatchObject([
      { company: { code: 'HL' }, isCompanyActive: true },
      { company: { code: 'MD' }, isCompanyActive: false, saved: null, canUpdate: false },
    ]);
  });

  it('saves nothing over a setting someone saved after the page read it (FIN-03 mục 6)', async () => {
    const [read] = await settingsOf(accountant);
    expect(read).toMatchObject({ saved: null, updatedAt: null });

    const first = await put(accountant, hoanLong, { creditLimit: '1000', expectedUpdatedAt: null });
    const second = await put(accountant, hoanLong, {
      creditLimit: '2000',
      expectedUpdatedAt: read?.updatedAt ?? null,
    });

    expect(first.status).toBe(200);
    expect([second.status, second.code]).toEqual([409, EApiErrorCode.RecordChangedByYou]);
    const saved = settingSchema.parse(first.data);
    expect(saved.saved?.creditLimit).toBe('1000');
    const emptied = await put(accountant, hoanLong, { expectedUpdatedAt: saved.updatedAt });
    expect(settingSchema.parse(emptied.data)).toMatchObject({ saved: null, updatedAt: null });
    // The row was removed since the page read it.
    const again = await put(accountant, hoanLong, {
      creditLimit: '3000',
      expectedUpdatedAt: saved.updatedAt,
    });
    expect([again.status, again.code]).toEqual([409, EApiErrorCode.RecordChangedByYou]);
    // Left out, nothing is checked.
    expect((await put(accountant, hoanLong, { creditLimit: '4000' })).status).toBe(200);
    await expect(settingsOf(accountant)).resolves.toMatchObject([
      { saved: { creditLimit: '4000' }, updatedAt: expect.any(String) as string },
    ]);
  });

  it('refuses the wrong accounts, negative numbers, a merged partner and a stopped company', async () => {
    const codesOf = async (bodies: object[]) =>
      Promise.all(bodies.map(async (body) => (await put(accountant, hoanLong, body)).status));

    expect(
      await codesOf([
        { receivableAccountCode: '331' },
        { payableAccountCode: '1311' },
        { creditLimit: '-1' },
        { creditLimit: '1000.5' },
        { creditLimit: '1000000000000000' },
        { payableCreditDays: -1 },
        { payableCreditDays: 1.5 },
      ]),
    ).toEqual([400, 400, 400, 400, 400, 400, 400]);
    // UC 4.7 3e: whole đồng, 15 digits at most.
    const largest = await put(accountant, hoanLong, { creditLimit: '999999999999999' });
    expect(settingSchema.parse(largest.data).saved?.creditLimit).toBe('999999999999999');
    const administrator = await registerAt(app, hoanLong, [
      CompanyRole.ACCOUNTANT,
      CompanyRole.COMPANY_ADMIN,
    ]);
    expect((await put(administrator, hoanLong, { creditLimit: '1' })).code).toBe(
      EApiErrorCode.PermissionDenied,
    );
    await app.prisma.company.update({
      where: { id: mindra.id },
      data: { status: ECompanyStatus.Inactive },
    });
    expect((await put(director, mindra, { creditLimit: '1' })).code).toBe(
      EApiErrorCode.CompanyInactive,
    );
    await app.prisma.partner.update({
      where: { id: partner.id },
      data: { status: 'MERGED', mergedIntoId: (await create({ code: 'KH-09', name: 'X' })).id },
    });
    expect((await put(accountant, hoanLong, { creditLimit: '1' })).code).toBe(
      EApiErrorCode.PartnerMerged,
    );
  });

  it('copies to the partner kept what it lacks, and keeps the ID number merged (QT-13.3 a, f)', async () => {
    const person = (code: string, identityNo: string) =>
      create({
        code,
        name: 'Nguyễn Văn An',
        kind: EPartnerKind.Individual,
        identityNo,
        isSupplier: true,
      });
    const kept = await person('NCC-05', '001090012345');
    const merged = await person('DT00026', 'B1234567');
    expect((await put(accountant, hoanLong, { payableCreditDays: 10 }, kept)).status).toBe(200);
    expect((await put(accountant, hoanLong, { payableCreditDays: 20 }, merged)).status).toBe(200);
    expect((await put(director, mindra, { payableAccountCode: '3311' }, merged)).status).toBe(200);

    const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(
      (
        await app.api.post('/partner-merge-suggestions', {
          ...as(accountant),
          body: { firstPartnerId: merged.id, secondPartnerId: kept.id },
        })
      ).data,
    );
    const confirmed = await app.api.post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
      ...as(accountant),
      body: {
        keepPartnerId: kept.id,
        typedCode: merged.code,
        verificationNote: 'Cùng một người: CCCD và hộ chiếu',
      },
    });
    expect(confirmed.status).toBe(200);

    // Hoàn Long keeps its own setting; Mindra's comes from the partner merged.
    expect(
      (await settingsOf(director, kept)).map(({ company, saved }) => [
        company.code,
        saved?.payableCreditDays ?? null,
        saved?.payableAccountCode ?? null,
      ]),
    ).toEqual([
      ['HL', 10, null],
      ['MD', null, '3311'],
    ]);
    const keptNow = partnerSchema.parse(
      (await app.api.get(`/partners/${kept.id}`, as(accountant))).data,
    );
    expect(keptNow.otherIdentityNos).toEqual(['****4567']);
    // The number taken over finds the partner kept, as its own would.
    const hints = await app.api.post('/partners/duplicate-suggestions', {
      ...as(accountant),
      body: { name: 'Trần Thị Bình', kind: EPartnerKind.Individual, identityNo: 'B1234567' },
    });
    expect(
      partnerDuplicateSuggestionSchema
        .array()
        .parse(hints.data)
        .filter(({ partner: { id } }) => id === kept.id)
        .map(({ signals }) => signals),
    ).toEqual([[EPartnerDuplicateSignal.IdentityNo]]);
    const settingCopies = (await settingLines()).filter(
      ({ action, objectId }) => action === EAuditAction.Create && objectId !== null,
    );
    expect(settingCopies).toHaveLength(4);
  });

  it('creates a partner from the picker of a voucher as "Tạo nhanh" (UC 4.4)', async () => {
    const quick = await create({ name: 'Cty Minh An', source: EPartnerSource.QuickCreate });

    // The next DT code after DT00140, given like any other (QT-02).
    expect([quick.code, quick.source]).toEqual(['DT00141', EPartnerSource.QuickCreate]);
    const asImport = await app.api.post('/partners', {
      ...as(accountant),
      body: partnerBody({ name: 'Cty Minh Anh', source: EPartnerSource.Excel }),
    });
    expect(asImport.status).toBe(400);
    const edit = await app.api.patch(`/partners/${quick.id}`, {
      ...as(accountant),
      body: { source: EPartnerSource.Manual },
    });
    expect(edit.status).toBe(400);
  });
});
