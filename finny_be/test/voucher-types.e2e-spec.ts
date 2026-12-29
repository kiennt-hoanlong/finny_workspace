import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  ENumberingIssue,
  EPermissionAction,
  ERetentionPeriod,
  SYSTEM_VOUCHER_TYPE_CODE,
} from '@finny/shared';
import { CompanyRole, OutboxStatus, VoucherType } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../src/common/rules/calendar';
import { toDateColumn } from '../src/database/date-column';
import {
  allow,
  createCompany,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
} from './support/journal-books';
import { generalJournalLineSchema } from './support/journal-read-schemas';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.180';
/** Voucher types survive the reset of the database: this file's start with it. */
const OWN = 'ZV';
const { Fin02 } = EAuditModule;
const { View, Update, Delete } = EPermissionAction;

const ruleSchema = z.strictObject({
  id: z.uuid(),
  company: z.strictObject({ id: z.uuid(), name: z.string() }).nullable(),
  attachmentRequired: z.boolean(),
  note: z.string().nullable(),
  requiredSince: z.iso.date().nullable(),
  updatedAt: z.iso.datetime(),
});

const typeSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  defaultPrefix: z.string().nullable(),
  suggestedPattern: z.string(),
  suggestedSeqLength: z.number().int(),
  defaultResetCycle: z.string(),
  moduleCode: z.string().nullable(),
  tt99FormNo: z.string().nullable(),
  isCustomForm: z.boolean(),
  retention: z.enum(ERetentionPeriod),
  isDirectPosting: z.boolean(),
  isSystem: z.boolean(),
  status: z.string(),
  attachmentRequired: z.boolean(),
  isUsed: z.boolean(),
  hasDocuments: z.boolean(),
  updatedAt: z.iso.datetime(),
});

const detailSchema = typeSchema.extend({ attachmentRules: z.array(ruleSchema) });

type TTypeBody = Record<string, unknown>;

const bodyOf = (overrides: TTypeBody = {}): TTypeBody => ({
  code: `${OWN}GBN`,
  name: 'Giấy báo nợ',
  defaultPrefix: 'GBN',
  moduleCode: null,
  tt99FormNo: null,
  isCustomForm: false,
  retention: ERetentionPeriod.TenYears,
  isDirectPosting: true,
  defaultResetCycle: 'YEARLY',
  suggestedPattern: null,
  suggestedSeqLength: null,
  ...overrides,
});

/** The body of an edit that changes nothing but `overrides`. */
const bodyFrom = (type: z.infer<typeof typeSchema>, overrides: TTypeBody = {}): TTypeBody => ({
  code: type.code,
  name: type.name,
  defaultPrefix: type.defaultPrefix,
  moduleCode: type.moduleCode,
  tt99FormNo: type.tt99FormNo,
  isCustomForm: type.isCustomForm,
  retention: type.retention,
  isDirectPosting: type.isDirectPosting,
  defaultResetCycle: type.defaultResetCycle,
  suggestedPattern: type.suggestedPattern,
  suggestedSeqLength: type.suggestedSeqLength,
  ...overrides,
});

const RETENTION_NOTICE = 'CONTROL_VOUCHER_RETENTION_CHANGED';

/**
 * FIN-02 UC 4.10, sequence 19: "Loại chứng từ" and their attachment rules. The catalogue is shared
 * by the group; the writes need the FIN-02 cell at the working company.
 */
describe('FIN-02 UC 4.10: voucher types (e2e)', () => {
  let app: ITestApp;

  /** What a write sends of the record as whoever reads it now has it. */
  const version = async (table: 'voucherType' | 'voucherAttachmentRule', id: string) => ({
    expectedUpdatedAt: await versionOf(app, table, id),
  });
  const query = (sent: { expectedUpdatedAt: string }) => new URLSearchParams(sent).toString();

  const voucherTypes = (session: ISession) => ({
    list: (query = ''): Promise<IReply> =>
      app.api.get(`/voucher-types${query}`, { token: session.token }),
    read: (id: string): Promise<IReply> => app.api.get(`/voucher-types/${id}`, session),
    create: (body: TTypeBody): Promise<IReply> =>
      app.api.post('/voucher-types', { ...session, ip: IP, body }),
    update: async (id: string, body: TTypeBody): Promise<IReply> =>
      app.api.patch(`/voucher-types/${id}`, {
        ...session,
        ip: IP,
        body: { ...body, ...(await version('voucherType', id)) },
      }),
    deactivate: async (id: string): Promise<IReply> =>
      app.api.post(`/voucher-types/${id}/deactivate`, {
        ...session,
        ip: IP,
        body: await version('voucherType', id),
      }),
    reactivate: async (id: string): Promise<IReply> =>
      app.api.post(`/voucher-types/${id}/reactivate`, {
        ...session,
        ip: IP,
        body: await version('voucherType', id),
      }),
    remove: async (id: string): Promise<IReply> =>
      app.api.delete(`/voucher-types/${id}?${query(await version('voucherType', id))}`, {
        ...session,
        ip: IP,
      }),
    addRule: (id: string, body: object): Promise<IReply> =>
      app.api.post(`/voucher-types/${id}/attachment-rules`, { ...session, ip: IP, body }),
    editRule: async (id: string, ruleId: string, body: object): Promise<IReply> =>
      app.api.patch(`/voucher-types/${id}/attachment-rules/${ruleId}`, {
        ...session,
        ip: IP,
        body: { ...body, ...(await version('voucherAttachmentRule', ruleId)) },
      }),
    removeRule: async (id: string, ruleId: string): Promise<IReply> =>
      app.api.delete(
        `/voucher-types/${id}/attachment-rules/${ruleId}?${query(await version('voucherAttachmentRule', ruleId))}`,
        { ...session, ip: IP },
      ),
  });

  const auditCount = (objectType: EAuditObjectType, objectId: string, action: EAuditAction) =>
    app.prisma.auditLog.count({ where: { objectType, objectId, action } });

  // Insensitive: a test saves a code of this file in lower case.
  const dropOwnTypes = () =>
    app.prisma.voucherType.deleteMany({
      where: { code: { startsWith: OWN, mode: 'insensitive' } },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await dropOwnTypes();
    await app.close();
  });

  describe('the catalogue', () => {
    let group: IGroup;
    /** Kế toán trưởng at Hoàn Long and Mindra, holding every FIN-02 cell of the default matrix. */
    let ktt: ISession;
    let api: ReturnType<typeof voucherTypes>;
    let pkt: VoucherType;

    const created = async (overrides: TTypeBody = {}) => {
      const reply = await api.create(bodyOf(overrides));
      expect(reply.status).toBe(201);
      return detailSchema.parse(reply.data);
    };

    beforeEach(async () => {
      await resetDatabase(app.prisma);
      await dropOwnTypes();
      group = await setUpGroup(app);
      ktt = await openSession(app, group.people.chiefAccountant.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });
      api = voucherTypes(ktt);
      pkt = await app.prisma.voucherType.findUniqueOrThrow({
        where: { code: SYSTEM_VOUCHER_TYPE_CODE },
      });
    });

    afterEach(async () => {
      // Phiếu kế toán is loaded by a migration and outlives this file.
      await app.prisma.voucherType.update({
        where: { id: pkt.id },
        data: {
          name: pkt.name,
          retention: pkt.retention,
          status: pkt.status,
          isCustomForm: pkt.isCustomForm,
        },
      });
      await waitFor(
        async () =>
          (await app.prisma.notificationOutbox.count({
            where: { status: OutboxStatus.PENDING },
          })) === 0,
      );
    });

    it('H02, H03 saves a type with the default numbering and its shared rule, and logs it', async () => {
      const type = await created();

      expect(type).toMatchObject({
        code: `${OWN}GBN`,
        status: 'ACTIVE',
        suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
        suggestedSeqLength: 5,
        defaultResetCycle: 'YEARLY',
        attachmentRequired: true,
        isUsed: false,
        hasDocuments: false,
      });
      expect(type.attachmentRules).toEqual([
        {
          id: type.attachmentRules[0]?.id,
          company: null,
          attachmentRequired: true,
          note: null,
          requiredSince: null,
          updatedAt: type.attachmentRules[0]?.updatedAt,
        },
      ]);
      expect(await auditCount(EAuditObjectType.VoucherType, type.id, EAuditAction.Create)).toBe(1);
    });

    it('H08 Phiếu kế toán is loaded with its shared rule (QT-76)', async () => {
      const reply = await api.read(pkt.id);

      expect(detailSchema.parse(reply.data)).toMatchObject({
        code: 'PKT',
        name: 'Phiếu kế toán',
        moduleCode: 'FIN-13',
        isCustomForm: true,
        tt99FormNo: null,
        retention: ERetentionPeriod.TenYears,
        isDirectPosting: true,
        isSystem: true,
        status: 'ACTIVE',
        attachmentRules: [{ company: null, attachmentRequired: true }],
      });
    });

    it.each([
      ['PT', 'Phiếu thu', '01-TT'],
      ['PC', 'Phiếu chi', '02-TT'],
      ['HDM', 'Hóa đơn mua', null],
      ['HDB', 'Hóa đơn bán', null],
      ['PCT', 'Phiếu chuyển tiền', null],
    ])('Bảng 4.10c loads %s with its shared rule', async (code, name, tt99FormNo) => {
      const { id } = await app.prisma.voucherType.findUniqueOrThrow({
        where: { code },
        select: { id: true },
      });

      expect(detailSchema.parse((await api.read(id)).data)).toMatchObject({
        name,
        tt99FormNo,
        defaultPrefix: code,
        suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
        suggestedSeqLength: 5,
        defaultResetCycle: 'YEARLY',
        moduleCode: null,
        isCustomForm: false,
        retention: ERetentionPeriod.TenYears,
        isDirectPosting: true,
        isSystem: false,
        status: 'ACTIVE',
        attachmentRules: [{ company: null, attachmentRequired: true }],
      });
    });

    it('H01, E03, R16 lists by code, filters by module and status, finds marks aside', async () => {
      await created({ code: `${OWN}PC`, name: 'Phiếu chi', defaultPrefix: 'PC' });
      const stopped = await created({ code: `${OWN}PT`, name: 'Phiếu thu', defaultPrefix: 'PT' });
      await api.deactivate(stopped.id);
      const codesOf = async (query: string) =>
        z
          .array(typeSchema)
          .parse((await api.list(query)).data)
          .map(({ code }) => code)
          .filter((code) => code.startsWith(OWN) || code === 'PKT');

      expect(await codesOf('')).toEqual(['PKT', `${OWN}PC`]);
      expect(await codesOf('?moduleCode=FIN-13')).toEqual(['PKT']);
      expect(await codesOf('?status=INACTIVE')).toEqual([`${OWN}PT`]);
      expect(await codesOf('?status=ALL')).toEqual(['PKT', `${OWN}PC`, `${OWN}PT`]);
      expect(await codesOf(`?status=ALL&search=${encodeURIComponent('phieu chi')}`)).toEqual([
        `${OWN}PC`,
      ]);
      expect(await codesOf(`?status=ALL&search=${encodeURIComponent('PHIẾU')}`)).toEqual([
        'PKT',
        `${OWN}PC`,
        `${OWN}PT`,
      ]);
      expect(await codesOf(`?search=${encodeURIComponent('khong co loai nay')}`)).toEqual([]);
      expect((await api.list('?moduleCode=FIN-99')).status).toBe(400);
    });

    it('E14 two saves of one code at once keep one type and one shared rule (QT-43 a)', async () => {
      const replies = await Promise.all([
        api.create(bodyOf({ code: `${OWN}BBG` })),
        api.create(bodyOf({ code: `${OWN}BBG` })),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.VoucherTypeCodeTaken,
      );
      const types = await app.prisma.voucherType.findMany({
        where: { code: `${OWN}BBG` },
        select: { _count: { select: { attachmentRules: true } } },
      });
      expect(types.map(({ _count: count }) => count.attachmentRules)).toEqual([1]);
    });

    it('R01 a code taken in another case is refused (3a)', async () => {
      await created({ code: `${OWN}PC` });

      const reply = await api.create(bodyOf({ code: ` ${OWN.toLowerCase()}pc ` }));

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.VoucherTypeCodeTaken]);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual([`${OWN.toLowerCase()}pc`]);
    });

    it('E14 a create and an edit to one code in another case at once keep one (QT-43 a)', async () => {
      const other = await created({ code: `${OWN}YY` });

      const replies = await Promise.all([
        api.create(bodyOf({ code: `${OWN}ZZ` })),
        api.update(other.id, bodyFrom(other, { code: `${OWN.toLowerCase()}zz` })),
      ]);

      const refused = replies.filter(({ status }) => status === 409);
      expect(refused.map(({ code }) => code)).toEqual([EApiErrorCode.VoucherTypeCodeTaken]);
      expect(replies.filter(({ status }) => status === 200 || status === 201)).toHaveLength(1);
      expect(
        await app.prisma.voucherType.count({
          where: { code: { equals: `${OWN}ZZ`, mode: 'insensitive' } },
        }),
      ).toBe(1);
    });

    it('R03, R05, R09, R11, R15 refuses with the code of each branch', async () => {
      const refusal = async (overrides: TTypeBody) => {
        const reply = await api.create(bodyOf(overrides));
        const { code, mentions } = mentionsSchema.parse(reply.body);
        return [reply.status, { code, mentions }];
      };

      expect(await refusal({ name: '   ' })).toEqual([
        400,
        expect.objectContaining({ code: EApiErrorCode.VoucherTypeNameRequired }),
      ]);
      expect(await refusal({ retention: null })).toEqual([
        400,
        expect.objectContaining({ code: EApiErrorCode.VoucherTypeRetentionRequired }),
      ]);
      expect(await refusal({ retention: ERetentionPeriod.FiveYears })).toEqual([
        400,
        { code: EApiErrorCode.VoucherTypeRetentionTooShort, mentions: ['Giấy báo nợ'] },
      ]);
      expect(await refusal({ suggestedPattern: '{PREFIX}{YYYY}' })).toEqual([
        400,
        expect.objectContaining({
          code: EApiErrorCode.VoucherTypeNumberingInvalid,
          mentions: [ENumberingIssue.SequenceMissing],
        }),
      ]);
      expect(await refusal({ suggestedSeqLength: 11 })).toEqual([
        400,
        expect.objectContaining({ mentions: [ENumberingIssue.LengthOutOfRange] }),
      ]);
      // A pattern that is not built of the parts is a malformed request.
      expect((await api.create(bodyOf({ suggestedPattern: 'PC-<năm>' }))).code).toBe(
        EApiErrorCode.ValidationFailed,
      );
      expect(await app.prisma.voucherType.count({ where: { code: { startsWith: OWN } } })).toBe(0);
    });

    it('R53 a code with other characters is refused, and nothing is saved', async () => {
      const type = await created();
      for (const code of [`${OWN}PHIẾU`, `${OWN} 01`, `${OWN}/01`]) {
        expect((await api.create(bodyOf({ code }))).status).toBe(400);
      }
      expect((await api.update(type.id, bodyFrom(type, { code: `${OWN}PHIẾU` }))).status).toBe(400);

      const own = await app.prisma.voucherType.findMany({
        where: { code: { startsWith: OWN, mode: 'insensitive' } },
        select: { code: true },
      });
      expect(own).toEqual([{ code: type.code }]);
    });

    it('E40 a type already holding such a code is not saved with it', async () => {
      const type = await created();
      const code = `${OWN}PHIẾU-X`;
      await app.prisma.voucherType.update({ where: { id: type.id }, data: { code } });

      const reply = await api.update(type.id, bodyFrom({ ...type, code }, { name: 'Tên khác' }));

      expect(reply.status).toBe(400);
      expect(
        await app.prisma.voucherType.findUniqueOrThrow({
          where: { id: type.id },
          select: { code: true, name: true },
        }),
      ).toEqual({ code, name: type.name });
    });

    it('H05, E06, E07 warns of the companies without a regulation on vouchers (3b)', async () => {
      const other = await createCompany(app, { name: 'Công ty X' });
      await createCompany(app, { name: 'Công ty Y', status: ECompanyStatus.Inactive });
      const custom = bodyOf({ isCustomForm: true });

      const warned = await api.create(custom);
      const savedAnyway = await api.create({ ...custom, acknowledgeMissingRegulation: true });

      expect([warned.status, mentionsSchema.parse(warned.body)]).toEqual([
        409,
        expect.objectContaining({
          code: EApiErrorCode.VoucherTypeRegulationMissing,
          mentions: ['1', group.hoanLong.name, group.mindra.name],
        }),
      ]);
      expect(savedAnyway.status).toBe(201);
      const { id } = detailSchema.parse(savedAnyway.data);
      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectType: EAuditObjectType.VoucherType, objectId: id },
      });
      expect(line.after).toMatchObject({ savedWithoutRegulation: true });

      // E07: every active company has one; the inactive one does not count.
      await app.prisma.accountingRegulation.createMany({
        data: [group.hoanLong.id, group.mindra.id, other.id].map((companyId) => ({
          companyId,
          documentNo: '01/2027/QC',
          issuedOn: toDateColumn('2026-12-01'),
          appliesFrom: toDateColumn('2026-12-01'),
          topic: 'VOUCHER',
          content: 'Mẫu chứng từ tự thiết kế',
        })),
      });
      expect((await api.create(bodyOf({ code: `${OWN}TK`, isCustomForm: true }))).status).toBe(201);
    });

    it('E08 a type already custom saves without the warning; "Khai báo quy chế" is not logged as Vẫn lưu', async () => {
      const declared = await api.create(
        bodyOf({
          isCustomForm: true,
          acknowledgeMissingRegulation: true,
          isDeclaringRegulation: true,
        }),
      );
      const type = detailSchema.parse(declared.data);

      const renamed = await api.update(type.id, bodyFrom(type, { name: 'Giấy báo nợ ngân hàng' }));

      expect(renamed.status).toBe(200);
      const creation = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectId: type.id, action: EAuditAction.Create },
      });
      expect(creation.after).not.toHaveProperty('savedWithoutRegulation');
    });

    it('H07, E05 a new retention is told to the CEO of every active company (Bảng 3.1 dòng 25)', async () => {
      const type = await created({ isDirectPosting: false });

      const reply = await api.update(
        type.id,
        bodyFrom(type, { retention: ERetentionPeriod.FiveYears }),
      );

      expect(reply.status).toBe(200);
      const notices = await app.prisma.notificationOutbox.findMany({
        where: { kind: RETENTION_NOTICE },
      });
      expect(new Set(notices.flatMap(({ recipientUserIds }) => recipientUserIds))).toEqual(
        new Set([group.people.ceoHoanLong.id, group.people.directorMindra.id]),
      );
      await waitFor(() => app.outbox.length >= 2);
      expect(app.outbox.map(({ text }) => text)).toContainEqual(
        expect.stringContaining('vừa đổi thời hạn lưu trữ của loại chứng từ Giấy báo nợ lúc'),
      );
    });

    it('E18 a mail server that refuses does not undo the new retention', async () => {
      const type = await created();
      app.refusedAddresses.add(group.people.ceoHoanLong.email);

      const reply = await api.update(
        type.id,
        bodyFrom(type, { retention: ERetentionPeriod.Permanent }),
      );

      expect(reply.status).toBe(200);
      expect(detailSchema.parse(reply.data).retention).toBe(ERetentionPeriod.Permanent);
      await waitFor(
        async () =>
          (await app.prisma.notificationOutbox.count({
            where: {
              kind: RETENTION_NOTICE,
              status: OutboxStatus.FAILED,
              recipientUserIds: { has: group.people.ceoHoanLong.id },
            },
          })) === 1,
      );
      app.refusedAddresses.clear();
    });

    it('E09, R21, R22 Phiếu kế toán keeps its code and custom form, never stops or goes', async () => {
      const current = detailSchema.parse((await api.read(pkt.id)).data);

      const longer = await api.update(pkt.id, bodyFrom(current, { retention: 'PERMANENT' }));
      const unlocked = await api.update(pkt.id, bodyFrom(current, { isCustomForm: false }));
      const renamed = await api.update(pkt.id, bodyFrom(current, { code: 'PKT2' }));
      const stopped = await api.deactivate(pkt.id);
      const removed = await api.remove(pkt.id);

      expect(longer.status).toBe(200);
      expect(mentionsSchema.parse(unlocked.body)).toMatchObject({
        code: EApiErrorCode.VoucherTypeFieldLocked,
        mentions: ['isCustomForm'],
      });
      expect(mentionsSchema.parse(renamed.body).mentions).toEqual(['code']);
      expect([stopped.code, removed.code]).toEqual([
        EApiErrorCode.VoucherTypeSystem,
        EApiErrorCode.VoucherTypeSystem,
      ]);
      expect(
        await app.prisma.voucherType.findUniqueOrThrow({ where: { id: pkt.id } }),
      ).toMatchObject({ code: 'PKT', isCustomForm: true, status: 'ACTIVE' });
    });

    it('E13 two people stopping it at once change the status once and log once', async () => {
      const type = await created();
      await allow(app, CompanyRole.MANAGER, [[Fin02, Delete]]);
      const other = await openSession(app, group.people.salesHead.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });

      const replies = await Promise.all([
        api.deactivate(type.id),
        voucherTypes(other).deactivate(type.id),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(
        mentionsSchema.parse(replies.find(({ status }) => status === 409)?.body),
      ).toMatchObject({
        code: EApiErrorCode.VoucherTypeStatusChanged,
        mentions: [`${OWN}GBN`, 'INACTIVE'],
      });
      expect(await auditCount(EAuditObjectType.VoucherType, type.id, EAuditAction.Update)).toBe(1);
    });

    it('H12, H14 stops, restarts, and deletes an unused type with its rules', async () => {
      const type = await created();
      const own = await api.addRule(type.id, {
        companyId: group.hoanLong.id,
        attachmentRequired: false,
        note: null,
      });
      expect(own.status).toBe(201);

      const stopped = await api.deactivate(type.id);
      const restarted = await api.reactivate(type.id);
      const removed = await api.remove(type.id);

      expect(typeSchema.parse(stopped.data).status).toBe('INACTIVE');
      expect(typeSchema.parse(restarted.data).status).toBe('ACTIVE');
      expect(removed.status).toBe(204);
      expect(await app.prisma.voucherType.count({ where: { id: type.id } })).toBe(0);
      expect(
        await app.prisma.voucherAttachmentRule.count({ where: { voucherTypeId: type.id } }),
      ).toBe(0);
      expect(await auditCount(EAuditObjectType.VoucherType, type.id, EAuditAction.Delete)).toBe(1);
    });

    it('R20 a type a numbering rule points at is used: its code is locked and it stays', async () => {
      const type = await created();
      await app.prisma.numberingRule.create({
        data: {
          companyId: group.hoanLong.id,
          voucherTypeId: type.id,
          prefix: 'GBN',
          pattern: '{PREFIX}-{YYYY}-{SEQ}',
          seqLength: 5,
          resetCycle: 'YEARLY',
          effectiveFrom: toDateColumn('2027-01-01'),
        },
      });

      const removed = await api.remove(type.id);
      const recoded = await api.update(type.id, bodyFrom(type, { code: `${OWN}GBN2` }));

      expect([removed.status, removed.code]).toEqual([409, EApiErrorCode.VoucherTypeInUse]);
      expect(recoded.code).toBe(EApiErrorCode.VoucherTypeFieldLocked);
      expect(detailSchema.parse((await api.read(type.id)).data).isUsed).toBe(true);
    });

    it('H09, H10, H15 edits the shared rule, adds and removes a company rule (QT-46)', async () => {
      const type = await created();
      const shared = type.attachmentRules[0]?.id ?? '';
      const today = calendarDateOf(new Date());

      const off = await api.editRule(type.id, shared, {
        attachmentRequired: false,
        note: 'Lưu bản giấy',
      });
      const own = await api.addRule(type.id, {
        companyId: group.hoanLong.id,
        attachmentRequired: true,
        note: null,
      });
      const ownRule = ruleSchema.parse(own.data);
      const detail = detailSchema.parse((await api.read(type.id)).data);
      const removed = await api.removeRule(type.id, ownRule.id);
      const sharedRemoved = await api.removeRule(type.id, shared);

      expect(ruleSchema.parse(off.data)).toMatchObject({
        attachmentRequired: false,
        note: 'Lưu bản giấy',
        requiredSince: null,
      });
      expect(ownRule).toMatchObject({
        company: { id: group.hoanLong.id, name: group.hoanLong.name },
        attachmentRequired: true,
        requiredSince: today,
      });
      expect(detail.attachmentRules.map(({ company }) => company?.id ?? null)).toEqual([
        null,
        group.hoanLong.id,
      ]);
      expect(removed.status).toBe(204);
      expect(sharedRemoved.status).toBe(409);
      expect(
        await app.prisma.voucherAttachmentRule.count({ where: { voucherTypeId: type.id } }),
      ).toBe(1);
      expect(
        await app.prisma.auditLog.count({
          where: { objectType: EAuditObjectType.VoucherAttachmentRule },
        }),
      ).toBe(4);
    });

    it('QT-46 e: turning the rule on dates it today; it stays while on', async () => {
      const type = await created();
      const shared = type.attachmentRules[0]?.id ?? '';

      await api.editRule(type.id, shared, { attachmentRequired: false, note: null });
      const on = ruleSchema.parse(
        (await api.editRule(type.id, shared, { attachmentRequired: true, note: null })).data,
      );
      await app.prisma.voucherAttachmentRule.update({
        where: { id: shared },
        data: { requiredSince: toDateColumn('2026-01-01') },
      });
      const noted = ruleSchema.parse(
        (await api.editRule(type.id, shared, { attachmentRequired: true, note: 'Bản chụp' })).data,
      );

      expect(on.requiredSince).toBe(calendarDateOf(new Date()));
      expect(noted.requiredSince).toBe('2026-01-01');
    });

    it('E17, R18 two rules of one company at once keep one (5a)', async () => {
      const type = await created();
      const add = () =>
        api.addRule(type.id, {
          companyId: group.hoanLong.id,
          attachmentRequired: true,
          note: null,
        });

      const replies = await Promise.all([add(), add()]);
      const again = await add();

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(mentionsSchema.parse(again.body)).toMatchObject({
        code: EApiErrorCode.VoucherAttachmentRuleTaken,
        mentions: [group.hoanLong.name, 'Giấy báo nợ'],
      });
      expect(
        await app.prisma.voucherAttachmentRule.count({
          where: { voucherTypeId: type.id, companyId: group.hoanLong.id },
        }),
      ).toBe(1);
    });

    it('a rule for a company that does not exist is not found', async () => {
      const type = await created();

      const reply = await api.addRule(type.id, {
        companyId: '00000000-0000-4000-8000-000000000000',
        attachmentRequired: true,
        note: null,
      });

      expect(reply.status).toBe(404);
    });

    it('R07 someone with View only reads the catalogue, every write is refused and logged', async () => {
      await allow(app, CompanyRole.MANAGER, [[Fin02, View]]);
      const viewer = await openSession(app, group.people.salesHead.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });
      const type = await created();
      const asViewer = voucherTypes(viewer);

      expect((await asViewer.list()).status).toBe(200);
      expect((await asViewer.create(bodyOf({ code: `${OWN}X` }))).status).toBe(403);
      expect((await asViewer.update(type.id, bodyFrom(type, { name: 'X' }))).status).toBe(403);
      expect((await asViewer.deactivate(type.id)).status).toBe(403);
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Rejected, actorId: viewer.userId },
        }),
      ).toBe(3);
    });

    it('R08 a write while the working company is inactive is refused', async () => {
      const atMindra = await openSession(app, group.people.chiefAccountant.email, {
        ip: IP,
        companyId: group.mindra.id,
      });
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const read = await voucherTypes(atMindra).list();
      const write = await voucherTypes(atMindra).create(bodyOf());

      expect(read.status).toBe(200);
      expect(write.code).toBe(EApiErrorCode.CompanyInactive);
    });
  });

  describe('with the books of FIN-13', () => {
    let catalogues: IJournalCatalogues;
    let books: IJournalBooks;
    let chief: ISession;

    beforeAll(async () => {
      catalogues = await addJournalCatalogues(app);
    });

    beforeEach(async () => {
      await resetDatabase(app.prisma);
      await dropOwnTypes();
      books = await openJournalBooks(app, catalogues);
      await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
        [Fin02, View],
        [Fin02, Update],
        [Fin02, Delete],
      ]);
      const { email } = await app.prisma.user.findUniqueOrThrow({
        where: { id: books.chiefAccountantId },
      });
      chief = await openSession(app, email, { ip: IP, companyId: books.company.id });
    });

    afterAll(async () => {
      await resetDatabase(app.prisma);
      await dropJournalCatalogues(app, catalogues);
    });

    const post = async (date: string): Promise<string> => {
      const reply = await journalApi(app.api, books.accountant).create({
        ...entryOf(books, consultingLines(books), { postingDate: date, documentDate: date }),
        post: true,
      });
      expect(reply.status).toBe(201);
      return z.looseObject({ entry: z.looseObject({ id: z.uuid() }) }).parse(reply.data).entry.id;
    };

    const readMissing = async (): Promise<string[]> => {
      const reply = await app.api.get(
        `/general-journal?periodId=${books.january.id}&missingAttachment=true`,
        { token: books.accountant.token, companyId: books.company.id },
      );
      expect(reply.status).toBe(200);
      return [
        ...new Set(
          z
            .array(generalJournalLineSchema)
            .parse(reply.data)
            .map(({ entryId }) => entryId),
        ),
      ];
    };

    const typeOfBooks = async () =>
      detailSchema.parse((await voucherTypes(chief).read(books.voucherType.id)).data);

    it('E04, R06, R20 a type with entries keeps its code and retention and is not deleted', async () => {
      await post('2027-01-12');
      const type = await typeOfBooks();
      const api = voucherTypes(chief);

      const shorter = await api.update(
        type.id,
        bodyFrom(type, { retention: ERetentionPeriod.FiveYears, isDirectPosting: false }),
      );
      const recoded = await api.update(type.id, bodyFrom(type, { code: `${type.code}1` }));
      const removed = await api.remove(type.id);

      expect(type).toMatchObject({ isUsed: true, hasDocuments: true });
      expect(mentionsSchema.parse(shorter.body)).toMatchObject({
        code: EApiErrorCode.VoucherTypeRetentionReduced,
        mentions: [type.name, ERetentionPeriod.TenYears],
      });
      expect(mentionsSchema.parse(recoded.body)).toMatchObject({
        code: EApiErrorCode.VoucherTypeFieldLocked,
        mentions: ['code'],
      });
      expect([removed.status, removed.code]).toEqual([409, EApiErrorCode.VoucherTypeInUse]);
    });

    it('H13 a stopped type is not offered for a new entry', async () => {
      const stopped = await voucherTypes(chief).deactivate(books.voucherType.id);
      const lookups = await app.api.get('/accounting/lookups', {
        token: books.accountant.token,
        companyId: books.company.id,
      });

      expect(stopped.status).toBe(200);
      const offered = z
        .looseObject({ documentTypes: z.array(z.looseObject({ id: z.string() })) })
        .parse(lookups.data)
        .documentTypes.map(({ id }) => id);
      expect(offered).not.toContain(books.voucherType.id);
    });

    it('QT-46 e: "Thiếu tệp" asks the file only of documents dated from the day the rule turned on', async () => {
      const before = await post('2027-01-12');
      const after = await post('2027-01-20');
      const shared = await app.prisma.voucherAttachmentRule.findFirstOrThrow({
        where: { voucherTypeId: books.voucherType.id, companyId: null },
      });
      const api = voucherTypes(chief);
      await api.editRule(books.voucherType.id, shared.id, {
        attachmentRequired: false,
        note: null,
      });
      const missingWhileOff = await readMissing();
      const on = await api.editRule(books.voucherType.id, shared.id, {
        attachmentRequired: true,
        note: null,
      });
      // As if it was turned on on 15/01/2027.
      await app.prisma.voucherAttachmentRule.update({
        where: { id: shared.id },
        data: { requiredSince: toDateColumn('2027-01-15') },
      });

      const missing = await readMissing();

      expect(missingWhileOff).toEqual([]);
      expect(ruleSchema.parse(on.data).requiredSince).toBe(calendarDateOf(new Date()));
      expect(missing).toContain(after);
      expect(missing).not.toContain(before);
    });
  });
});
