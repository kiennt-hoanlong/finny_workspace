import { EAuditAction, EAuditObjectType, ECashFlowDirection } from '@finny/shared';
import { CashFlowDirection } from '@prisma/client';
import { toSeedCashFlowMappings } from '../src/modules/cash-flow-mappings/cash-flow-mapping-seed.rules';
import { readNewSeedRows } from '../src/modules/seed-update/seed-files';
import { cashFlowMappings413Step } from '../src/modules/seed-update/steps/cash-flow-mappings-413.step';
import { cashFlowMappingsStep } from '../src/modules/seed-update/steps/cash-flow-mappings.step';
import { ISession, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { cashFlowLookupSchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { seedCatalogs } from './support/seed-catalogs';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

const { INFLOW, OUTFLOW } = CashFlowDirection;
const { In, Out } = ECashFlowDirection;

/** US-13 bước 4a, 4b: what the seed update does to the mapping of cash lines to B03. */
describe('The seed update of the cash flow mapping (e2e)', () => {
  let app: ITestApp;
  let command: ISeedUpdateCommand;
  let session: ISession;
  let userId: string;

  const accountId = async (code: string) =>
    (await app.prisma.account.findFirstOrThrow({ where: { code, companyId: null } })).id;
  const entryId = async (code: string) =>
    (await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code } })).id;
  const lineId = async (code: string) =>
    (
      await app.prisma.reportLine.findUniqueOrThrow({
        where: { template_code: { template: 'B03', code } },
      })
    ).id;
  const readRows = () =>
    app.prisma.cashFlowMapping.findMany({
      orderBy: { id: 'asc' },
      include: {
        contraAccount: { select: { code: true } },
        sampleEntry: { select: { code: true } },
        reportLine: { select: { code: true } },
      },
    });
  const keysOf = async () =>
    (await readRows()).map((row) =>
      [row.direction, row.contraAccount.code, row.sampleEntry?.code ?? ''].join(),
    );
  const rowOf = async (direction: CashFlowDirection, account: string) =>
    (await readRows()).filter(
      (row) =>
        row.direction === direction && row.contraAccount.code === account && !row.sampleEntryId,
    );
  /** "Thử tra": the line of B03 a cash line goes to, or `null` when no row matches. */
  const lookUp = async (direction: ECashFlowDirection, account: string, entry?: string) => {
    const query = new URLSearchParams({
      direction,
      accountId: await accountId(account),
      ...(entry ? { sampleEntryId: await entryId(entry) } : {}),
    });
    const reply = await app.api.get(`/cash-flow-mappings/lookup?${query.toString()}`, session);
    return cashFlowLookupSchema.parse(reply.data).indicator?.code ?? null;
  };

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
    const group = await setUpGroup(app);
    userId = group.people.chiefAccountant.id;
    session = await openSession(app, group.people.chiefAccountant.email, {
      ip: '203.0.113.204',
      companyId: group.hoanLong.id,
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  describe('bước 4a, cash-flow-mappings-23-12', () => {
    it('H14, E36 looks without writing, then adds eleven rows, which the lookup reads', async () => {
      const before = await readRows();
      const looked = await command.look(cashFlowMappingsStep);

      expect(looked).toMatchObject({ status: 'DONE', kept: [], upToDate: [], missing: [] });
      expect(looked.changed).toHaveLength(11);
      expect(await readRows()).toEqual(before);

      const applied = await command.apply(cashFlowMappingsStep);

      expect(applied.changed).toEqual(looked.changed);
      const rows = await readRows();
      expect(rows).toHaveLength(95);
      expect(rows.every(({ isSeeded }) => isSeeded)).toBe(true);
      const added = rows.filter(({ id }) => before.every((row) => row.id !== id));
      expect(added).toHaveLength(11);
      expect(added.every(({ updatedById }) => updatedById === null)).toBe(true);
      expect(await lookUp(In, '515', 'NV052')).toBe('06');
      expect(await lookUp(In, '515', 'NV051')).toBe('26');
      expect(await lookUp(In, '515')).toBe('27');
      expect(await lookUp(Out, '151')).toBe('02');
      const lines = await findSetupLines(app.prisma);
      expect(lines).toHaveLength(11);
      expect(lines[0]).toMatchObject({
        action: EAuditAction.Create,
        objectType: EAuditObjectType.CashFlowMapping,
        companyId: null,
        before: null,
        after: { contraAccountCode: '515', sampleEntryCode: 'NV052', reportLineCode: '06' },
      });
    });

    it('E37 adds nothing the second time', async () => {
      await command.apply(cashFlowMappingsStep);
      const before = await readRows();

      const again = await command.apply(cashFlowMappingsStep);

      expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [] });
      expect(again.upToDate).toHaveLength(11);
      expect(await readRows()).toEqual(before);
      const keys = await keysOf();
      expect(new Set(keys).size).toBe(keys.length);
      expect(await findSetupLines(app.prisma)).toHaveLength(11);
    });

    it('E50 adds the rows of an account or an entry out of use too (Open questions 8)', async () => {
      await app.prisma.account.updateMany({
        where: { code: '151' },
        data: { status: 'INACTIVE' },
      });
      await app.prisma.sampleEntry.update({
        where: { code: 'NV052' },
        data: { status: 'INACTIVE' },
      });

      expect((await command.apply(cashFlowMappingsStep)).changed).toHaveLength(11);
    });

    it('E35 leaves the row a user added under one of the keys', async () => {
      const theirs = await app.prisma.cashFlowMapping.create({
        data: {
          direction: OUTFLOW,
          contraAccountId: await accountId('151'),
          reportLineId: await lineId('21'),
          updatedById: userId,
        },
      });

      const { changed, kept } = await command.apply(cashFlowMappingsStep);

      expect(kept).toEqual(['người dùng đã tự thêm dòng nối Tiền ra, 151, đang vào chỉ tiêu 21']);
      expect(changed).toHaveLength(10);
      expect(await rowOf(OUTFLOW, '151')).toEqual([expect.objectContaining(theirs)]);
    });
  });

  describe('bước 4b, cash-flow-mappings-413, run by itself', () => {
    beforeEach(async () => {
      await command.apply(cashFlowMappingsStep);
    });

    it('H15, E39 looks, then removes the two rows of 413; the second time finds none', async () => {
      const looked = await command.look(cashFlowMappings413Step);
      expect(looked.changed).toHaveLength(2);
      expect(await readRows()).toHaveLength(95);
      expect(await lookUp(In, '413')).toBe('61');

      await command.apply(cashFlowMappings413Step);

      const rows = await readRows();
      expect(rows).toHaveLength(93);
      expect(
        rows
          .map((row) => [
            row.direction,
            row.contraAccount.code,
            row.sampleEntry?.code ?? null,
            row.reportLine?.code ?? null,
          ])
          .map((row) => JSON.stringify(row))
          .sort(),
      ).toEqual(
        toSeedCashFlowMappings(readNewSeedRows('nap-san-anh-xa-luu-chuyen-tien.csv'))
          .map((row) =>
            JSON.stringify([row.direction, row.accountCode, row.entryCode, row.lineCode]),
          )
          .sort(),
      );
      expect(await lookUp(In, '413')).toBeNull();
      const removals = (await findSetupLines(app.prisma)).filter(
        ({ action }) => action === EAuditAction.Delete,
      );
      expect(removals).toHaveLength(2);
      expect(removals[0]).toMatchObject({
        objectType: EAuditObjectType.CashFlowMapping,
        before: { contraAccountCode: '413', reportLineCode: '61' },
        after: null,
      });

      expect(await command.apply(cashFlowMappings413Step)).toMatchObject({
        status: 'DONE',
        changed: [],
        upToDate: ['không còn dòng nối Tiền vào, 413', 'không còn dòng nối Tiền ra, 413'],
      });
    });

    it('E38 removes one a user edited too, saying so, with what it held in the log', async () => {
      const [row] = await rowOf(INFLOW, '413');
      await app.prisma.cashFlowMapping.update({
        where: { id: row?.id ?? '' },
        data: { reportLineId: await lineId('07'), updatedById: userId },
      });

      const looked = await command.look(cashFlowMappings413Step);
      const applied = await command.apply(cashFlowMappings413Step);

      expect(applied.changed).toEqual(looked.changed);
      expect(applied.changed[0]).toMatch(/chỉ tiêu 07\. Dòng này đã có người sửa, vẫn xóa/);
      expect(await rowOf(INFLOW, '413')).toEqual([]);
      expect(await rowOf(OUTFLOW, '413')).toEqual([]);
      expect(
        (await findSetupLines(app.prisma)).find(({ objectId }) => objectId === row?.id)?.before,
      ).toMatchObject({ reportLineCode: '07' });
    });
  });
});
