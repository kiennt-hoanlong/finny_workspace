import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerAliasSource,
  EPartnerCodeChangeStatus,
  EPartnerImportColumn,
  EPartnerImportStatus,
  IPartner,
  IPartnerCodeChange,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  partnerAliasSchema,
  partnerCodeChangeSchema,
  partnerCodeChangeSummarySchema,
  partnerImportSchema,
  partnerProvenanceSchema,
  partnerSchema,
} from './support/schemas';

const { Used, Merged } = EPartnerAliasSource;

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

describe('FIN-03 UC 4.3: the sections of the page of a partner', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;
  let viewer: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const post = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.post(path, { ...as(actor), body });

  const create = async (body: Record<string, unknown>): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody(body));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  /** "Dùng đối tác này" for a name someone typed. */
  const use = async (partner: IPartner, name: string, actor = accountant): Promise<void> => {
    expect((await post(`/partners/${partner.id}/aliases`, { name }, actor)).status).toBe(200);
  };

  const removeAlias = (partner: IPartner, name: string, actor = accountant): Promise<IReply> =>
    post(`/partners/${partner.id}/aliases/remove`, { name }, actor);

  /** Whoever has the View cell reads each section. */
  const read = async (partner: Pick<IPartner, 'id'>, section: string): Promise<unknown> => {
    const reply = await app.api.get(`/partners/${partner.id}/${section}`, as(viewer));
    expect(reply.status).toBe(200);
    return reply.data;
  };

  const aliasesOf = async (partner: IPartner) =>
    partnerAliasSchema.array().parse(await read(partner, 'aliases'));

  const removalLines = () =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.PartnerAlias, action: EAuditAction.Delete },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT], {
      name: 'Trần Kế Toán',
    });
    viewer = await registerAt(app, hoanLong, [CompanyRole.MANAGER], { name: 'Lê Trưởng Phòng' });
  });

  afterAll(() => app.close());

  describe('"Tên gọi khác" (step 5)', () => {
    it('lists the names newest first, with how, by whom and when each one came', async () => {
      const other = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT], {
        name: 'Vũ Kế Toán Trưởng',
      });
      const kept = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const merged = await create({ code: 'DT00131', name: 'Cty Minh An', phone: '0243888000' });
      await use(kept, 'Cty Thiết bị An Phú');
      await use(kept, 'Minh An VT', other);
      await use(merged, 'MA Trading');
      await use(merged, 'Minh  an vt');

      await mergeThroughSuggestion(app, kept, merged);

      const aliases = await aliasesOf(kept);
      // What the partner merged brought, at one moment, by name; a name it had already stays as is.
      expect(aliases.map(({ name, source }) => [name, source])).toEqual([
        ['Cty Minh An', Merged],
        ['MA Trading', Merged],
        ['Minh An VT', Used],
        ['Cty Thiết bị An Phú', Used],
      ]);
      expect(aliases.slice(2).map(({ createdBy }) => createdBy.name)).toEqual([
        'Vũ Kế Toán Trưởng',
        'Trần Kế Toán',
      ]);
      expect(Date.parse(aliases[0]?.createdAt ?? '')).toBeGreaterThan(
        Date.parse(aliases[2]?.createdAt ?? ''),
      );
    });

    it('takes off a name kept by "Dùng đối tác này" only, never one of a merge', async () => {
      const kept = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const merged = await create({ code: 'DT00131', name: 'Cty Minh An', phone: '0243888000' });
      await use(kept, 'Cty Thiết bị An Phú');
      await use(merged, 'MA Trading');
      await mergeThroughSuggestion(app, kept, merged);

      const refused = await removeAlias(kept, 'Cty Minh An');
      const onMerged = await removeAlias(merged, 'MA Trading');
      const removed = await removeAlias(kept, 'Cty Thiết bị An Phú');

      expect(refused.status).toBe(409);
      expect(refused.body).toMatchObject({
        code: EApiErrorCode.PartnerAliasKept,
        mentions: ['Cty Minh An'],
      });
      // The partner merged changes no more: its names went to the one kept (MSG-CHUNG-05).
      expect(onMerged.status).toBe(409);
      expect(onMerged.body).toMatchObject({
        code: EApiErrorCode.PartnerMerged,
        mentions: ['DT00131', 'DT00125'],
      });
      expect(removed.status).toBe(200);
      expect((await aliasesOf(kept)).map(({ name }) => name)).toEqual([
        'Cty Minh An',
        'MA Trading',
      ]);
      expect(await removalLines()).toHaveLength(1);
    });

    it('answers the one who took a name off as done, and tells anybody else who did (MSG-CHUNG-10)', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const namesake = await create({ code: 'NCC-01', name: 'Cty Hà An' });
      const other = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
      const name = 'Cty Thiết bị An Phú';
      await use(partner, name);

      const first = await removeAlias(partner, name);
      const again = await removeAlias(partner, name);
      const late = await removeAlias(partner, name, other);

      expect([first.status, again.status]).toEqual([200, 200]);
      expect(partnerSchema.parse(again.data).aliases).toEqual([]);
      const [line, ...others] = await removalLines();
      expect(others).toEqual([]);
      expect(late.status).toBe(409);
      expect(late.body).toMatchObject({
        code: EApiErrorCode.RecordRemoved,
        mentions: [
          EAuditObjectType.PartnerAlias,
          name,
          '',
          'Trần Kế Toán',
          ECompanyRole.Accountant,
          line?.occurredAt.toISOString(),
        ],
      });
      // However the name is written, as while the row was there.
      const rewritten = await removeAlias(partner, '  cty thiết bị   AN PHÚ ', other);
      expect(rewritten.code).toBe(EApiErrorCode.RecordRemoved);
      // The log tells of this partner alone, and never saw another name on it.
      expect((await removeAlias(namesake, name)).status).toBe(404);
      expect((await removeAlias(partner, 'Tên chưa từng có')).status).toBe(404);
    });

    it('logs one removal when two people take the same name off at the same moment', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const other = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
      for (let round = 1; round <= 5; round += 1) {
        const name = `Tên gọi khác ${round}`;
        await use(partner, name);

        const replies = await Promise.all([
          removeAlias(partner, name),
          removeAlias(partner, name, other),
        ]);

        expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(await removalLines()).toHaveLength(round);
      }
    });
  });

  describe('"Mã cũ", "Nguồn tạo" and "Yêu cầu đổi mã" (step 1)', () => {
    let chiefAccountant: ICompanyActor;
    let ceo: ICompanyActor;

    beforeEach(async () => {
      chiefAccountant = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
      ceo = await registerAt(app, hoanLong, [CompanyRole.CEO]);
    });

    const provenanceOf = async (partner: Pick<IPartner, 'id'>) =>
      partnerProvenanceSchema.parse(await read(partner, 'provenance'));

    const requestsOf = async (partner: IPartner) =>
      partnerCodeChangeSummarySchema.array().parse(await read(partner, 'code-changes'));

    const send = async (partner: IPartner, newCode: string): Promise<IPartnerCodeChange> => {
      const body = { newCode, reason: 'Gọn mã' };
      const reply = await post(`/partners/${partner.id}/code-changes`, body);
      expect(reply.status).toBe(201);
      return partnerCodeChangeSchema.parse(reply.data);
    };

    const decide = async (id: string, verb: string, body: object, actor: ICompanyActor) => {
      expect((await post(`/partner-code-changes/${id}/${verb}`, body, actor)).status).toBe(200);
    };

    const changeCode = async (partner: IPartner, newCode: string): Promise<IPartnerCodeChange> => {
      const request = await send(partner, newCode);
      const { CHIEF_ACCOUNTANT, CEO } = CompanyRole;
      await decide(request.id, 'approve', { role: CHIEF_ACCOUNTANT }, chiefAccountant);
      await decide(request.id, 'approve', { role: CEO }, ceo);
      return request;
    };

    it('gives the codes before each approved change and those of the partners merged into it', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const merged = await create({ code: 'DT00131', name: 'Cty Minh An', phone: '0243888000' });
      const mergedBefore = await create({ code: 'DT00119', name: 'Minh An cũ' });
      expect(await provenanceOf(partner)).toEqual({ importedFrom: null, oldCodes: [] });

      await mergeThroughSuggestion(app, merged, mergedBefore);
      const first = await changeCode(partner, 'NCC-07');
      const second = await changeCode(partner, 'NCC-VE');
      await decide((await send(partner, 'NCC-SAI')).id, 'withdraw', {}, accountant);
      await mergeThroughSuggestion(app, partner, merged);

      const { oldCodes } = await provenanceOf(partner);
      expect(oldCodes).toEqual([
        { code: 'NCC-07', codeChangeId: second.id, mergedPartner: null },
        { code: 'DT00125', codeChangeId: first.id, mergedPartner: null },
        // The one merged earlier points at the partner kept now (QT-13.5).
        {
          code: 'DT00119',
          codeChangeId: null,
          mergedPartner: { id: mergedBefore.id, code: 'DT00119', name: 'Minh An cũ' },
        },
        {
          code: 'DT00131',
          codeChangeId: null,
          mergedPartner: { id: merged.id, code: 'DT00131', name: 'Cty Minh An' },
        },
      ]);
    });

    /** What "Dùng đối tác này" for an Excel row with this code keeps (QT-22 b). */
    const keepRowCode = async (partner: IPartner, code: string): Promise<void> => {
      await app.prisma.partnerImportedCode.create({
        data: { code, partnerId: partner.id, createdById: accountant.user.id },
      });
    };

    const removeOldCode = (partner: IPartner, code: string, actor = accountant): Promise<IReply> =>
      post(`/partners/${partner.id}/old-codes/remove`, { code }, actor);

    const oldCodeRemovals = (partner: IPartner) =>
      app.prisma.auditLog.findMany({
        where: {
          objectId: partner.id,
          action: EAuditAction.Update,
          before: { path: ['oldCode'], string_contains: '' },
        },
      });

    it('takes off the code of an Excel row only, never one of a code change or a merge (step 7)', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const merged = await create({ code: 'DT00119', name: 'Minh An cũ' });
      await keepRowCode(partner, 'DT00131');
      await keepRowCode(merged, 'MA-119');
      await changeCode(partner, 'NCC-07');
      await mergeThroughSuggestion(app, partner, merged);

      const kept = [
        await removeOldCode(partner, 'DT00125'),
        await removeOldCode(partner, 'DT00119'),
      ];
      const onMerged = await removeOldCode(merged, 'MA-119');
      const removed = await removeOldCode(partner, ' dt00131 ');

      expect(kept.map(({ status }) => status)).toEqual([409, 409]);
      expect(kept.map(({ body }) => body)).toMatchObject(
        ['DT00125', 'DT00119'].map((code) => ({
          code: EApiErrorCode.PartnerOldCodeKept,
          mentions: [code],
        })),
      );
      expect(onMerged.status).toBe(409);
      expect(onMerged.body).toMatchObject({
        code: EApiErrorCode.PartnerMerged,
        mentions: ['DT00119', 'NCC-07'],
      });
      expect(removed.status).toBe(200);
      expect(partnerSchema.parse(removed.data).code).toBe('NCC-07');
      const codesOf = async (one: IPartner) =>
        (await provenanceOf(one)).oldCodes.map(({ code }) => code);
      expect(await codesOf(partner)).toEqual(['DT00125', 'DT00119']);
      expect(await codesOf(merged)).toEqual(['MA-119']);
    });

    it('answers the one who took a code off as done, and tells anybody else who did (MSG-CHUNG-10)', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const another = await create({ code: 'NCC-01', name: 'Cty Hà An' });
      await keepRowCode(partner, 'DT00131');

      const first = await removeOldCode(partner, 'DT00131');
      const again = await removeOldCode(partner, 'DT00131');
      const late = await removeOldCode(partner, 'DT00131', chiefAccountant);

      expect([first.status, again.status]).toEqual([200, 200]);
      expect(partnerSchema.parse(again.data).code).toBe('DT00125');
      const [line, ...others] = await oldCodeRemovals(partner);
      expect(others).toEqual([]);
      expect(line).toMatchObject({
        objectType: EAuditObjectType.Partner,
        before: { oldCode: 'DT00131' },
        after: { oldCode: null },
      });
      expect(late.status).toBe(409);
      expect(late.body).toMatchObject({
        code: EApiErrorCode.RecordRemoved,
        mentions: [
          'PARTNER_OLD_CODE',
          'DT00131',
          '',
          'Trần Kế Toán',
          ECompanyRole.Accountant,
          line?.occurredAt.toISOString(),
        ],
      });
      // The log tells of this partner alone, and never saw another code on it.
      expect((await removeOldCode(another, 'DT00131')).status).toBe(404);
      expect((await removeOldCode(partner, 'DT00132')).status).toBe(404);
      expect((await removeOldCode(partner, 'DT00125')).status).toBe(404);
      expect((await removeOldCode(partner, 'DT00131', viewer)).status).toBe(403);
    });

    it('logs one removal when two people take the same code off at the same moment', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      for (let round = 1; round <= 5; round += 1) {
        await keepRowCode(partner, `MA-${round}`);

        const replies = await Promise.all([
          removeOldCode(partner, `MA-${round}`),
          removeOldCode(partner, `MA-${round}`, chiefAccountant),
        ]);

        expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(await oldCodeRemovals(partner)).toHaveLength(round);
      }
    });

    it('lists every request of the partner, newest first, however it ended', async () => {
      const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
      const another = await create({ code: 'NCC-01', name: 'Cty Hà An' });
      expect(await requestsOf(partner)).toEqual([]);
      await send(another, 'NCC-02');
      const withdrawn = await send(partner, 'NCC-06');
      await decide(withdrawn.id, 'withdraw', {}, accountant);
      const rejected = await send(partner, 'NCC-07');
      const refusal = { role: CompanyRole.CHIEF_ACCOUNTANT, reason: 'Mã cũ đã in trên hợp đồng' };
      await decide(rejected.id, 'reject', refusal, chiefAccountant);
      const approved = await changeCode(partner, 'DT00126');
      const pending = await send(partner, 'DT00200');

      const requests = await requestsOf(partner);

      const { Pending, Approved, Rejected, Withdrawn } = EPartnerCodeChangeStatus;
      expect(
        requests.map(({ id, oldCode, newCode, status }) => [id, oldCode, newCode, status]),
      ).toEqual([
        [pending.id, 'DT00126', 'DT00200', Pending],
        [approved.id, 'DT00125', 'DT00126', Approved],
        [rejected.id, 'DT00125', 'NCC-07', Rejected],
        [withdrawn.id, 'DT00125', 'NCC-06', Withdrawn],
      ]);
      expect(requests[0]).toMatchObject({
        submittedBy: { id: accountant.user.id, name: 'Trần Kế Toán' },
        submittedAt: pending.submittedAt,
      });
    });

    it('names the import a partner came from, and none for a partner a row was linked to', async () => {
      const cells = {
        [EPartnerImportColumn.Kind]: 'Tổ chức',
        [EPartnerImportColumn.IsCustomer]: 'Có',
      };
      const existing = await create({ code: 'NCC-01', name: 'Cty Hà An' });
      const uploaded = partnerImportSchema.parse(
        (
          await post('/partner-imports', {
            fileName: 'DanhBaDoiTac-MISA.xlsx',
            rows: [
              {
                rowNumber: 2,
                cells: {
                  ...cells,
                  [EPartnerImportColumn.Code]: 'NK002',
                  [EPartnerImportColumn.Name]: 'Công ty Hàng 2',
                  [EPartnerImportColumn.TaxCode]: '0300000002',
                },
              },
            ],
          })
        ).data,
      );
      const isCompleted = async (): Promise<boolean> =>
        partnerImportSchema.parse(
          (await app.api.get(`/partner-imports/${uploaded.id}`, as(accountant))).data,
        ).status === EPartnerImportStatus.Completed;
      for (let attempt = 0; attempt < 200 && !(await isCompleted()); attempt += 1) {
        await pause(50);
      }
      const imported = await app.prisma.partner.findUniqueOrThrow({ where: { code: 'NK002' } });
      // As a sync run would, for a partner already in the directory.
      await app.prisma.partnerImportRow.create({
        data: {
          importId: uploaded.id,
          rowNumber: 3,
          cells: {},
          result: 'IMPORTED',
          checkedAt: new Date(),
          partnerId: existing.id,
        },
      });

      expect((await provenanceOf(imported)).importedFrom).toEqual({
        id: uploaded.id,
        name: 'DanhBaDoiTac-MISA.xlsx',
        createdAt: uploaded.createdAt,
      });
      expect((await provenanceOf(existing)).importedFrom).toBeNull();
    });
  });

  it('reads each section with the View cell, and of a partner that is there', async () => {
    const cashier = await registerAt(app, hoanLong, [CompanyRole.CASHIER]);
    const partner = await create({ code: 'DT00019', name: 'Cty Hà An' });
    const paths = ['aliases', 'provenance', 'code-changes'].map(
      (section) => `/partners/${partner.id}/${section}`,
    );
    for (const path of paths) {
      expect((await app.api.get(path, as(cashier))).status).toBe(403);
    }
    expect((await app.api.delete(`/partners/${partner.id}`, as(accountant))).status).toBe(204);

    for (const path of paths) {
      const reply = await app.api.get(path, as(viewer));
      expect(reply.status).toBe(404);
      expect(reply.body).toMatchObject({ mentions: ['DT00019'] });
    }
  });
});
