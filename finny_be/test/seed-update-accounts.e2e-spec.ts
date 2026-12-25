import {
  EAccountTermSplit,
  EAuditAction,
  EAuditObjectType,
  ECatalogStatus,
  EManualControlLevel,
} from '@finny/shared';
import { Account } from '@prisma/client';
import { accountAttributesStep } from '../src/modules/seed-update/steps/account-attributes.step';
import { DEFAULT_ATTRIBUTES, SEEDED_ATTRIBUTES } from '../src/testing/report-attributes.fixtures';
import { IGroup, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { runMigrations, SEED_MIGRATIONS } from './support/seed-catalogs';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

/** US-13 bước 1a, 1b: what `node dist/seed-update.js` does to the seeded chart of accounts. */
describe('The seed update of the chart of accounts (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let command: ISeedUpdateCommand;

  const byCode = (code: string) => app.prisma.account.findFirstOrThrow({ where: { code } });
  const readChart = () => app.prisma.account.findMany({ orderBy: { code: 'asc' } });
  const addChild = async (parentCode: string, code: string, data: Partial<Account> = {}) => {
    const parent = await byCode(parentCode);
    return app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản con ${code}`,
        parentId: parent.id,
        level: parent.level + 1,
        type: parent.type,
        balanceNature: parent.balanceNature,
        ...data,
      },
    });
  };

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    runMigrations([SEED_MIGRATIONS.accounts]);
    group = await setUpGroup(app);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  describe('bước 1a, account-attributes', () => {
    it('H02 looks without writing, then gives the 33 accounts the values of the file', async () => {
      const before = await readChart();
      const looked = await command.look(accountAttributesStep);

      expect(looked).toMatchObject({ status: 'DONE', kept: [], upToDate: [], missing: [] });
      expect(looked.changed).toHaveLength(33);
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toEqual([]);

      const applied = await command.apply(accountAttributesStep);

      expect(applied.changed).toEqual(looked.changed);
      const after = await readChart();
      expect(
        after.map(({ code, termSplit, balanceBySubAccount, dueDateSource }) => [
          code,
          { termSplit, balanceBySubAccount, dueDateSource },
        ]),
      ).toEqual(before.map(({ code }) => [code, SEEDED_ATTRIBUTES[code] ?? DEFAULT_ATTRIBUTES]));
      const lines = await findSetupLines(app.prisma);
      expect(lines).toHaveLength(33);
      const deposits = await byCode('1281');
      expect(lines.find(({ objectId }) => objectId === deposits.id)).toEqual({
        action: EAuditAction.Update,
        objectType: EAuditObjectType.Account,
        objectId: deposits.id,
        companyId: null,
        actorId: null,
        before: DEFAULT_ATTRIBUTES,
        after: SEEDED_ATTRIBUTES['1281'],
      });
    });

    it('E02 the accounts users added under them follow, at any depth and company', async () => {
      const companyId = group.hoanLong.id;
      await addChild('131', '1311');
      await addChild('1388', '13881', { companyId });
      await addChild('13881', '138811', { companyId });

      const { changed } = await command.apply(accountAttributesStep);

      expect(await byCode('1311')).toMatchObject(SEEDED_ATTRIBUTES['131'] ?? {});
      expect(await byCode('13881')).toMatchObject(SEEDED_ATTRIBUTES['1388'] ?? {});
      expect(await byCode('138811')).toMatchObject(SEEDED_ATTRIBUTES['1388'] ?? {});
      expect(changed).toHaveLength(36);
      expect(changed).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^Tài khoản 1311, /),
          expect.stringMatching(`^Tài khoản 13881 \\(riêng của ${group.hoanLong.name}\\), `),
          expect.stringMatching(`^Tài khoản 138811 \\(riêng của ${group.hoanLong.name}\\), `),
        ]),
      );
    });

    it('E03 an account edited, or stopped, has them too and keeps the rest', async () => {
      const edited = await app.prisma.account.update({
        where: { id: (await byCode('1282')).id },
        data: { name: 'Trái phiếu', manualControlLevel: EManualControlLevel.Blocked },
      });
      const stopped = await app.prisma.account.update({
        where: { id: (await byCode('1283')).id },
        data: { status: ECatalogStatus.Inactive },
      });

      await command.apply(accountAttributesStep);

      expect(await byCode('1282')).toEqual({
        ...edited,
        ...SEEDED_ATTRIBUTES['1282'],
        updatedAt: expect.any(Date) as Date,
      });
      expect(await byCode('1283')).toEqual({
        ...stopped,
        ...SEEDED_ATTRIBUTES['1283'],
        updatedAt: expect.any(Date) as Date,
      });
    });

    it('E04 leaves an account that holds neither value, and says what it holds', async () => {
      await app.prisma.account.updateMany({
        where: { code: '1282' },
        data: { termSplit: EAccountTermSplit.SplitWithCashEquivalent },
      });
      const before = await byCode('1282');

      const { changed, kept } = await command.apply(accountAttributesStep);

      expect(await byCode('1282')).toEqual(before);
      expect(kept).toEqual([expect.stringContaining('Kỳ hạn: Tách, có Tương đương tiền')]);
      expect(changed).toHaveLength(32);
    });

    it('E05 changes and logs nothing the second time', async () => {
      await command.apply(accountAttributesStep);
      const before = await readChart();

      const again = await command.apply(accountAttributesStep);

      expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [] });
      expect(again.upToDate).toHaveLength(33);
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toHaveLength(33);
    });
  });
});
