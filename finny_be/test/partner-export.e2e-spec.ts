import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EPartnerKind,
  EPartnerStatus,
  IWorkingCompany,
  PARTNER_EXPORT_MAX_ROWS,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { addManyPartners, allowPartnerDirectory, partnerBody } from './support/partners';
import { partnerGroupSchema, partnerListItemSchema, partnerSchema } from './support/schemas';

const exportRowSchema = z.strictObject({
  code: z.string(),
  name: z.string(),
  kind: z.enum(EPartnerKind),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  groups: z.array(z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() })),
});

/** January 2027 in Vietnam, the month of the example of QT-36. */
const JANUARY = 'createdFrom=2027-01-01&createdTo=2027-01-31';

describe('FIN-03 QT-36: the directory exported for MISA', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const exportAs = (actor: ICompanyActor, query = JANUARY): Promise<IReply> =>
    app.api.post(`/partners/export?${query}`, { ...as(actor), body: {} });

  /** Adds a partner, then dates it: the export filters by the day it was created in Vietnam. */
  const addCreatedAt = async (createdAt: string, body: Record<string, unknown>): Promise<void> => {
    const reply = await app.api.post('/partners', { ...as(accountant), body: partnerBody(body) });
    expect(reply.status).toBe(201);
    await app.prisma.partner.update({
      where: { id: partnerSchema.parse(reply.data).id },
      data: { createdAt: new Date(createdAt) },
    });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    const group = partnerGroupSchema.parse(
      (
        await app.api.post('/partner-groups', {
          ...as(accountant),
          body: { code: 'VPP', name: 'Văn phòng phẩm' },
        })
      ).data,
    );
    // 23:59 on 31/12/2026 and 00:00 on 01/02/2027 in Vietnam: outside January.
    await addCreatedAt('2026-12-31T16:59:59Z', { code: 'KH-00', name: 'Cty Năm Cũ' });
    await addCreatedAt('2027-01-31T17:00:00Z', { code: 'KH-03', name: 'Cty Tháng Hai' });
    // 00:00 on 01/01/2027 and 23:59 on 31/01/2027 in Vietnam: inside.
    await addCreatedAt('2026-12-31T17:00:00Z', {
      code: 'NCC-05',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      taxCode: '8001234567',
      isSupplier: true,
    });
    await addCreatedAt('2027-01-31T16:59:59Z', {
      code: 'NCC-01',
      name: 'Cty Sao Mai',
      taxCode: '0101234567',
      address: '12 Lý Thường Kiệt, Hà Nội',
      phone: '024 3826 1234',
      email: 'ketoan@saomai.vn',
      isCustomer: true,
      isSupplier: true,
      groupIds: [group.id],
    });
  });

  afterAll(() => app.close());

  it('exports the partners created in the days asked, as MISA takes them, and logs it (a, b, c)', async () => {
    const reply = await exportAs(accountant);

    expect(reply.status).toBe(200);
    const rows = exportRowSchema.array().parse(reply.data);
    expect(rows).toMatchObject([
      {
        code: 'NCC-01',
        kind: EPartnerKind.Organization,
        taxCode: '0101234567',
        address: '12 Lý Thường Kiệt, Hà Nội',
        email: 'ketoan@saomai.vn',
        isCustomer: true,
        isSupplier: true,
        groups: [{ code: 'VPP', name: 'Văn phòng phẩm' }],
      },
      // A person's tax code is in full, as MISA needs it; the ID number is not in the file.
      { code: 'NCC-05', kind: EPartnerKind.Individual, taxCode: '8001234567', groups: [] },
    ]);
    // The list shows the same partners under the same filter.
    const listed = await app.api.get(`/partners?${JANUARY}`, as(accountant));
    expect(
      partnerListItemSchema
        .array()
        .parse(listed.data)
        .map(({ code }) => code),
    ).toEqual(['NCC-01', 'NCC-05']);
    const lines = await app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Export, objectType: EAuditObjectType.Partner },
    });
    expect(lines).toMatchObject([
      {
        actorId: accountant.user.id,
        objectId: null,
        after: { filters: { createdFrom: '2027-01-01', createdTo: '2027-01-31' }, rowCount: 2 },
      },
    ]);
  });

  it('writes a code on one line, the one of the partner kept that took it over (QT-01)', async () => {
    const merged = await app.prisma.partner.findFirstOrThrow({ where: { code: 'NCC-01' } });
    const kept = await app.prisma.partner.findFirstOrThrow({ where: { code: 'NCC-05' } });
    await app.prisma.partner.update({
      where: { id: merged.id },
      data: { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
    });
    await app.prisma.partner.update({ where: { id: kept.id }, data: { code: 'NCC-01' } });

    const rows = exportRowSchema.array().parse((await exportAs(accountant)).data);

    expect(rows.map(({ code, name }) => [code, name])).toEqual([['NCC-01', 'Nguyễn Văn An']]);
    const { after } = await app.prisma.auditLog.findFirstOrThrow({
      where: { action: EAuditAction.Export, objectType: EAuditObjectType.Partner },
    });
    expect(after).toMatchObject({ rowCount: 1 });
    // The list has both, the partner kept first, whichever page each is on.
    const pages = await Promise.all(
      [1, 2].map((page) =>
        app.api.get(`/partners?${JANUARY}&limit=1&page=${page}`, as(accountant)),
      ),
    );
    expect(
      pages.map(({ data }) => partnerListItemSchema.array().parse(data)).map(([item]) => item?.id),
    ).toEqual([kept.id, merged.id]);
  });

  it('is for the Export cell, masks a person to an administrator, and takes only real days', async () => {
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const administrator = await registerAt(app, hoanLong, [
      CompanyRole.ACCOUNTANT,
      CompanyRole.COMPANY_ADMIN,
    ]);

    expect((await exportAs(manager)).code).toBe(EApiErrorCode.PermissionDenied);
    const masked = exportRowSchema.array().parse((await exportAs(administrator)).data);
    expect(masked.map(({ taxCode }) => taxCode)).toEqual(['0101234567', '******4567']);
    expect((await exportAs(accountant, 'createdFrom=2027-02-30')).status).toBe(400);
    expect((await exportAs(accountant, 'createdTo=31/01/2027')).status).toBe(400);
    // Without the days, every partner, in the order of the codes.
    const all = exportRowSchema.array().parse((await exportAs(accountant, '')).data);
    expect(all.map(({ code }) => code)).toEqual(['KH-00', 'KH-03', 'NCC-01', 'NCC-05']);
  });

  it(`exports at most ${PARTNER_EXPORT_MAX_ROWS} partners, and logs no export it refuses (Q27)`, async () => {
    const exports = () => app.prisma.auditLog.count({ where: { action: EAuditAction.Export } });
    const addPartners = (count: number, prefix: string): Promise<void> =>
      addManyPartners(app, { count, prefix, name: 'Đối tác', actorId: accountant.user.id });
    // The four partners of every test, and as many more as an export takes.
    await addPartners(PARTNER_EXPORT_MAX_ROWS - 4, 'SL');

    const full = await exportAs(accountant, '');
    expect(full.status).toBe(200);
    expect(exportRowSchema.array().parse(full.data)).toHaveLength(PARTNER_EXPORT_MAX_ROWS);

    await addPartners(1, 'TM');
    const tooMany = await exportAs(accountant, '');

    expect([tooMany.status, tooMany.code]).toEqual([422, EApiErrorCode.PartnerExportTooLarge]);
    expect(await exports()).toBe(1);
  }, 120_000);
});
