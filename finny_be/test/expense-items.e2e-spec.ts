import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECostElement,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { assertTestDatabase, resetDatabase } from './support/database';
import { mentionsSchema } from './support/schemas';

const IP = '203.0.113.140';
const ROOT = path.join(__dirname, '..');
const SEED = path.join(
  ROOT,
  'prisma/migrations/20261221090000_fin02_seed_expense_items/migration.sql',
);

const { Active, Inactive, NotActivated } = EExpenseItemStatus;

const itemSchema = z.looseObject({
  id: z.uuid(),
  isUsed: z.boolean(),
  code: z.string(),
  parentId: z.uuid().nullable(),
  status: z.enum(EExpenseItemStatus),
  updatedAt: z.string(),
  missing: z.array(z.enum(EExpenseItemMissing)),
});

type TItemReply = z.infer<typeof itemSchema>;

describe('FIN-02 UC 4.8, 4.9: expense items', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let accounts: Record<string, string>;

  const codeOf = (reply: IReply) => z.looseObject({ code: z.string() }).parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const itemOf = (reply: IReply): TItemReply => itemSchema.parse(reply.data);

  const runSeed = (): void => {
    assertTestDatabase(process.env.DATABASE_URL);
    execFileSync(
      path.join(ROOT, 'node_modules/.bin/prisma'),
      ['db', 'execute', '--file', SEED, '--url', process.env.DATABASE_URL ?? ''],
      { cwd: ROOT, stdio: 'pipe', timeout: 60_000 },
    );
  };

  /** A shared account of level 1, or one of a company under the shared `parentId`. */
  const account = async (
    code: string,
    own: { companyId: string; parentId: string } | null = null,
  ): Promise<string> =>
    (
      await app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: own ? 2 : 1,
          type: 'EXPENSE',
          companyId: own?.companyId ?? null,
          parentId: own?.parentId ?? null,
        },
      })
    ).id;

  const body = (overrides: object = {}) => ({
    code: 'VP-THUE',
    name: 'Thuê văn phòng',
    parentId: null,
    nature: EExpenseNature.Admin,
    costElement: null,
    suggestedAccountId: null,
    isDeductible: true,
    legalBasis: 'Luật Thuế thu nhập doanh nghiệp',
    deductionCondition: 'Có hợp đồng thuê, hóa đơn',
    documents: [{ name: 'Hợp đồng thuê', isRequired: true, sortOrder: 1, requiredAt: null }],
    ...overrides,
  });

  const add = (session: ISession, overrides: object = {}): Promise<IReply> =>
    app.api.post('/expense-items', { ...session, ip: IP, body: body(overrides) });
  const edit = (session: ISession, item: TItemReply, overrides: object = {}): Promise<IReply> =>
    app.api.patch(`/expense-items/${item.id}`, {
      ...session,
      ip: IP,
      body: { ...body(overrides), expectedUpdatedAt: item.updatedAt },
    });
  const act = (session: ISession, id: string, action: string): Promise<IReply> =>
    app.api.post(`/expense-items/${id}/${action}`, { ...session, ip: IP });
  const statusOf = async (id: string) =>
    (await app.prisma.expenseItem.findUniqueOrThrow({ where: { id } })).status;

  /** Group VP, active, and the item VP-THUE under it, not yet activated. */
  const groupWithItem = async (itemOverrides: object = {}) => {
    const vp = itemOf(await add(ktt, { code: 'VP', name: 'Văn phòng', documents: [] }));
    await act(ktt, vp.id, 'activate');
    const item = itemOf(await add(ktt, { parentId: vp.id, ...itemOverrides }));
    return { vp, item };
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    const a6427 = await account('6427');
    accounts = {
      a6427,
      a154: await account('154'),
      a632: await account('632'),
      a811: await account('811'),
      a8111: await account('8111'),
      mindra: await account('64288', {
        companyId: group.mindra.id,
        parentId: await account('6428'),
      }),
    };
  });

  afterAll(() => app.close());

  it('H16 seeds CP › CP-DUAN and NS › LUONG, in use, twice without a second row', async () => {
    runSeed();
    runSeed();

    const rows = await app.prisma.expenseItem.findMany({
      orderBy: { code: 'asc' },
      include: { parent: { select: { code: true } }, suggestedAccount: { select: { code: true } } },
    });
    expect(
      rows.map((row) => [row.code, row.parent?.code ?? null, row.status, row.isSystem]),
    ).toEqual([
      ['CP', null, Active, true],
      ['CP-DUAN', 'CP', Active, true],
      ['LUONG', 'NS', Active, true],
      ['NS', null, Active, true],
    ]);
    expect(rows.find((row) => row.code === 'CP-DUAN')?.suggestedAccount?.code).toBe('154');
  });

  it('H03 adds an item not yet activated, with its documents, and logs it', async () => {
    const { item } = await groupWithItem({
      suggestedAccountId: accounts.a6427,
      documents: [
        { name: 'Hợp đồng thuê', isRequired: true, sortOrder: 1, requiredAt: null },
        { name: 'Biên bản', isRequired: false, sortOrder: 2, requiredAt: 'ON_POSTING' },
      ],
    });

    expect(item.status).toBe(NotActivated);
    const documents = await app.prisma.expenseItemDocument.findMany({
      where: { expenseItemId: item.id },
      orderBy: { sortOrder: 'asc' },
    });
    expect(documents.map((row) => [row.name, row.requiredAt])).toEqual([
      ['Hợp đồng thuê', 'ON_SUBMIT'],
      ['Biên bản', null],
    ]);
    expect(
      await app.prisma.auditLog.count({
        where: {
          objectType: EAuditObjectType.ExpenseItem,
          objectId: item.id,
          action: EAuditAction.Create,
        },
      }),
    ).toBe(1);
  });

  it('R10, R11, R12 5b1 refuses a name that is the same once folded, naming the item', async () => {
    const { item } = await groupWithItem();

    const same = await add(ktt, { code: 'VP-THUE2', name: 'THUE  VAN PHONG' });
    expect(codeOf(same)).toBe(EApiErrorCode.ExpenseItemNameTaken);
    expect(mentionsOf(same)).toEqual(['VP-THUE', 'Thuê văn phòng']);

    await app.prisma.expenseItem.update({ where: { id: item.id }, data: { status: Inactive } });
    expect(codeOf(await add(ktt, { code: 'VP-THUE3', name: 'thuê văn phòng' }))).toBe(
      EApiErrorCode.ExpenseItemNameTakenInactive,
    );
  });

  it('R04 5b refuses a code already used', async () => {
    await groupWithItem();

    const refused = await add(ktt, { name: 'Khác' });

    expect(codeOf(refused)).toBe(EApiErrorCode.ExpenseItemCodeTaken);
    expect(mentionsOf(refused)).toEqual(['VP-THUE']);
  });

  it('R17, R19, R20 refuse an account the nature does not allow, or one of a company', async () => {
    expect(codeOf(await add(ktt, { suggestedAccountId: accounts.a154 }))).toBe(
      EApiErrorCode.ExpenseItemAccountNotForNature,
    );
    expect(
      codeOf(await add(ktt, { nature: EExpenseNature.Other, suggestedAccountId: accounts.a6427 })),
    ).toBe(EApiErrorCode.ExpenseItemOtherNeeds811);
    expect(codeOf(await add(ktt, { suggestedAccountId: accounts.mindra }))).toBe(
      EApiErrorCode.ExpenseItemAccountNotShared,
    );
    expect(
      (await add(ktt, { nature: EExpenseNature.Other, suggestedAccountId: accounts.a8111 })).status,
    ).toBe(201);
  });

  it('R05 refuses a code with a character outside the catalogue rule', async () => {
    expect((await add(ktt, { code: 'VP-THUÊ' })).status).toBe(400);
  });

  it('H10, R25, R28 activates only a complete item under an active group', async () => {
    const kd = itemOf(await add(ktt, { code: 'KD', name: 'Kinh doanh', documents: [] }));
    const waiting = itemOf(await add(ktt, { code: 'KD-01', name: 'Quảng cáo', parentId: kd.id }));
    const blocked = await act(ktt, waiting.id, 'activate');
    expect(codeOf(blocked)).toBe(EApiErrorCode.ExpenseItemParentNotActive);
    expect(mentionsOf(blocked)).toEqual(['KD']);

    const { item } = await groupWithItem({
      documents: [{ name: 'Biên bản', isRequired: false, sortOrder: 1, requiredAt: null }],
    });
    const incomplete = await act(ktt, item.id, 'activate');
    expect(mentionsOf(incomplete)).toEqual(['VP-THUE', EExpenseItemMissing.RequiredDocument]);
    expect(await statusOf(item.id)).toBe(NotActivated);

    // R61: an item not deductible lacks its reason, not a deduction condition.
    const unexplained = itemOf(
      await add(ktt, {
        code: 'VP-KHONGHD',
        name: 'Không hóa đơn',
        parentId: item.parentId,
        isDeductible: false,
        deductionCondition: null,
        documents: [],
      }),
    );
    expect(unexplained.missing).toEqual([EExpenseItemMissing.NonDeductibleReason]);
    expect(mentionsOf(await act(ktt, unexplained.id, 'activate'))).toEqual([
      'VP-KHONGHD',
      EExpenseItemMissing.NonDeductibleReason,
    ]);

    const ready = itemOf(
      await add(ktt, { code: 'VP-DIEN', name: 'Điện nước', parentId: item.parentId }),
    );
    expect((await act(ktt, ready.id, 'activate')).status).toBe(200);
    expect(await statusOf(ready.id)).toBe(Active);
  });

  it('R29 1a refuses to leave an active item without its legal basis', async () => {
    const { item } = await groupWithItem();
    await act(ktt, item.id, 'activate');
    const active = itemOf(await app.api.get(`/expense-items/${item.id}`, { token: ktt.token }));

    const reply = await edit(ktt, active, { parentId: active.parentId, legalBasis: '  ' });
    expect(codeOf(reply)).toBe(EApiErrorCode.ExpenseItemActiveIncomplete);
  });

  it('H12, R38, H13 stops an item, refuses to stop a group with active items, uses it again', async () => {
    const { vp, item } = await groupWithItem();
    await act(ktt, item.id, 'activate');

    const groupStop = await act(ktt, vp.id, 'deactivate');
    expect(codeOf(groupStop)).toBe(EApiErrorCode.ExpenseItemGroupHasActiveItems);
    expect(mentionsOf(groupStop)).toEqual(['VP', '1']);

    expect((await act(ktt, item.id, 'deactivate')).status).toBe(200);
    expect(await statusOf(item.id)).toBe(Inactive);
    expect((await act(ktt, item.id, 'reactivate')).status).toBe(200);
    expect(await statusOf(item.id)).toBe(Active);
  });

  it('R32, R34 refuse an action from the wrong status and change nothing', async () => {
    const { item } = await groupWithItem();

    expect(codeOf(await act(ktt, item.id, 'deactivate'))).toBe(
      EApiErrorCode.ExpenseItemStatusChanged,
    );
    await act(ktt, item.id, 'activate');
    expect(codeOf(await act(ktt, item.id, 'activate'))).toBe(
      EApiErrorCode.ExpenseItemStatusChanged,
    );
  });

  it('H14, R43 deletes an unused item with its documents, not a group that has items', async () => {
    const { vp, item } = await groupWithItem();

    const groupDelete = await app.api.delete(`/expense-items/${vp.id}`, { ...ktt, ip: IP });
    expect(codeOf(groupDelete)).toBe(EApiErrorCode.ExpenseItemGroupHasItems);
    expect(mentionsOf(groupDelete)).toEqual(['VP', '1']);

    expect((await app.api.delete(`/expense-items/${item.id}`, { ...ktt, ip: IP })).status).toBe(
      204,
    );
    expect(await app.prisma.expenseItemDocument.count({ where: { expenseItemId: item.id } })).toBe(
      0,
    );
  });

  it('R42 refuses to delete an item a sample entry uses', async () => {
    const { item } = await groupWithItem();
    await app.prisma.sampleEntry.create({
      data: { code: 'NV001', name: 'Trả tiền thuê', expenseItemId: item.id },
    });

    expect(codeOf(await app.api.delete(`/expense-items/${item.id}`, { ...ktt, ip: IP }))).toBe(
      EApiErrorCode.ExpenseItemInUse,
    );
  });

  it('US-07 R36 refuses to delete the cost type of a project sub item (QT-02 a)', async () => {
    const { item } = await groupWithItem();
    await act(ktt, item.id, 'activate');
    const customer = await app.prisma.partner.create({
      data: {
        code: 'KH0001',
        name: 'Công ty An Phát',
        isCustomer: true,
        createdById: group.people.chiefAccountant.id,
        updatedById: group.people.chiefAccountant.id,
      },
    });
    await app.prisma.project.create({
      data: {
        companyId: group.hoanLong.id,
        code: 'DA-2027-01',
        name: 'Cổng thanh toán',
        customerPartnerId: customer.id,
        subItems: {
          create: {
            code: 'GD',
            name: 'Thiết kế giao diện',
            nameFold: 'thiet ke giao dien',
            costTypeId: item.id,
          },
        },
      },
    });

    const refused = await app.api.delete(`/expense-items/${item.id}`, { ...ktt, ip: IP });

    expect(codeOf(refused)).toBe(EApiErrorCode.ExpenseItemInUse);
    expect(
      itemOf(await app.api.get(`/expense-items/${item.id}`, { token: ktt.token })).isUsed,
    ).toBe(true);
  });

  it('R44, R45, R46 protect the items Finny loads', async () => {
    runSeed();
    const projectCost = await app.prisma.expenseItem.findFirstOrThrow({
      where: { code: 'CP-DUAN' },
    });
    const payroll = await app.prisma.expenseItem.findFirstOrThrow({ where: { code: 'LUONG' } });

    expect(codeOf(await act(ktt, projectCost.id, 'deactivate'))).toBe(
      EApiErrorCode.ExpenseItemProjectCostCannotDeactivate,
    );
    expect(
      codeOf(await app.api.delete(`/expense-items/${projectCost.id}`, { ...ktt, ip: IP })),
    ).toBe(EApiErrorCode.ExpenseItemProjectCostLocked);
    expect(codeOf(await app.api.delete(`/expense-items/${payroll.id}`, { ...ktt, ip: IP }))).toBe(
      EApiErrorCode.ExpenseItemSystemLocked,
    );
    const renamed = await app.api.patch(`/expense-items/${payroll.id}`, {
      ...ktt,
      ip: IP,
      body: {
        ...body({ code: 'LUONG2', name: 'Lương', parentId: payroll.parentId, legalBasis: null }),
        expectedUpdatedAt: payroll.updatedAt.toISOString(),
      },
    });
    expect(codeOf(renamed)).toBe(EApiErrorCode.ExpenseItemSystemLocked);
  });

  it('R44, R46 the group NS keeps its code and is not deleted, though it has an item', async () => {
    runSeed();
    const staff = await app.prisma.expenseItem.findFirstOrThrow({ where: { code: 'NS' } });

    const removed = await app.api.delete(`/expense-items/${staff.id}`, { ...ktt, ip: IP });
    const renamed = await app.api.patch(`/expense-items/${staff.id}`, {
      ...ktt,
      ip: IP,
      body: {
        ...body({ code: 'NS2', name: 'Chi phí nhân sự', documents: [] }),
        expectedUpdatedAt: staff.updatedAt.toISOString(),
      },
    });

    [removed, renamed].forEach((reply) => {
      expect(codeOf(reply)).toBe(EApiErrorCode.ExpenseItemSystemGroupLocked);
      expect(mentionsOf(reply)).toEqual(['Chi phí nhân sự']);
    });
  });

  it('R59 a direct service group needs a cost element (Bảng 4.8a dòng 6)', async () => {
    const direct = { code: 'DV', name: 'Dịch vụ', nature: EExpenseNature.DirectService };

    expect(codeOf(await add(ktt, direct))).toBe(EApiErrorCode.ExpenseItemCostElementRequired);
    expect((await add(ktt, { ...direct, costElement: ECostElement.Overhead })).status).toBe(201);
  });

  it('R54, E23, R55 UC 4.2 1c: an account an active item suggests is neither stopped nor deleted', async () => {
    const { item } = await groupWithItem({ suggestedAccountId: accounts.a6427 });
    const stop = () => app.api.post(`/accounts/${accounts.a6427}/deactivate`, { ...ktt, ip: IP });

    expect((await app.api.delete(`/accounts/${accounts.a6427}`, { ...ktt, ip: IP })).status).toBe(
      409,
    );
    await act(ktt, item.id, 'activate');
    const refused = await stop();
    expect(codeOf(refused)).toBe(EApiErrorCode.AccountUsedByCatalogues);
    expect(mentionsOf(refused)).toEqual(['6427']);
    expect(refused.body).toMatchObject({
      details: [{ code: 'EXPENSE_ITEM', count: 1, entries: [{ code: 'VP-THUE' }] }],
    });

    await act(ktt, item.id, 'deactivate');
    expect((await stop()).status).toBe(200);
  });

  it('C1, C2 review round 1: renames LUONG and the group CP as Finny loads them (issue #41)', async () => {
    runSeed();
    const rename = async (code: string, name: string) => {
      const row = await app.prisma.expenseItem.findFirstOrThrow({ where: { code } });
      return app.api.patch(`/expense-items/${row.id}`, {
        ...ktt,
        ip: IP,
        body: {
          code,
          name,
          parentId: row.parentId,
          nature: row.nature,
          costElement: row.costElement,
          suggestedAccountId: row.suggestedAccountId,
          isDeductible: row.isDeductible,
          legalBasis: row.legalBasis,
          deductionCondition: row.deductionCondition,
          documents: [],
          expectedUpdatedAt: row.updatedAt.toISOString(),
        },
      });
    };

    expect((await rename('LUONG', 'Lương nhân viên')).status).toBe(200);
    expect((await rename('CP', 'Dự án')).status).toBe(200);
  });

  it('C3 review round 1: a stopped account is not chosen anew (QT-02 b)', async () => {
    await app.prisma.account.update({
      where: { id: accounts.a6427 },
      data: { status: 'INACTIVE' },
    });

    const refused = await add(ktt, { suggestedAccountId: accounts.a6427 });

    expect(codeOf(refused)).toBe(EApiErrorCode.ExpenseItemAccountInactive);
    expect(mentionsOf(refused)).toEqual(['6427']);
  });

  it('R51 whoever holds only Sửa neither adds, stops nor deletes', async () => {
    const { item } = await groupWithItem();
    await allow(app, CompanyRole.MANAGER, [
      [EAuditModule.Fin02, EPermissionAction.View],
      [EAuditModule.Fin02, EPermissionAction.Update],
    ]);
    const editor = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await add(editor, { code: 'VP-MOI', name: 'Mới', documents: [] })).status).toBe(403);
    expect((await act(editor, item.id, 'deactivate')).status).toBe(403);
    expect((await app.api.delete(`/expense-items/${item.id}`, { ...editor, ip: IP })).status).toBe(
      403,
    );
    expect((await act(editor, item.id, 'activate')).status).toBe(200);
  });

  it('R53 refuses a write sent for another company than the one worked in', async () => {
    const reply = await app.api.post('/expense-items', {
      token: ktt.token,
      companyId: group.mindra.id,
      ip: IP,
      body: body(),
    });

    expect(codeOf(reply)).toBe(EApiErrorCode.WorkingCompanyChanged);
    expect(await app.prisma.expenseItem.count()).toBe(0);
  });

  it('E19 two adds of names the same once folded keep one row', async () => {
    const replies = await Promise.all([
      add(ktt, { code: 'KHO-1', name: 'Thuê kho', documents: [] }),
      add(ktt, { code: 'KHO-2', name: 'thue  kho', documents: [] }),
    ]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
    expect(await app.prisma.expenseItem.count({ where: { nameFold: 'thue kho' } })).toBe(1);
  });

  it('E20, E25 refuses a save over a newer one, telling another person from the caller', async () => {
    const { item } = await groupWithItem();
    await allow(app, CompanyRole.MANAGER, [
      [EAuditModule.Fin02, EPermissionAction.View],
      [EAuditModule.Fin02, EPermissionAction.Update],
    ]);
    const other = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    await edit(ktt, item, { parentId: item.parentId, name: 'Thuê văn phòng A' });

    const late = { parentId: item.parentId, name: 'Thuê văn phòng B' };
    const byOther = await edit(other, item, late);
    const bySelf = await edit(ktt, item, late);

    expect(codeOf(byOther)).toBe(EApiErrorCode.ExpenseItemChanged);
    expect(mentionsOf(byOther).slice(0, 2)).toEqual(['VP-THUE', group.people.chiefAccountant.name]);
    expect(codeOf(bySelf)).toBe(EApiErrorCode.ExpenseItemChangedByYou);
    expect(mentionsOf(bySelf)[0]).toBe('VP-THUE');
  });

  it('US-06 H35 a save that changed only a required document is kept over a later one', async () => {
    const { item } = await groupWithItem();
    const other = await createUser(app, {
      name: 'Phạm Thị Hai',
      defaultCompanyId: group.hoanLong.id,
    });
    await grantRole(app, other.id, group.hoanLong.id, CompanyRole.CHIEF_ACCOUNTANT);
    const ktt2 = await openSession(app, other.email, { ip: IP, companyId: group.hoanLong.id });
    const [document] = body().documents;
    const renamed = { ...document, name: 'Hợp đồng thuê có công chứng' };
    const first = await edit(ktt, item, { parentId: item.parentId, documents: [renamed] });

    const late = await edit(ktt2, item, { parentId: item.parentId });

    expect(first.status).toBe(200);
    expect(codeOf(late)).toBe(EApiErrorCode.ExpenseItemChanged);
    expect(mentionsOf(late).slice(0, 2)).toEqual(['VP-THUE', group.people.chiefAccountant.name]);
    expect(
      await app.prisma.expenseItem.findUniqueOrThrow({
        where: { id: item.id },
        select: { documents: { select: { name: true } } },
      }),
    ).toEqual({ documents: [{ name: renamed.name }] });
  });

  it('E26 a write on an item deleted since names who deleted it', async () => {
    const { item } = await groupWithItem();
    await app.api.delete(`/expense-items/${item.id}`, { ...ktt, ip: IP });

    const saved = await edit(ktt, item, { parentId: item.parentId });
    const activated = await act(ktt, item.id, 'activate');

    [saved, activated].forEach((reply) => {
      expect(codeOf(reply)).toBe(EApiErrorCode.ExpenseItemRemoved);
      expect(mentionsOf(reply).slice(0, 2)).toEqual(['VP-THUE', group.people.chiefAccountant.name]);
    });
  });

  it('E21 an item is never active under a stopped group', async () => {
    const { vp, item } = await groupWithItem();

    await Promise.all([act(ktt, item.id, 'activate'), act(ktt, vp.id, 'deactivate')]);

    const [groupStatus, itemStatus] = [await statusOf(vp.id), await statusOf(item.id)];
    expect(groupStatus === Inactive && itemStatus === Active).toBe(false);
  });

  it('E22 a second activation changes nothing and logs once', async () => {
    const { item } = await groupWithItem();

    const replies = await Promise.all([
      act(ktt, item.id, 'activate'),
      act(ktt, item.id, 'activate'),
    ]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    expect(
      await app.prisma.auditLog.count({
        where: { objectId: item.id, action: EAuditAction.Update },
      }),
    ).toBe(1);
  });

  it('E18, R51 a viewer only reads; Tạo adds but does not edit nor activate', async () => {
    const { item } = await groupWithItem();
    await allow(app, CompanyRole.MANAGER, [
      [EAuditModule.Fin02, EPermissionAction.View],
      [EAuditModule.Fin02, EPermissionAction.Create],
    ]);
    const creator = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await app.api.get('/expense-items', { token: creator.token })).status).toBe(200);
    expect((await add(creator, { code: 'VP-MOI', name: 'Mới', documents: [] })).status).toBe(201);
    expect((await edit(creator, item, { name: 'Đổi' })).status).toBe(403);
    expect((await act(creator, item.id, 'activate')).status).toBe(403);
    expect((await act(creator, item.id, 'deactivate')).status).toBe(403);
  });
});
