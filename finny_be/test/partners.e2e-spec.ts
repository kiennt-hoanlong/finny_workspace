import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditSource,
  EPartnerCodeChangeStatus,
  EPartnerKind,
  EPartnerSearchMatchField,
  EPartnerSource,
  EPartnerStatus,
  IPartnerGroup,
  IPartnerWithSavedAlias,
  ISavedPartner,
  IWorkingCompany,
  PARTNER_TAX_CODE_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AppException } from '../src/common/exceptions/app.exception';
import { IAuthUser } from '../src/common/interfaces/auth-user.interface';
import { CreatePartnerDto } from '../src/modules/partners/dto/create-partner.dto';
import { PartnersService } from '../src/modules/partners/partners.service';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addManyPartners,
  addWalkInPartner,
  allowPartnerDirectory,
  partnerBody,
} from './support/partners';
import {
  bankSchema,
  pageMetaSchema,
  partnerGroupSchema,
  partnerListItemSchema,
  partnerSchema,
  partnerWithSavedAliasSchema,
  savedPartnerBankAccountSchema,
  savedPartnerSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

describe('partner directory', () => {
  let app: ITestApp;
  /** The company the actor works at, the first of the group. */
  let home: IWorkingCompany;
  /** An accountant: the role that holds the whole row of FIN-03 (QT-19). */
  let actor: ICompanyActor;

  const get = (path: string): Promise<IReply> => app.api.get(path, { token: actor.accessToken });
  const post = (path: string, body: object): Promise<IReply> =>
    app.api.post(path, { token: actor.accessToken, companyId: actor.companyId, body });
  const patch = (path: string, body: object): Promise<IReply> =>
    app.api.patch(path, { token: actor.accessToken, companyId: actor.companyId, body });

  const createGroup = async (code: string, name = `Nhóm ${code}`): Promise<IPartnerGroup> => {
    const reply = await post('/partner-groups', { code, name });
    expect(reply.status).toBe(201);
    return partnerGroupSchema.parse(reply.data);
  };

  const stopGroup = async ({ id, updatedAt }: IPartnerGroup): Promise<void> => {
    const body = { isActive: false, expectedUpdatedAt: updatedAt };
    expect((await patch(`/partner-groups/${id}`, body)).status).toBe(200);
  };

  const createPartner = async (body: Record<string, unknown>): Promise<ISavedPartner> => {
    const reply = await post('/partners', partnerBody(body));
    expect(reply.status).toBe(201);
    return savedPartnerSchema.parse(reply.data);
  };

  /** The codes of one page of `GET /partners`, in its order, and the total of every page. */
  const listPartners = async (query: string): Promise<{ codes: string[]; total: number }> => {
    const reply = await get(`/partners${query}`);
    expect(reply.status).toBe(200);
    return {
      codes: z
        .array(partnerListItemSchema)
        .parse(reply.data)
        .map(({ code }) => code),
      total: z.object({ meta: pageMetaSchema }).parse(reply.body).meta.total,
    };
  };

  const listGroups = async (query: string): Promise<IPartnerGroup[]> => {
    const reply = await get(`/partner-groups${query}`);
    expect(reply.status).toBe(200);
    return z.array(partnerGroupSchema).parse(reply.data);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    home = await createCompany(app);
    actor = await registerAt(app, home, [CompanyRole.ACCOUNTANT]);
  });

  afterAll(() => app.close());

  it('answers only a signed-in user', async () => {
    const replies = await Promise.all([
      app.api.get('/partners'),
      app.api.post('/partners', { body: { code: 'NCC0001', name: 'An Phát' } }),
      app.api.get('/partner-groups'),
    ]);

    expect(replies.map((reply) => reply.status)).toEqual([401, 401, 401]);
  });

  describe('partners', () => {
    // P0-S1 of the FIN-03 plan.
    it('creates a supplier in a group, lists it, and refuses its code a second time', async () => {
      const vpp = await createGroup('VPP', 'Văn phòng phẩm');

      const created = await createPartner({
        code: 'NCC0001',
        name: 'Công ty TNHH Giấy An Phát',
        taxCode: '0101234567',
        isSupplier: true,
        groupIds: [vpp.id],
      });
      const again = await post('/partners', { code: ' ncc0001 ', name: 'Tên khác' });

      expect(created).toMatchObject({
        code: 'NCC0001',
        kind: EPartnerKind.Organization,
        isCustomer: false,
        isSupplier: true,
        status: EPartnerStatus.Active,
        internalCompany: null,
        mergedInto: null,
        groups: [{ id: vpp.id, code: 'VPP', name: 'Văn phòng phẩm' }],
      });
      expect(again.status).toBe(409);
      expect(again.code).toBe(EApiErrorCode.PartnerCodeTaken);
      await expect(listPartners('')).resolves.toEqual({ codes: ['NCC0001'], total: 1 });
      // The create also tells of the merge suggestions it made: none here. A read has no such list.
      const { createdMergeSuggestions, ...partner } = created;
      expect(createdMergeSuggestions).toEqual([]);
      expect(partnerSchema.parse((await get(`/partners/${created.id}`)).data)).toEqual(partner);
    });

    it('stores codes in upper case, and blank text as none', async () => {
      const partner = await createPartner({
        code: '  kh-01 ',
        name: '  Nguyễn Văn An ',
        shortName: '   ',
        kind: EPartnerKind.Individual,
        taxCode: ' 001085012345 ',
        identityNo: ' 0010 8501 2345 ',
        address: '   ',
        email: ' Ke.Toan@AnPhat.VN ',
        phone: null,
        contactName: '   ',
      });

      expect(partner).toMatchObject({
        code: 'KH-01',
        name: 'Nguyễn Văn An',
        shortName: null,
        aliases: [],
        kind: EPartnerKind.Individual,
        isForeign: false,
        // The numbers of a person come back masked (QT-34 a); the full ones are stored.
        taxCode: '********2345',
        identityNo: '********2345',
        address: null,
        email: 'ke.toan@anphat.vn',
        phone: null,
        contactName: null,
        receivableCreditDays: null,
        payableCreditDays: null,
        note: null,
        source: EPartnerSource.Manual,
        groups: [],
      });
      await expect(
        app.prisma.partner.findUniqueOrThrow({
          where: { id: partner.id },
          select: { taxCode: true, identityNo: true },
        }),
      ).resolves.toEqual({ taxCode: '001085012345', identityNo: '001085012345' });
    });

    const someId = randomUUID();
    it.each([
      ['a code with a space', { code: 'NCC 01' }],
      ['a code with an accent', { code: 'ĐỐI-TÁC' }],
      ['a code that is too long', { code: 'N'.repeat(31) }],
      ['an ID number with a dash', { identityNo: '0010-8501' }],
      ['an ID number that is too long', { identityNo: '1'.repeat(21) }],
      ['a tax code that is too long', { taxCode: '1'.repeat(21) }],
      ['an email that is too long', { email: `${'k'.repeat(246)}@congty.vn` }],
      ['a null foreign flag', { isForeign: null }],
      ['a blank name', { name: '   ' }],
      ['a null kind', { kind: null }],
      ['a group id that is not a uuid', { groupIds: ['VPP'] }],
      ['the same group twice', { groupIds: [someId, someId] }],
      ['a status, which only an update or a merge sets', { status: EPartnerStatus.Inactive }],
      ['a short name that is too long', { shortName: 'x'.repeat(101) }],
      ['a contact name that is too long', { contactName: 'x'.repeat(201) }],
      ['a negative receivable credit term', { receivableCreditDays: -1 }],
      ['a payable credit term that is not a whole number', { payableCreditDays: 7.5 }],
      ['a source, which only an import sets', { source: EPartnerSource.Excel }],
    ])('refuses %s', async (_case, change) => {
      const reply = await post('/partners', { code: 'NCC0001', name: 'An Phát', ...change });

      expect(reply.status).toBe(400);
      expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
    });

    it('keeps an email of 255 characters, more than an account takes (table 4.2, field 12)', async () => {
      const email = `${'k'.repeat(245)}@congty.vn`;

      const partner = await createPartner({ code: 'NCC0001', name: 'An Phát', email });

      expect(partner.email).toBe(email);
    });

    it('keeps a foreign tax code of exactly 20 characters (UC 4.2, acceptance row 11)', async () => {
      const taxCode = 'GB12345678901234567A';
      expect(taxCode).toHaveLength(PARTNER_TAX_CODE_MAX_LENGTH);

      const partner = await createPartner({
        code: 'NCC0001',
        name: 'Mueller GmbH',
        isForeign: true,
        taxCode,
      });

      expect(partner.taxCode).toBe(taxCode);
    });

    it('tells whether a partner carries a code, or has carried it (QT-01)', async () => {
      const kept = await createPartner({ code: 'NCC0001', name: 'An Phát' });
      const merged = await createPartner({ code: 'NCC0002', name: 'Giấy An Phát' });
      const deleted = await createPartner({ code: 'NCC0003', name: 'Sông Đà' });
      await app.prisma.partner.update({
        where: { id: merged.id },
        data: { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
      });
      await app.prisma.partner.update({
        where: { id: deleted.id },
        data: { deletedAt: new Date() },
      });
      await app.prisma.partnerCodeChange.createMany({
        data: [
          { oldCode: 'NCC0004', newCode: 'NCC0001', status: EPartnerCodeChangeStatus.Approved },
          { oldCode: 'NCC0001', newCode: 'NCC0005', status: EPartnerCodeChangeStatus.Rejected },
        ].map((change) => ({
          ...change,
          partnerId: kept.id,
          reason: 'Khớp mã MISA',
          approverCompanyId: home.id,
          submittedById: actor.user.id,
        })),
      });
      const check = (code: string): Promise<IReply> =>
        get(`/partners/code-check?${new URLSearchParams({ code }).toString()}`);
      const answers = async (codes: string[]): Promise<unknown[]> =>
        (await Promise.all(codes.map(check))).map(({ data }) => data);

      const taken = await answers([' ncc0001 ', 'NCC0002', 'NCC0003', 'NCC0004']);
      const free = await answers(['NCC0005', 'NCC0006']);
      const refused = await Promise.all(['', 'NCC 01', 'N'.repeat(31)].map(check));

      expect(taken).toEqual(
        ['NCC0001', 'NCC0002', 'NCC0003', 'NCC0004'].map((code) => ({ code, isTaken: true })),
      );
      expect(free).toEqual(['NCC0005', 'NCC0006'].map((code) => ({ code, isTaken: false })));
      expect(refused.map(({ status }) => status)).toEqual([400, 400, 400]);
    });

    it('lets one of two creates with the same code through, never both', async () => {
      const partners = app.get(PartnersService);
      const caller: IAuthUser = {
        id: actor.user.id,
        email: actor.user.email,
        role: actor.user.role,
        mustChangePassword: false,
        hasResigned: false,
        activeCompanyId: actor.companyId,
        sessionId: randomUUID(),
      };
      const anPhat = (round: number): CreatePartnerDto => ({
        code: `NCC${round}`,
        name: 'An Phát',
        isSupplier: true,
        isForeign: true,
      });
      for (let round = 1; round <= ROUNDS; round += 1) {
        const outcomes = await Promise.allSettled([
          partners.create(anPhat(round), caller, composeSystemAuditContext(EAuditSource.User)),
          partners.create(anPhat(round), caller, composeSystemAuditContext(EAuditSource.User)),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
        const refused = outcomes.find((outcome) => outcome.status === 'rejected');
        expect(refused?.reason).toBeInstanceOf(AppException);
        expect((refused?.reason as AppException).code).toBe(EApiErrorCode.PartnerCodeTaken);
      }
      await expect(app.prisma.partner.count()).resolves.toBe(ROUNDS);
    });

    it('refuses a group that does not exist or is inactive', async () => {
      const closed = await createGroup('CU');
      await stopGroup(closed);

      const replies = [
        await post(
          '/partners',
          partnerBody({ code: 'NCC0001', name: 'An Phát', groupIds: [closed.id] }),
        ),
        await post(
          '/partners',
          partnerBody({ code: 'NCC0002', name: 'An Phát', groupIds: [randomUUID()] }),
        ),
      ];

      expect(replies.map((reply) => [reply.status, reply.code])).toEqual([
        [400, EApiErrorCode.PartnerGroupUnavailable],
        [400, EApiErrorCode.PartnerGroupUnavailable],
      ]);
      await expect(app.prisma.partner.count()).resolves.toBe(0);
    });

    it('finds partners by part of the code, the name or the tax code, and filters them', async () => {
      const vpp = await createGroup('VPP');
      await createPartner({
        code: 'NCC0001',
        name: 'Công ty TNHH Giấy An Phát',
        taxCode: '0101234567',
        isSupplier: true,
        groupIds: [vpp.id],
      });
      await createPartner({
        code: 'KH0001',
        name: 'Nguyễn Văn Bình',
        kind: EPartnerKind.Individual,
        isCustomer: true,
      });
      const closed = await createPartner({
        code: 'KH0002',
        name: 'Cửa hàng Giảm 50%',
        isCustomer: true,
      });
      await patch(`/partners/${closed.id}`, { status: EPartnerStatus.Inactive });
      const codes = async (query: string): Promise<string[]> => (await listPartners(query)).codes;

      await expect(listPartners('')).resolves.toEqual({
        codes: ['KH0001', 'KH0002', 'NCC0001'],
        total: 3,
      });
      await expect(codes('?q=kh00')).resolves.toEqual(['KH0001', 'KH0002']);
      await expect(codes(`?q=${encodeURIComponent('an phát')}`)).resolves.toEqual(['NCC0001']);
      await expect(codes('?q=01234')).resolves.toEqual(['NCC0001']);
      // `%` is looked for as it is, not as "anything".
      await expect(codes(`?q=${encodeURIComponent('%')}`)).resolves.toEqual(['KH0002']);
      await expect(codes('?taxCode=0101234567')).resolves.toEqual(['NCC0001']);
      await expect(codes('?taxCode=010123456')).resolves.toEqual([]);
      await expect(codes(`?kind=${EPartnerKind.Individual}`)).resolves.toEqual(['KH0001']);
      await expect(codes(`?status=${EPartnerStatus.Inactive}`)).resolves.toEqual(['KH0002']);
      await expect(codes('?isCustomer=true')).resolves.toEqual(['KH0001', 'KH0002']);
      await expect(codes('?isSupplier=false')).resolves.toEqual(['KH0001', 'KH0002']);
      await expect(codes(`?groupId=${vpp.id}`)).resolves.toEqual(['NCC0001']);
      await expect(listPartners('?limit=1&page=2')).resolves.toEqual({
        codes: ['KH0002'],
        total: 3,
      });
      expect((await get('/partners?isCustomer=yes')).code).toBe(EApiErrorCode.ValidationFailed);
    });

    it('sorts by code or by name, either way, the names as the Vietnamese alphabet has them (UC 4.1 bước 1)', async () => {
      const names = ['Đông Á', 'Ánh Dương', 'Dung Quất', 'An Phát', 'Ánh Dương'];
      for (const [index, name] of names.entries()) {
        await createPartner({ code: `KH${index + 1}`, name });
      }
      const codes = async (query: string): Promise<string[]> => (await listPartners(query)).codes;

      await expect(codes('')).resolves.toEqual(['KH1', 'KH2', 'KH3', 'KH4', 'KH5']);
      await expect(codes('?direction=desc')).resolves.toEqual(['KH5', 'KH4', 'KH3', 'KH2', 'KH1']);
      // Two partners of one name stay in the order of their codes, either way.
      await expect(codes('?sort=name')).resolves.toEqual(['KH4', 'KH2', 'KH5', 'KH3', 'KH1']);
      await expect(codes('?sort=name&direction=desc')).resolves.toEqual([
        'KH1',
        'KH3',
        'KH2',
        'KH5',
        'KH4',
      ]);
      await expect(listPartners('?sort=name&limit=2&page=2')).resolves.toEqual({
        codes: ['KH5', 'KH3'],
        total: 5,
      });
      await expect(listPartners('?sort=name&limit=2&page=9')).resolves.toEqual({
        codes: [],
        total: 5,
      });
      await expect(listPartners('?sort=name&q=duong')).resolves.toEqual({
        codes: ['KH2', 'KH5'],
        total: 2,
      });
      await expect(listPartners('?direction=desc&q=duong&limit=1')).resolves.toEqual({
        codes: ['KH5'],
        total: 2,
      });
      expect((await get('/partners?sort=phone')).code).toBe(EApiErrorCode.ValidationFailed);
    });

    // Mục 6: a directory of 50,000 partners. One statement takes the ids of about 32,700.
    it('finds more partners than one statement takes, in either order, and exports none of them', async () => {
      const count = 33_000;
      const { id: actorId } = actor.user;
      await addManyPartners(app, { count, prefix: 'KH', name: 'Công ty', actorId });
      await createPartner({ code: 'AN', name: 'An Phát' });

      await expect(listPartners('?q=cong%20ty&limit=2')).resolves.toEqual({
        codes: ['KH00000', 'KH00001'],
        total: count,
      });
      await expect(listPartners('?q=cong%20ty&limit=2&direction=desc')).resolves.toEqual({
        codes: ['KH32999', 'KH32998'],
        total: count,
      });
      await expect(listPartners('?q=cong%20ty&sort=name&limit=2&page=2')).resolves.toEqual({
        codes: ['KH00010', 'KH00100'],
        total: count,
      });
      const refused = await post('/partners/export?q=cong%20ty', {});
      expect([refused.status, refused.code]).toEqual([422, EApiErrorCode.PartnerExportTooLarge]);
    }, 120_000);

    it('finds partners by short name and alias, and filters our companies and the source', async () => {
      const mindra = await createCompany(app, { code: 'MINDRA', name: 'Công ty Mindra' });
      const minhAn = await createPartner({
        code: 'NCC0001',
        name: 'Công ty TNHH Vật tư Minh An',
        shortName: 'Vật tư MA',
      });
      expect((await post(`/partners/${minhAn.id}/aliases`, { name: 'Cty Minh An' })).status).toBe(
        200,
      );
      await createPartner({ code: 'NB-MINDRA', name: 'Mindra', internalCompanyId: mindra.id });
      const imported = await createPartner({ code: 'KH0001', name: 'Nguyễn Văn Bình' });
      // P0-T12 imports through the API; here the row is set by hand, to test the filter alone.
      await app.prisma.partner.update({
        where: { id: imported.id },
        data: { source: EPartnerSource.Excel },
      });
      const codes = async (query: string): Promise<string[]> => (await listPartners(query)).codes;

      await expect(codes(`?q=${encodeURIComponent('vật tư ma')}`)).resolves.toEqual(['NCC0001']);
      await expect(codes(`?q=${encodeURIComponent('cty minh')}`)).resolves.toEqual(['NCC0001']);
      await expect(codes('?isInternal=true')).resolves.toEqual(['NB-MINDRA']);
      await expect(codes('?isInternal=false')).resolves.toEqual(['KH0001', 'NCC0001']);
      await expect(codes(`?source=${EPartnerSource.Excel}`)).resolves.toEqual(['KH0001']);
      await expect(codes(`?source=${EPartnerSource.Manual}&isInternal=false`)).resolves.toEqual([
        'NCC0001',
      ]);
      expect((await get('/partners?source=IMPORT')).code).toBe(EApiErrorCode.ValidationFailed);
    });

    it('finds partners whatever the marks, and by the codes they had, saying which (UC 4.1 bước 3)', async () => {
      const haiAu = await createPartner({ code: 'DT00200', name: 'Cty Phần mềm Hải Âu' });
      const merged = await createPartner({ code: 'DT00131', name: 'Phần mềm Hải Âu cũ' });
      await createPartner({ code: 'KH0001', name: 'Nguyễn Văn Bình', shortName: 'Đức Bình' });
      // P0-T09 merges and P0-T15 changes codes through the API; here the rows are set by hand, to
      // test the search alone.
      await app.prisma.partner.update({
        where: { id: merged.id },
        data: { status: EPartnerStatus.Merged, mergedIntoId: haiAu.id },
      });
      await app.prisma.partnerCodeChange.create({
        data: {
          partnerId: haiAu.id,
          oldCode: 'DT00126',
          newCode: 'DT00200',
          reason: 'Khớp mã MISA',
          approverCompanyId: home.id,
          status: EPartnerCodeChangeStatus.Approved,
          submittedById: actor.user.id,
        },
      });
      const found = async (query: string) => {
        const reply = await get(`/partners?status=${EPartnerStatus.Active}&q=${query}`);
        expect(reply.status).toBe(200);
        return z
          .array(partnerListItemSchema)
          .parse(reply.data)
          .map(({ code, searchMatches }) => ({ code, searchMatches }));
      };
      const plainly = (code: string) => ({ code, searchMatches: [] });
      const { MergedCode, OldCode } = EPartnerSearchMatchField;

      // "hai au" finds "Cty Phần mềm Hải Âu"; the marks typed count for nothing either.
      await expect(found('hai%20au')).resolves.toEqual([plainly('DT00200')]);
      await expect(found(encodeURIComponent('HẢI ÂU'))).resolves.toEqual([plainly('DT00200')]);
      await expect(found(encodeURIComponent('Hả'.normalize('NFD')))).resolves.toEqual([
        plainly('DT00200'),
      ]);
      await expect(found('duc%20binh')).resolves.toEqual([plainly('KH0001')]);
      // 3b and 3c: a partner found by a code it no longer shows says which.
      await expect(found('dt00131')).resolves.toEqual([
        {
          code: 'DT00200',
          searchMatches: [{ field: MergedCode, value: 'DT00131', bankName: null }],
        },
      ]);
      await expect(found('DT00126')).resolves.toEqual([
        { code: 'DT00200', searchMatches: [{ field: OldCode, value: 'DT00126', bankName: null }] },
      ]);
      // Every code it had that holds the words, in the order of the field.
      await expect(found('DT001')).resolves.toEqual([
        {
          code: 'DT00200',
          searchMatches: [
            { field: MergedCode, value: 'DT00131', bankName: null },
            { field: OldCode, value: 'DT00126', bankName: null },
          ],
        },
      ]);
      // Found by its own code as well: nothing to explain.
      await expect(found('DT00')).resolves.toEqual([plainly('DT00200')]);
      // 4a: filtered on Đã gộp, the merged partner itself.
      await expect(listPartners(`?status=${EPartnerStatus.Merged}&q=DT00131`)).resolves.toEqual({
        codes: ['DT00131'],
        total: 1,
      });
    });

    it('finds a partner by the number of an account it stopped using, saying where (UC 4.1 bước 3)', async () => {
      const vietcombank = bankSchema
        .array()
        .parse((await get('/banks')).data)
        .find(({ code }) => code === 'VCB');
      const minhAn = await createPartner({
        code: 'DT00125',
        name: 'Công ty TNHH Vật tư Minh An',
        taxCode: '0101234567',
      });
      const added = await post(`/partners/${minhAn.id}/bank-accounts`, {
        bankId: vietcombank?.id,
        accountNo: '0011004567890',
        accountHolder: 'CONG TY TNHH VAT TU MINH AN',
      });
      const { id: accountId } = savedPartnerBankAccountSchema.parse(added.data);
      const stopped = await patch(`/partners/${minhAn.id}/bank-accounts/${accountId}`, {
        isActive: false,
      });
      expect(savedPartnerBankAccountSchema.parse(stopped.data).isActive).toBe(false);
      const manager = await registerAt(app, home, [CompanyRole.MANAGER]);
      const found = async (token: string) => {
        const reply = await app.api.get('/partners?q=0011004567890', { token });
        expect(reply.status).toBe(200);
        return z
          .array(partnerListItemSchema)
          .parse(reply.data)
          .map(({ code, searchMatches }) => ({ code, searchMatches }));
      };

      await expect(found(actor.accessToken)).resolves.toEqual([
        {
          code: 'DT00125',
          searchMatches: [
            {
              field: EPartnerSearchMatchField.BankAccount,
              value: '0011004567890',
              bankName: 'Vietcombank',
            },
          ],
        },
      ]);
      // View alone does not search the numbers, of an account in use or not (QT-19).
      await expect(found(manager.accessToken)).resolves.toEqual([]);
    });

    it('leaves out the merged partners, or keeps only them', async () => {
      const kept = await createPartner({ code: 'NCC0001', name: 'An Phát' });
      const stopped = await createPartner({ code: 'NCC0002', name: 'An Phát cũ' });
      const merged = await createPartner({ code: 'NCC0003', name: 'Giấy An Phát' });
      await createPartner({ code: 'KH0001', name: 'Nguyễn Văn Bình' });
      // P0-T09 merges through the API; here the rows are set by hand, to test the filter alone.
      await app.prisma.partner.update({
        where: { id: stopped.id },
        data: { status: EPartnerStatus.Inactive },
      });
      await app.prisma.partner.update({
        where: { id: merged.id },
        data: { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
      });
      const codes = async (query: string): Promise<string[]> => (await listPartners(query)).codes;
      const anPhat = encodeURIComponent('an phát');

      await expect(codes('?isMerged=false')).resolves.toEqual(['KH0001', 'NCC0001', 'NCC0002']);
      await expect(codes('?isMerged=true')).resolves.toEqual(['NCC0003']);
      await expect(codes(`?isMerged=false&q=${anPhat}`)).resolves.toEqual(['NCC0001', 'NCC0002']);
      await expect(codes(`?isMerged=false&status=${EPartnerStatus.Inactive}`)).resolves.toEqual([
        'NCC0002',
      ]);
      await expect(codes(`?isMerged=false&status=${EPartnerStatus.Merged}`)).resolves.toEqual([]);
      expect((await get('/partners?isMerged=no')).code).toBe(EApiErrorCode.ValidationFailed);
    });

    it('saves nothing over an edit someone saved after the page read the partner (FIN-03 mục 6)', async () => {
      const read = await createPartner({ code: 'NCC0001', name: 'An Phát' });
      const path = `/partners/${read.id}`;

      const first = await patch(path, { name: 'An Phát 1', expectedUpdatedAt: read.updatedAt });
      const second = await patch(path, { name: 'An Phát 2', expectedUpdatedAt: read.updatedAt });

      expect(first.status).toBe(200);
      expect([second.status, second.code]).toEqual([409, EApiErrorCode.RecordChangedByYou]);
      expect(partnerSchema.parse((await get(path)).data).name).toBe('An Phát 1');
      // Two saves of what one page read, at once: one is saved, the other refused.
      for (let round = 1; round <= ROUNDS; round += 1) {
        const { updatedAt } = partnerSchema.parse((await get(path)).data);
        const replies = await Promise.all([
          patch(path, { note: `A${round}`, expectedUpdatedAt: updatedAt }),
          patch(path, { note: `B${round}`, expectedUpdatedAt: updatedAt }),
        ]);

        expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      }
      // Left out, nothing is checked; a status change carries it as well.
      expect((await patch(path, { note: 'C' })).status).toBe(200);
      const { updatedAt } = partnerSchema.parse((await get(path)).data);
      const stopped = await patch(path, {
        status: EPartnerStatus.Inactive,
        expectedUpdatedAt: updatedAt,
      });
      expect(partnerSchema.parse(stopped.data).status).toBe(EPartnerStatus.Inactive);
    });

    it('changes every field but the code', async () => {
      const [vpp, daily] = [await createGroup('VPP'), await createGroup('DAILY', 'Đại lý')];
      const partner = await createPartner({
        code: 'NCC0001',
        name: 'An Phát',
        taxCode: '0101234567',
        groupIds: [vpp.id],
      });

      const changed = await patch(`/partners/${partner.id}`, {
        name: 'Công ty TNHH Giấy An Phát',
        shortName: 'Giấy An Phát',
        kind: EPartnerKind.Individual,
        isCustomer: true,
        taxCode: null,
        contactName: 'Chị Lan',
        receivableCreditDays: 30,
        payableCreditDays: 45,
        note: 'Giao hàng thứ Hai',
        groupIds: [daily.id],
        status: EPartnerStatus.Inactive,
      });
      const refused = [
        await patch(`/partners/${partner.id}`, { code: 'NCC0002' }),
        await patch(`/partners/${partner.id}`, { status: EPartnerStatus.Merged }),
        await patch(`/partners/${partner.id}`, { name: null }),
        await patch(`/partners/${partner.id}`, { payableCreditDays: -1 }),
      ];
      const cleared = await patch(`/partners/${partner.id}`, { receivableCreditDays: null });

      expect(changed.status).toBe(200);
      expect(partnerSchema.parse(changed.data)).toMatchObject({
        code: 'NCC0001',
        name: 'Công ty TNHH Giấy An Phát',
        shortName: 'Giấy An Phát',
        kind: EPartnerKind.Individual,
        isCustomer: true,
        isSupplier: false,
        taxCode: null,
        contactName: 'Chị Lan',
        receivableCreditDays: 30,
        payableCreditDays: 45,
        note: 'Giao hàng thứ Hai',
        status: EPartnerStatus.Inactive,
        groups: [{ id: daily.id, code: 'DAILY', name: 'Đại lý' }],
      });
      expect(refused.map((reply) => reply.code)).toEqual([
        EApiErrorCode.ValidationFailed,
        EApiErrorCode.ValidationFailed,
        EApiErrorCode.ValidationFailed,
        EApiErrorCode.ValidationFailed,
      ]);
      // A credit term set back to none; the other one stays.
      expect(partnerSchema.parse(cleared.data)).toMatchObject({
        receivableCreditDays: null,
        payableCreditDays: 45,
      });
      expect((await patch(`/partners/${randomUUID()}`, { name: 'X' })).status).toBe(404);
      expect((await get(`/partners/${randomUUID()}`)).status).toBe(404);
      expect((await get('/partners/NCC0001')).status).toBe(400);
    });

    it('refuses any change to a merged partner', async () => {
      const kept = await createPartner({ code: 'KH0007', name: 'An Phát' });
      const duplicate = await createPartner({ code: 'KH0012', name: 'An Phat' });
      // P0-T09 merges through the API; here the row is set by hand, to test this rule alone.
      await app.prisma.partner.update({
        where: { id: duplicate.id },
        data: { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
      });

      const reply = await patch(`/partners/${duplicate.id}`, { name: 'Tên mới' });

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.PartnerMerged);
      expect(partnerSchema.parse((await get(`/partners/${duplicate.id}`)).data)).toMatchObject({
        name: 'An Phat',
        status: EPartnerStatus.Merged,
        mergedInto: { id: kept.id, code: 'KH0007', name: 'An Phát' },
      });
    });

    it('keeps a partner in a group made inactive, but puts it in no new inactive group', async () => {
      const [vpp, cu] = [await createGroup('VPP'), await createGroup('CU')];
      const partner = await createPartner({ code: 'NCC0001', name: 'An Phát', groupIds: [vpp.id] });
      await stopGroup(vpp);
      await stopGroup(cu);

      const kept = await patch(`/partners/${partner.id}`, {
        name: 'Giấy An Phát',
        groupIds: [vpp.id],
      });
      const joined = await patch(`/partners/${partner.id}`, { groupIds: [vpp.id, cu.id] });

      expect(kept.status).toBe(200);
      expect(partnerSchema.parse(kept.data).groups.map(({ code }) => code)).toEqual(['VPP']);
      expect(joined.code).toBe(EApiErrorCode.PartnerGroupUnavailable);
    });

    it('puts one partner in several groups, in the order of their codes', async () => {
      const [zz, aa] = [await createGroup('ZZ'), await createGroup('AA')];

      const partner = await createPartner({
        code: 'NCC0001',
        name: 'An Phát',
        groupIds: [zz.id, aa.id],
      });

      expect(partner.groups.map(({ code }) => code)).toEqual(['AA', 'ZZ']);
      expect((await listGroups('')).map((group) => [group.code, group.partnerCount])).toEqual([
        ['AA', 1],
        ['ZZ', 1],
      ]);
    });

    // P0-S2 of the FIN-03 plan.
    it('marks partners as one of our active companies, several for one company', async () => {
      const mindra = await createCompany(app, { code: 'MINDRA', name: 'Công ty Mindra' });
      const closed = await createCompany(app, {
        code: 'CLOSED',
        name: 'Công ty đã ngừng',
        status: 'INACTIVE',
      });

      const internal = await createPartner({
        code: 'NB-MINDRA',
        name: 'Mindra',
        internalCompanyId: mindra.id,
      });
      // QT-06 b: a second entry of the company stays possible, so the two can be merged.
      const second = await createPartner({
        code: 'NB-MINDRA-2',
        name: 'Mindra 2',
        internalCompanyId: mindra.id,
      });
      const refused = [
        await post(
          '/partners',
          partnerBody({ code: 'NB-X', name: 'Không rõ', internalCompanyId: randomUUID() }),
        ),
        await post(
          '/partners',
          partnerBody({ code: 'NB-Y', name: 'Đã ngừng', internalCompanyId: closed.id }),
        ),
        await patch(`/partners/${second.id}`, { internalCompanyId: closed.id }),
      ];
      const companies = await get('/internal-companies');

      expect(internal.internalCompany).toEqual({
        id: mindra.id,
        code: 'MINDRA',
        name: 'Công ty Mindra',
      });
      expect(second.internalCompany?.id).toBe(mindra.id);
      expect(refused.map((reply) => [reply.status, reply.code])).toEqual([
        [400, EApiErrorCode.PartnerCompanyUnavailable],
        [400, EApiErrorCode.PartnerCompanyUnavailable],
        [400, EApiErrorCode.PartnerCompanyUnavailable],
      ]);
      // Only the active companies are offered, in the order of their codes.
      expect(companies.data).toEqual([
        { id: home.id, code: home.code, name: home.name },
        { id: mindra.id, code: 'MINDRA', name: 'Công ty Mindra' },
      ]);

      // A company that stops keeps its partners, which stay editable.
      await app.prisma.company.update({ where: { id: mindra.id }, data: { status: 'INACTIVE' } });
      const renamed = await patch(`/partners/${internal.id}`, {
        name: 'Mindra mới',
        internalCompanyId: mindra.id,
      });
      expect(partnerSchema.parse(renamed.data).internalCompany?.id).toBe(mindra.id);
    });

    // P0-T06.8: B1 and B2 of UF-1, QT-02.
    it('gives a partner saved without a code the next DT code, old codes counted', async () => {
      await createPartner({ code: 'DT00125', name: 'Vật tư Minh An' });
      await createPartner({ code: 'NCC001', name: 'Mã MISA' });
      await createPartner({ code: 'DT0019', name: 'Bốn chữ số: không theo dạng' });
      const renamed = await createPartner({ code: 'DT00140', name: 'Đổi mã' });
      // An approved code change keeps the old code, which is never given again (QT-02 c).
      const company = await createCompany(app, { code: 'HL', name: 'Hoàn Long' });
      await app.prisma.partner.update({ where: { id: renamed.id }, data: { code: 'NB-140' } });
      await app.prisma.partnerCodeChange.create({
        data: {
          partnerId: renamed.id,
          oldCode: 'DT00140',
          newCode: 'NB-140',
          reason: 'Đổi theo hợp đồng',
          status: 'APPROVED',
          closedAt: new Date(),
          submittedById: actor.user.id,
          approverCompanyId: company.id,
        },
      });

      const blank = await createPartner({ code: '  ', name: 'Công ty CP In Hoa Sen' });
      const left = await createPartner({ name: 'Không gửi mã' });
      const nulled = await createPartner({ code: null, name: 'Mã null' });
      const long = await createPartner({ code: 'X'.repeat(30), name: 'Mã 30 ký tự' });

      expect([blank.code, left.code, nulled.code]).toEqual(['DT00141', 'DT00142', 'DT00143']);
      expect(long.code).toBe('X'.repeat(30));
    });

    it('goes on with 6 digits after DT99999, never giving one twice (QT-02 c, g)', async () => {
      await createPartner({ code: 'DT99999', name: 'Mã cuối cùng có 5 chữ số' });

      const first = await createPartner({ name: 'Mã đầu tiên có 6 chữ số' });
      const second = await createPartner({ name: 'Mã kế tiếp' });
      await app.prisma.partner.update({
        where: { id: second.id },
        data: { deletedAt: new Date() },
      });
      const third = await createPartner({ name: 'Sau khi xóa mã lớn nhất' });

      expect([first.code, second.code, third.code]).toEqual(['DT100000', 'DT100001', 'DT100002']);
    });

    it('leaves a typed code of 6 digits or more out until DT99999 was given (QT-02 c)', async () => {
      await createPartner({ code: 'DT00007', name: 'Năm chữ số' });
      await createPartner({ code: 'DT250000', name: 'Mã MISA có 6 chữ số' });
      // Too long for a number of the database: read as text, never as a number.
      await createPartner({ code: `DT${'9'.repeat(28)}`, name: 'Mã MISA có 30 ký tự' });

      const next = await createPartner({ name: 'Không gửi mã' });

      expect(next.code).toBe('DT00008');
    });

    it('gives partners saved together different codes', async () => {
      for (let round = 1; round <= ROUNDS; round += 1) {
        const replies = await Promise.all(
          [1, 2, 3].map((n) => post('/partners', partnerBody({ name: `Đối tác ${round}.${n}` }))),
        );

        expect(replies.map((reply) => reply.status)).toEqual([201, 201, 201]);
      }
      const codes = await app.prisma.partner.findMany({ select: { code: true } });
      expect(new Set(codes.map(({ code }) => code)).size).toBe(ROUNDS * 3);
    });

    it('leaves the tax code of "Khách lẻ" unchecked, and finds it by its source (QT-04 d, QT-17)', async () => {
      const walkIn = await addWalkInPartner(app);
      await createPartner({ code: 'KH0001', name: 'Khách quen' });

      const edited = await patch(`/partners/${walkIn.id}`, { taxCode: '123', isForeign: false });

      expect(edited.status).toBe(200);
      expect(savedPartnerSchema.parse(edited.data).taxCode).toBe('123');
      await expect(listPartners(`?source=${EPartnerSource.Seeded}`)).resolves.toEqual({
        codes: ['KHACH-LE'],
        total: 1,
      });
    });

    // P0-T06.8: B3 of UF-1, QT-04; B9.
    it('asks a tax code of an organization in Vietnam only, in the form of its kind', async () => {
      const organization = { kind: EPartnerKind.Organization, isCustomer: true };
      const individual = { kind: EPartnerKind.Individual, isCustomer: true };
      const create = (code: string, body: object): Promise<IReply> =>
        post('/partners', { code, name: `Đối tác ${code}`, ...body });

      const accepted = [
        await create('T1', { ...organization, taxCode: '0101234567' }),
        await create('T2', { ...organization, taxCode: '0101234567-001' }),
        await create('T3', { ...organization, isForeign: true }),
        await create('T4', { ...organization, isForeign: true, taxCode: 'gb 123/456' }),
        await create('T5', { ...individual }),
        await create('T6', { ...individual, taxCode: '0101234567' }),
        await create('T7', { ...individual, taxCode: '001085012345' }),
      ];
      const refused = [
        await create('R1', { ...organization }),
        await create('R2', { ...organization, taxCode: '010123456' }),
        await create('R3', { ...organization, taxCode: '001085012345' }),
        await create('R4', { ...individual, taxCode: '0101234567-001' }),
        await create('R5', { ...organization, taxCode: '0101234567', isCustomer: false }),
      ];

      expect(accepted.map((reply) => reply.status)).toEqual([201, 201, 201, 201, 201, 201, 201]);
      expect(partnerSchema.parse(accepted[3]?.data)).toMatchObject({
        isForeign: true,
        taxCode: 'GB 123/456',
      });
      expect(refused.map((reply) => reply.code)).toEqual([
        EApiErrorCode.PartnerTaxCodeRequired,
        EApiErrorCode.PartnerTaxCodeInvalid,
        EApiErrorCode.PartnerTaxCodeInvalid,
        EApiErrorCode.PartnerTaxCodeInvalid,
        EApiErrorCode.PartnerRoleRequired,
      ]);
    });

    it('checks a rule on an update when it changes a field the rule reads', async () => {
      const partner = await createPartner({
        code: 'NCC0001',
        name: 'An Phát',
        taxCode: '0101234567',
        isSupplier: true,
      });
      // Written before the rules: no role, no tax code.
      const legacy = await app.prisma.partner.create({
        data: {
          code: 'CU-01',
          name: 'Đối tác cũ',
          createdById: actor.user.id,
          updatedById: actor.user.id,
        },
      });

      const refused = [
        await patch(`/partners/${partner.id}`, { taxCode: null }),
        await patch(`/partners/${partner.id}`, { isSupplier: false }),
        await patch(`/partners/${partner.id}`, {
          kind: EPartnerKind.Individual,
          taxCode: '0101234567-001',
        }),
      ];
      const foreign = await patch(`/partners/${partner.id}`, { isForeign: true, taxCode: null });
      const legacyRenamed = await patch(`/partners/${legacy.id}`, { name: 'Đối tác cũ, tên mới' });

      expect(refused.map((reply) => reply.code)).toEqual([
        EApiErrorCode.PartnerTaxCodeRequired,
        EApiErrorCode.PartnerRoleRequired,
        EApiErrorCode.PartnerTaxCodeInvalid,
      ]);
      expect(partnerSchema.parse(foreign.data)).toMatchObject({ isForeign: true, taxCode: null });
      expect(legacyRenamed.status).toBe(200);
    });

    it('leaves a tax code missing in an edit when it was missing already (UC 4.2 Kiểm thêm 8, QT-04 a)', async () => {
      // As a row of an Excel file adds it.
      const { id } = await app.prisma.partner.create({
        data: {
          code: 'NK-01',
          name: 'Kho bạc Nhà nước khu vực I',
          isCustomer: true,
          source: EPartnerSource.Excel,
          createdById: actor.user.id,
          updatedById: actor.user.id,
        },
      });
      // The form sends every box.
      const form = { kind: EPartnerKind.Organization, isForeign: false, taxCode: null };
      const save = (change: object): Promise<IReply> =>
        patch(`/partners/${id}`, { ...form, ...change });

      const saved = [
        await save({ address: '32 Cát Linh, Hà Nội' }),
        await save({ kind: EPartnerKind.Individual }),
        await save({ phone: '0243 123 4567' }),
      ];
      const wrong = await save({ taxCode: '123' });
      const added = await save({ taxCode: '0101234567' });
      const takenOut = await save({});

      expect(saved.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(partnerSchema.parse(saved[2]?.data)).toMatchObject({
        address: '32 Cát Linh, Hà Nội',
        kind: EPartnerKind.Organization,
        taxCode: null,
      });
      expect(wrong.code).toBe(EApiErrorCode.PartnerTaxCodeInvalid);
      expect(added.status).toBe(200);
      expect(takenOut.code).toBe(EApiErrorCode.PartnerTaxCodeRequired);
      expect(partnerSchema.parse((await get(`/partners/${id}`)).data).taxCode).toBe('0101234567');
    });

    // P0-T06.8: "Số giấy tờ", table 4.2 field 16.
    it('keeps the ID number of an individual only', async () => {
      const person = await createPartner({
        code: 'KH0001',
        name: 'Nguyễn Văn Bình',
        kind: EPartnerKind.Individual,
        identityNo: 'c1234567',
      });
      const company = await createPartner({
        code: 'NCC0001',
        name: 'An Phát',
        taxCode: '0101234567',
        identityNo: '001085012345',
      });

      // The number of a person comes back masked (QT-34 a); the full one is stored.
      const stored = await app.prisma.partner.findUniqueOrThrow({
        where: { id: person.id },
        select: { identityNo: true },
      });
      const becameCompany = await patch(`/partners/${person.id}`, {
        kind: EPartnerKind.Organization,
        taxCode: '0101234567',
      });
      const companyGivenOne = await patch(`/partners/${company.id}`, {
        identityNo: '001085012345',
      });

      expect(person.identityNo).toBe('****4567');
      expect(stored).toEqual({ identityNo: 'C1234567' });
      expect(company.identityNo).toBeNull();
      expect(partnerSchema.parse(becameCompany.data).identityNo).toBeNull();
      expect(partnerSchema.parse(companyGivenOne.data).identityNo).toBeNull();
    });
  });

  describe('aliases', () => {
    const minhAn = { code: 'NCC0001', name: 'Công ty TNHH Vật tư Minh An' };

    it('adds another name to a partner once, by its "tên chuẩn hóa", and answers the name it added', async () => {
      const partner = await createPartner(minhAn);
      const addAlias = async (name: string): Promise<IPartnerWithSavedAlias> => {
        const reply = await post(`/partners/${partner.id}/aliases`, { name });
        expect(reply.status).toBe(200);
        return partnerWithSavedAliasSchema.parse(reply.data);
      };

      const added = [await addAlias('  Minh An Co. '), await addAlias('Cty Minh An')];
      // Names the partner already carries by their "tên chuẩn hóa" (QT-22 b): one of its aliases,
      // whatever the case, marks and legal-form words, and its own name.
      const carried = [
        await addAlias('cty   MINH an'),
        await addAlias('Công ty Minh Ân'),
        await addAlias('TNHH'),
        await addAlias('CÔNG TY TNHH VẬT TƯ MINH AN'),
      ];

      expect(added.map(({ savedAlias }) => savedAlias)).toEqual(['Minh An Co.', 'Cty Minh An']);
      expect(carried.map(({ savedAlias }) => savedAlias)).toEqual(carried.map(() => null));
      expect(carried.at(-1)?.aliases).toEqual(['Cty Minh An', 'Minh An Co.']);
      expect(partnerSchema.parse((await get(`/partners/${partner.id}`)).data).aliases).toEqual([
        'Cty Minh An',
        'Minh An Co.',
      ]);
    });

    it('refuses a name for a merged or an unknown partner, and a blank name', async () => {
      const kept = await createPartner({ code: 'KH0007', name: 'An Phát' });
      const duplicate = await createPartner({ code: 'KH0012', name: 'An Phat' });
      // P0-T09 merges through the API; here the row is set by hand, to test this rule alone.
      await app.prisma.partner.update({
        where: { id: duplicate.id },
        data: { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
      });

      const merged = await post(`/partners/${duplicate.id}/aliases`, { name: 'Giấy An Phát' });
      const unknown = await post(`/partners/${randomUUID()}/aliases`, { name: 'Giấy An Phát' });
      const blank = await post(`/partners/${kept.id}/aliases`, { name: '   ' });

      expect([merged.status, merged.code]).toEqual([409, EApiErrorCode.PartnerMerged]);
      expect(unknown.status).toBe(404);
      expect([blank.status, blank.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      await expect(app.prisma.partnerAlias.count()).resolves.toBe(0);
    });

    it('keeps no name for a partner stopped since it was offered, until it is used again (QT-22 g)', async () => {
      const partner = await createPartner(minhAn);
      const setStatus = async (status: EPartnerStatus): Promise<void> => {
        expect((await patch(`/partners/${partner.id}`, { status })).status).toBe(200);
      };
      const addAlias = () => post(`/partners/${partner.id}/aliases`, { name: 'Cty Minh An' });

      await setStatus(EPartnerStatus.Inactive);
      const refused = await addAlias();
      const kept = await app.prisma.partnerAlias.count();
      await setStatus(EPartnerStatus.Active);
      const added = await addAlias();

      expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.PartnerInactive]);
      expect(kept).toBe(0);
      expect(partnerWithSavedAliasSchema.parse(added.data).savedAlias).toBe('Cty Minh An');
    });

    it('keeps one copy of a name that two requests add together', async () => {
      const partners = app.get(PartnersService);
      const context = composeSystemAuditContext(EAuditSource.User);
      const partner = await createPartner(minhAn);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const replies = await Promise.all([
          partners.addAlias(partner.id, { name: `Minh An ${round}` }, actor.user.id, context),
          partners.addAlias(partner.id, { name: `MINH AN ${round}` }, actor.user.id, context),
        ]);

        // Only one of them says it was added: the one whose spelling is kept.
        const kept = await app.prisma.partnerAlias.findFirstOrThrow({
          where: { partnerId: partner.id, name: { endsWith: ` ${round}` } },
          select: { name: true },
        });
        expect(replies.flatMap(({ savedAlias }) => savedAlias ?? [])).toEqual([kept.name]);
      }
      await expect(app.prisma.partnerAlias.count()).resolves.toBe(ROUNDS);
    });
  });
});
