import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EPartnerStatus,
  EPermissionAction,
  IPartner,
  IPartnerGroup,
  IWorkingCompany,
  PARTNER_GROUP_CODE_MAX_LENGTH,
  PARTNER_GROUP_NAME_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AppException } from '../src/common/exceptions/app.exception';
import { PartnerGroupsService } from '../src/modules/partners/partner-groups.service';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { runInOrder } from './support/overlap';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import { partnerGroupSchema, partnerSchema } from './support/schemas';

const refusalSchema = z.object({ code: z.string(), mentions: z.array(z.string()).default([]) });

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

const {
  PartnerGroupCodeTaken,
  PartnerGroupHasPartners,
  PartnerGroupUnavailable,
  RecordChanged,
  RecordChangedByYou,
  RecordRemoved,
  ValidationFailed,
} = EApiErrorCode;

describe('partner groups (FIN-03 UC 4.1 step 8, QT-35)', () => {
  let app: ITestApp;
  let company: IWorkingCompany;
  let caller: ICompanyActor;
  /** Who got there first, where two people work on one group. */
  let other: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const add = (code: string, name = `Nhóm ${code}`): Promise<IReply> =>
    app.api.post('/partner-groups', { ...as(caller), body: { code, name } });

  const createGroup = async (code: string, name?: string): Promise<IPartnerGroup> => {
    const reply = await add(code, name);
    expect(reply.status).toBe(201);
    return partnerGroupSchema.parse(reply.data);
  };

  /** Sent with the version the group was read at, unless `body` names another. */
  const change = (group: IPartnerGroup, body: object, actor = caller): Promise<IReply> =>
    app.api.patch(`/partner-groups/${group.id}`, {
      ...as(actor),
      body: { expectedUpdatedAt: group.updatedAt, ...body },
    });

  const remove = ({ id, updatedAt }: IPartnerGroup, actor = caller): Promise<IReply> =>
    app.api.delete(`/partner-groups/${id}?expectedUpdatedAt=${updatedAt}`, as(actor));

  const listGroups = async (query = ''): Promise<IPartnerGroup[]> =>
    z
      .array(partnerGroupSchema)
      .parse((await app.api.get(`/partner-groups${query}`, as(caller))).data);

  const codesOf = async (query?: string): Promise<string[]> =>
    (await listGroups(query)).map(({ code }) => code);

  const addPartner = (code: string, groupIds: string[]): Promise<IReply> =>
    app.api.post('/partners', {
      ...as(caller),
      body: partnerBody({ code, name: `Đối tác ${code}`, groupIds }),
    });

  const createPartner = async (code: string, groupIds: string[]): Promise<IPartner> =>
    partnerSchema.parse((await addPartner(code, groupIds)).data);

  const changePartner = (partner: IPartner, body: object): Promise<IReply> =>
    app.api.patch(`/partners/${partner.id}`, { ...as(caller), body });

  const refusalOf = ({ status, body }: IReply) => ({ status, ...refusalSchema.parse(body) });

  /** Someone holding the row of the group: the two writes of a race wait for it, in their order. */
  const holdGroup =
    ({ id }: IPartnerGroup) =>
    (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "partner_groups" WHERE "id" = ${id} FOR UPDATE`;

  const readLines = (action: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.PartnerGroup, action },
      select: { objectId: true, companyId: true, before: true, after: true, occurredAt: true },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    company = await createCompany(app);
    caller = await registerAt(app, company, [CompanyRole.ACCOUNTANT]);
    other = await registerAt(app, company, [CompanyRole.CHIEF_ACCOUNTANT], { name: 'Trần Thị B' });
  });

  afterAll(() => app.close());

  describe('adding and editing', () => {
    it('adds and finds groups, and takes each code once whatever its case (8a)', async () => {
      const vt = await createGroup(' vt ', ' Vật tư xây dựng ');
      await createGroup('DAILY', 'Đại lý');

      const again = await add('Vt', 'Nhóm khác');

      expect(vt).toMatchObject({
        code: 'VT',
        name: 'Vật tư xây dựng',
        isActive: true,
        partnerCount: 0,
      });
      expect(refusalOf(again)).toEqual({
        status: 409,
        code: PartnerGroupCodeTaken,
        mentions: ['VT'],
      });
      await expect(codesOf()).resolves.toEqual(['DAILY', 'VT']);
      await expect(codesOf('?q=vt')).resolves.toEqual(['VT']);
      await expect(codesOf(`?q=${encodeURIComponent('lý')}`)).resolves.toEqual(['DAILY']);
    });

    it('takes a code and a name of the longest length, and not one character more (8b)', async () => {
      const code = 'V'.repeat(PARTNER_GROUP_CODE_MAX_LENGTH);
      const name = 'Đ'.repeat(PARTNER_GROUP_NAME_MAX_LENGTH);

      await expect(createGroup(code, name)).resolves.toMatchObject({ code, name });

      const refused = await Promise.all([
        add(`${code}V`),
        add('VT', `${name}Đ`),
        add('VT', '  '),
        add('V T'),
        add('VẬTTƯ'),
      ]);
      expect(refused.map(({ status, code: error }) => [status, error])).toEqual(
        refused.map(() => [400, ValidationFailed]),
      );
      expect(PARTNER_GROUP_NAME_MAX_LENGTH).toBe(255);
    });

    it('renames a group and stops it, but never changes its code (QT-35 b)', async () => {
      const group = await createGroup('VT', 'Vật tư');

      const recoded = await change(group, { code: 'VTXD' });
      const nulled = await change(group, { name: null });
      const renamed = await change(group, { name: 'Vật tư xây dựng', isActive: false });

      expect([recoded, nulled].map(({ code }) => code)).toEqual([
        ValidationFailed,
        ValidationFailed,
      ]);
      expect(partnerGroupSchema.parse(renamed.data)).toMatchObject({
        code: 'VT',
        name: 'Vật tư xây dựng',
        isActive: false,
      });
      await expect(codesOf('?isActive=true')).resolves.toEqual([]);
      const unknown = await change({ ...group, id: randomUUID() }, { name: 'X' });
      expect(unknown.status).toBe(404);
    });

    it('takes no edit and no deletion that does not say which version it was read at', async () => {
      const group = await createGroup('VT', 'Vật tư');

      const replies = [
        await change(group, { name: 'Khác', expectedUpdatedAt: undefined }),
        await app.api.delete(`/partner-groups/${group.id}`, as(caller)),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [400, ValidationFailed],
        [400, ValidationFailed],
      ]);
      await expect(listGroups()).resolves.toMatchObject([{ code: 'VT', name: 'Vật tư' }]);
    });

    it('lets one of two adds of the same code through, never both', async () => {
      const groups = app.get(PartnerGroupsService);
      const context = composeSystemAuditContext(EAuditSource.User);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const outcomes = await Promise.allSettled([
          groups.create({ code: `G${round}`, name: 'Nhóm' }, context),
          groups.create({ code: `G${round}`, name: 'Nhóm' }, context),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
        const refused = outcomes.find((outcome) => outcome.status === 'rejected');
        expect((refused?.reason as AppException).code).toBe(PartnerGroupCodeTaken);
      }
      await expect(app.prisma.partnerGroup.count()).resolves.toBe(ROUNDS);
    });
  });

  describe('deleting', () => {
    it('deletes a group no partner is in, logs it, and frees its code', async () => {
      const group = await createGroup('VT', 'Vật tư xây dựng');

      const reply = await remove(group);

      expect(reply.status).toBe(204);
      await expect(listGroups()).resolves.toEqual([]);
      const lines = await readLines(EAuditAction.Delete);
      expect(lines).toEqual([
        {
          objectId: group.id,
          companyId: null,
          before: { code: 'VT', name: 'Vật tư xây dựng', isActive: true },
          after: null,
          occurredAt: expect.any(Date) as Date,
        },
      ]);
      await createGroup('VT', 'Vật tư khác');
    });

    it('keeps a group partners are in, active or not, and says how many (8d)', async () => {
      const group = await createGroup('VT');
      const [stopped] = [
        await createPartner('DT00125', [group.id]),
        await createPartner('DT00126', [group.id]),
      ];
      await changePartner(stopped, { status: EPartnerStatus.Inactive });

      const reply = await remove(group);

      expect(refusalOf(reply)).toEqual({
        status: 409,
        code: PartnerGroupHasPartners,
        mentions: ['2'],
      });
      await expect(listGroups()).resolves.toMatchObject([{ code: 'VT', partnerCount: 2 }]);
      await expect(readLines(EAuditAction.Delete)).resolves.toEqual([]);
      const holders = await app.prisma.partner.findMany({ select: { id: true } });
      for (const { id } of holders) {
        const left = await app.api.patch(`/partners/${id}`, {
          ...as(caller),
          body: { groupIds: [] },
        });
        expect(left.status).toBe(200);
      }
      expect((await remove(group)).status).toBe(204);
    });

    it('does not count a merged partner, which nobody can take out of the group', async () => {
      const [vt, kh] = [await createGroup('VT'), await createGroup('KH')];
      const merged = await createPartner('DT00131', [vt.id, kh.id]);
      const kept = await createPartner('DT00125', []);
      await mergeThroughSuggestion(app, kept, merged);
      // QT-13.3 e: the partner kept took both groups over.
      await expect(listGroups()).resolves.toMatchObject([
        { code: 'KH', partnerCount: 1 },
        { code: 'VT', partnerCount: 1 },
      ]);
      expect((await changePartner(kept, { groupIds: [kh.id] })).status).toBe(200);

      const reply = await remove(vt);

      expect(reply.status).toBe(204);
      const read = await app.api.get(`/partners/${merged.id}`, as(caller));
      expect(partnerSchema.parse(read.data).groups.map(({ code }) => code)).toEqual(['KH']);
    });

    it('is refused when a partner is saved into the group at the same moment', async () => {
      const group = await createGroup('VT');

      const [added, removed] = await runInOrder(
        app,
        holdGroup(group),
        () => addPartner('DT00125', [group.id]),
        () => remove(group),
      );

      expect(added.status).toBe(201);
      expect(refusalOf(removed)).toEqual({
        status: 409,
        code: PartnerGroupHasPartners,
        mentions: ['1'],
      });
      await expect(listGroups()).resolves.toMatchObject([{ code: 'VT', partnerCount: 1 }]);
    });

    it('refuses the partner instead when the group goes first', async () => {
      const group = await createGroup('VT');

      const [removed, added] = await runInOrder(
        app,
        holdGroup(group),
        () => remove(group),
        () => addPartner('DT00125', [group.id]),
      );

      expect(removed.status).toBe(204);
      expect([added.status, added.code]).toEqual([400, PartnerGroupUnavailable]);
      await expect(app.prisma.partner.count()).resolves.toBe(0);
      await expect(app.prisma.partnerGroupMember.count()).resolves.toBe(0);
    });
  });

  // FIN-01 mục 6 dòng 7 and 12.
  describe('two people, or one person twice', () => {
    const NAMED = [EAuditObjectType.PartnerGroup, 'VT', ''];
    const BY_OTHER = ['Trần Thị B', ECompanyRole.ChiefAccountant];

    const lastAt = async (action: EAuditAction): Promise<string> =>
      ((await readLines(action)).at(-1)?.occurredAt ?? new Date(0)).toISOString();

    it('names who saved the group first, and saves nothing (MSG-CHUNG-02, 03)', async () => {
      const read = await createGroup('VT', 'Vật tư');
      expect((await change(read, { name: 'Vật tư xây dựng' }, other)).status).toBe(200);

      const [edited, removed] = [await change(read, { name: 'Khác' }), await remove(read)];

      const byOther = {
        status: 409,
        code: RecordChanged,
        mentions: [...NAMED, ...BY_OTHER, await lastAt(EAuditAction.Update)],
      };
      expect([refusalOf(edited), refusalOf(removed)]).toEqual([byOther, byOther]);
      await expect(listGroups()).resolves.toMatchObject([{ name: 'Vật tư xây dựng' }]);
      const own = await change(read, { name: 'Khác' }, other);
      expect(refusalOf(own)).toEqual({
        status: 409,
        code: RecordChangedByYou,
        mentions: [...NAMED, await lastAt(EAuditAction.Update)],
      });
    });

    it('takes an edit and a deletion sent twice as done the first time', async () => {
      const group = await createGroup('VT', 'Vật tư');
      const edits = [
        await change(group, { name: 'Vật tư xây dựng' }),
        await change(group, { name: 'Vật tư xây dựng' }),
      ];
      const saved = partnerGroupSchema.parse(edits[0]?.data);
      const removals = [await remove(saved), await remove(saved)];

      expect(edits.map(({ status }) => status)).toEqual([200, 200]);
      expect(removals.map(({ status }) => status)).toEqual([204, 204]);
      await expect(readLines(EAuditAction.Update)).resolves.toHaveLength(1);
      await expect(readLines(EAuditAction.Delete)).resolves.toHaveLength(1);
    });

    it('names who deleted the group (MSG-CHUNG-10)', async () => {
      const group = await createGroup('VT');
      expect((await remove(group, other)).status).toBe(204);

      const replies = [await change(group, { name: 'Khác' }), await remove(group)];

      const removed = {
        status: 409,
        code: RecordRemoved,
        mentions: [...NAMED, ...BY_OTHER, await lastAt(EAuditAction.Delete)],
      };
      expect(replies.map(refusalOf)).toEqual([removed, removed]);
      const unknown = await remove({ ...group, id: randomUUID() });
      expect(unknown.status).toBe(404);
    });

    it('names the role whose "Sửa" let the group be deleted (QT-19 d)', async () => {
      await allowPartnerDirectory(app, { [ECompanyRole.Requester]: [EPermissionAction.Update] });
      const requester = await registerAt(app, company, [CompanyRole.REQUESTER], {
        name: 'Lê Văn C',
      });
      const group = await createGroup('VT');

      expect((await remove(group, requester)).status).toBe(204);

      expect(refusalOf(await remove(group)).mentions).toEqual([
        ...NAMED,
        'Lê Văn C',
        ECompanyRole.Requester,
        await lastAt(EAuditAction.Delete),
      ]);
    });

    describe('at the same moment', () => {
      it('tells whoever comes second that the group is gone, whatever they were doing', async () => {
        for (const late of [
          (group: IPartnerGroup) => remove(group),
          (group: IPartnerGroup) => change(group, { name: 'Khác' }),
        ]) {
          const group = await createGroup('VT');

          const [removed, refused] = await runInOrder(
            app,
            holdGroup(group),
            () => remove(group, other),
            () => late(group),
          );

          expect(removed.status).toBe(204);
          expect(refusalOf(refused)).toEqual({
            status: 409,
            code: RecordRemoved,
            mentions: [...NAMED, ...BY_OTHER, await lastAt(EAuditAction.Delete)],
          });
        }
      });

      it('deletes nothing that was renamed just before', async () => {
        const group = await createGroup('VT', 'Vật tư');

        const [renamed, refused] = await runInOrder(
          app,
          holdGroup(group),
          () => change(group, { name: 'Vật tư xây dựng' }, other),
          () => remove(group),
        );

        expect(renamed.status).toBe(200);
        expect(refusalOf(refused)).toEqual({
          status: 409,
          code: RecordChanged,
          mentions: [...NAMED, ...BY_OTHER, await lastAt(EAuditAction.Update)],
        });
        await expect(listGroups()).resolves.toMatchObject([{ name: 'Vật tư xây dựng' }]);
      });

      it('takes two deletions of one person as one', async () => {
        const group = await createGroup('VT');

        const replies = await runInOrder(
          app,
          holdGroup(group),
          () => remove(group),
          () => remove(group),
        );

        expect(replies.map(({ status }) => status)).toEqual([204, 204]);
        await expect(readLines(EAuditAction.Delete)).resolves.toHaveLength(1);
      });
    });
  });
});
