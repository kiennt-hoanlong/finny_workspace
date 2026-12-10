import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  IPartner,
  IPartnerGroup,
} from '@finny/shared';
import { z } from 'zod';
import { AppException } from '../src/common/exceptions/app.exception';
import { PartnerGroupsService } from '../src/modules/partners/partner-groups.service';
import { PartnersService } from '../src/modules/partners/partners.service';
import { IActor, register } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { pageMetaSchema, partnerGroupSchema, partnerSchema } from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

describe('partner directory', () => {
  let app: ITestApp;
  let actor: IActor;

  const get = (path: string): Promise<IReply> => app.api.get(path, { token: actor.accessToken });
  const post = (path: string, body: object): Promise<IReply> =>
    app.api.post(path, { token: actor.accessToken, body });
  const patch = (path: string, body: object): Promise<IReply> =>
    app.api.patch(path, { token: actor.accessToken, body });

  const createGroup = async (code: string, name = `Nhóm ${code}`): Promise<IPartnerGroup> => {
    const reply = await post('/partner-groups', { code, name });
    expect(reply.status).toBe(201);
    return partnerGroupSchema.parse(reply.data);
  };

  const createPartner = async (body: object): Promise<IPartner> => {
    const reply = await post('/partners', body);
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  /** The codes of one page of `GET /partners`, in its order, and the total of every page. */
  const listPartners = async (query: string): Promise<{ codes: string[]; total: number }> => {
    const reply = await get(`/partners${query}`);
    expect(reply.status).toBe(200);
    return {
      codes: z
        .array(partnerSchema)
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
    actor = await register(app);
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
      expect(partnerSchema.parse((await get(`/partners/${created.id}`)).data)).toEqual(created);
    });

    it('stores codes in upper case, and blank text as none', async () => {
      const partner = await createPartner({
        code: '  kh-01 ',
        name: '  Nguyễn Văn An ',
        shortName: '   ',
        kind: EPartnerKind.Individual,
        taxCode: ' 0101234567-001 ',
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
        taxCode: '0101234567-001',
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
    });

    const someId = randomUUID();
    it.each([
      ['a code with a space', { code: 'NCC 01' }],
      ['a code with an accent', { code: 'ĐỐI-TÁC' }],
      ['a code that is too long', { code: 'N'.repeat(21) }],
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

    it('lets one of two creates with the same code through, never both', async () => {
      const partners = app.get(PartnersService);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const outcomes = await Promise.allSettled([
          partners.create({ code: `NCC${round}`, name: 'An Phát' }, actor.user.id),
          partners.create({ code: `NCC${round}`, name: 'An Phát' }, actor.user.id),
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
      await patch(`/partner-groups/${closed.id}`, { isActive: false });

      const replies = [
        await post('/partners', { code: 'NCC0001', name: 'An Phát', groupIds: [closed.id] }),
        await post('/partners', { code: 'NCC0002', name: 'An Phát', groupIds: [randomUUID()] }),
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

    it('finds partners by short name and alias, and filters our companies and the source', async () => {
      const mindra = await app.prisma.company.create({
        data: { code: 'MINDRA', name: 'Công ty Mindra' },
      });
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
      await patch(`/partner-groups/${vpp.id}`, { isActive: false });
      await patch(`/partner-groups/${cu.id}`, { isActive: false });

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
    it('marks a partner as one of our companies, one partner per company', async () => {
      const mindra = await app.prisma.company.create({
        data: { code: 'MINDRA', name: 'Công ty Mindra' },
      });

      const internal = await createPartner({
        code: 'NB-MINDRA',
        name: 'Mindra',
        internalCompanyId: mindra.id,
      });
      const second = await post('/partners', {
        code: 'NB-MINDRA-2',
        name: 'Mindra 2',
        internalCompanyId: mindra.id,
      });
      const unknown = await post('/partners', {
        code: 'NB-X',
        name: 'Không rõ',
        internalCompanyId: randomUUID(),
      });

      expect(internal.internalCompany).toEqual({
        id: mindra.id,
        code: 'MINDRA',
        name: 'Công ty Mindra',
      });
      expect([second.status, second.code]).toEqual([409, EApiErrorCode.PartnerCompanyTaken]);
      expect([unknown.status, unknown.code]).toEqual([400, EApiErrorCode.BadRequest]);

      // The company goes to another partner only once the first one lets it go.
      const other = await createPartner({ code: 'NB-MINDRA-2', name: 'Mindra 2' });
      const taken = await patch(`/partners/${other.id}`, { internalCompanyId: mindra.id });
      await patch(`/partners/${internal.id}`, { internalCompanyId: null });
      const moved = await patch(`/partners/${other.id}`, { internalCompanyId: mindra.id });

      expect(taken.code).toBe(EApiErrorCode.PartnerCompanyTaken);
      expect(partnerSchema.parse(moved.data).internalCompany?.code).toBe('MINDRA');
    });
  });

  describe('aliases', () => {
    const minhAn = { code: 'NCC0001', name: 'Công ty TNHH Vật tư Minh An' };

    it('adds another name to a partner once, case and spaces ignored', async () => {
      const partner = await createPartner(minhAn);
      const addAlias = async (name: string): Promise<IPartner> => {
        const reply = await post(`/partners/${partner.id}/aliases`, { name });
        expect(reply.status).toBe(200);
        return partnerSchema.parse(reply.data);
      };

      await addAlias('  Minh An Co. ');
      await addAlias('Cty Minh An');
      // Names the partner already carries: one of its aliases, and its own name.
      await addAlias('cty   MINH an');
      const last = await addAlias('CÔNG TY TNHH VẬT TƯ MINH AN');

      expect(last.aliases).toEqual(['Cty Minh An', 'Minh An Co.']);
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

    it('keeps one copy of a name that two requests add together', async () => {
      const partners = app.get(PartnersService);
      const partner = await createPartner(minhAn);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const outcomes = await Promise.allSettled([
          partners.addAlias(partner.id, { name: `Minh An ${round}` }, actor.user.id),
          partners.addAlias(partner.id, { name: `MINH AN ${round}` }, actor.user.id),
        ]);

        expect(outcomes.map((outcome) => outcome.status)).toEqual(['fulfilled', 'fulfilled']);
      }
      await expect(app.prisma.partnerAlias.count()).resolves.toBe(ROUNDS);
    });
  });

  describe('partner groups', () => {
    it('creates, finds and changes groups, and takes each code once', async () => {
      const vpp = await createGroup(' vpp ', ' Văn phòng phẩm ');
      await createGroup('DAILY', 'Đại lý');

      const again = await post('/partner-groups', { code: 'VPP', name: 'Nhóm khác' });
      const changed = await patch(`/partner-groups/${vpp.id}`, {
        code: 'VPP-HN',
        name: 'Văn phòng phẩm Hà Nội',
        isActive: false,
      });
      const taken = await patch(`/partner-groups/${vpp.id}`, { code: 'daily' });
      const nulled = await patch(`/partner-groups/${vpp.id}`, { name: null });

      expect(vpp).toMatchObject({
        code: 'VPP',
        name: 'Văn phòng phẩm',
        isActive: true,
        partnerCount: 0,
      });
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.PartnerGroupCodeTaken]);
      expect(partnerGroupSchema.parse(changed.data)).toMatchObject({
        code: 'VPP-HN',
        name: 'Văn phòng phẩm Hà Nội',
        isActive: false,
      });
      expect(taken.code).toBe(EApiErrorCode.PartnerGroupCodeTaken);
      expect(nulled.code).toBe(EApiErrorCode.ValidationFailed);
      expect((await patch(`/partner-groups/${randomUUID()}`, { name: 'X' })).status).toBe(404);
      const codes = async (query: string): Promise<string[]> =>
        (await listGroups(query)).map(({ code }) => code);
      await expect(codes('')).resolves.toEqual(['DAILY', 'VPP-HN']);
      await expect(codes('?isActive=true')).resolves.toEqual(['DAILY']);
      await expect(codes('?q=vpp')).resolves.toEqual(['VPP-HN']);
      await expect(codes(`?q=${encodeURIComponent('lý')}`)).resolves.toEqual(['DAILY']);
    });

    it('lets one of two creates with the same code through, never both', async () => {
      const groups = app.get(PartnerGroupsService);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const outcomes = await Promise.allSettled([
          groups.create({ code: `G${round}`, name: 'Nhóm' }),
          groups.create({ code: `G${round}`, name: 'Nhóm' }),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
        const refused = outcomes.find((outcome) => outcome.status === 'rejected');
        expect((refused?.reason as AppException).code).toBe(EApiErrorCode.PartnerGroupCodeTaken);
      }
      await expect(app.prisma.partnerGroup.count()).resolves.toBe(ROUNDS);
    });
  });
});
