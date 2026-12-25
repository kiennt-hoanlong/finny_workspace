import { EAuditAction, EAuditObjectType, ECatalogStatus } from '@finny/shared';
import { accountChartStep } from '../src/modules/seed-update/steps/account-chart.step';
import { misaLookupStep } from '../src/modules/seed-update/steps/misa-lookup.step';
import { ISession, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  createOwnAccount,
  createSharedAccount,
  findSharedAccountId,
  misaAccountSchema,
  readLookupRow,
  seedMisaLookup,
} from './support/misa-accounts';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

const TARGETS = {
  '334': '3341',
  '3524': '3525',
  '821': '82111',
  '5112': '5112',
  '5118': '5118',
  '1368': '1388',
  '3368': '3388',
} as const;
type TChangedCode = keyof typeof TARGETS;
const CODES = Object.keys(TARGETS) as TChangedCode[];

/** US-13 bước 5: what the seed update does to the lookup of old MISA accounts. */
describe('The seed update of the MISA lookup (e2e)', () => {
  let app: ITestApp;
  let command: ISeedUpdateCommand;
  let companyId: string;
  let session: ISession;
  let userId: string;

  const readRows = () => app.prisma.misaAccount.findMany({ orderBy: { code: 'asc' } });
  const finnyOf = async (code: string) =>
    (await readLookupRow(app, code)).finnyAccount?.code ?? null;
  const readTargets = async (): Promise<(string | null)[]> => {
    const found: (string | null)[] = [];
    for (const code of CODES) found.push(await finnyOf(code));
    return found;
  };
  /** "Sửa" on the screen: who and when are kept with the account. */
  const choose = async (code: string, finnyCode: string) =>
    app.prisma.misaAccount.update({
      where: { code },
      data: {
        finnyAccountId: await findSharedAccountId(app, finnyCode),
        editedById: userId,
        editedAt: new Date(),
      },
    });

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedMisaLookup();
    const group = await setUpGroup(app);
    companyId = group.hoanLong.id;
    userId = group.people.chiefAccountant.id;
    session = await openSession(app, group.people.chiefAccountant.email, {
      ip: '203.0.113.205',
      companyId,
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  it('H16, E44 looks, then changes seven rows; the second time changes none', async () => {
    await command.apply(accountChartStep);
    const before = await readRows();
    const looked = await command.look(misaLookupStep);

    expect(looked).toMatchObject({
      status: 'DONE',
      kept: [],
      upToDate: [],
      missing: [],
      notes: [],
    });
    expect(looked.changed).toHaveLength(7);
    expect(await readRows()).toEqual(before);

    const applied = await command.apply(misaLookupStep);

    expect(applied.changed).toEqual(looked.changed);
    expect(await readTargets()).toEqual(CODES.map((code) => TARGETS[code]));
    expect(await finnyOf('413')).toBeNull();
    const reply = await app.api.get('/misa-accounts', session);
    const listed = misaAccountSchema.array().parse(reply.data);
    expect(listed).toHaveLength(118);
    expect(listed.filter(({ finnyAccount }) => finnyAccount === null)).toHaveLength(23);
    expect(listed.every(({ editedBy, editedAt }) => editedBy === null && editedAt === null)).toBe(
      true,
    );
    const lines = (await findSetupLines(app.prisma)).filter(
      ({ objectType }) => objectType === EAuditObjectType.MisaAccount,
    );
    expect(lines).toHaveLength(7);
    const { id } = await readLookupRow(app, '1368');
    expect(lines.find(({ objectId }) => objectId === id)).toMatchObject({
      action: EAuditAction.Update,
      companyId: null,
      before: { finnyAccountCode: '1368' },
      after: { finnyAccountCode: '1388' },
    });

    const again = await command.apply(misaLookupStep);
    expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [], notes: [] });
    expect(again.upToDate).toHaveLength(7);
    expect(again.upToDate.join()).not.toContain('MISA cũ 413');
  });

  it('E40, E41 keeps the rows a user edited, even back to the first account', async () => {
    await command.apply(accountChartStep);
    await choose('334', '3348');
    await choose('821', '82111');
    await choose('1368', '1368');

    const { changed, kept, upToDate } = await command.apply(misaLookupStep);

    expect(kept).toHaveLength(2);
    expect(kept.join()).toMatch(/MISA cũ 334 .*3348/);
    expect(upToDate).toEqual(['Tài khoản MISA cũ 821, Tài khoản Finny: 82111']);
    expect(changed).toHaveLength(4);
    expect(await finnyOf('334')).toBe('3348');
    expect(await finnyOf('1368')).toBe('1368');
    expect((await readLookupRow(app, '1368')).editedById).toBe(userId);
  });

  it('E42 changes five rows while 5112 and 5118 wait for step 1b, and the two after it', async () => {
    const taken = await createOwnAccount(app, companyId, '5118', '511');
    expect((await command.apply(accountChartStep)).status).toBe('BLOCKED');

    const first = await command.apply(misaLookupStep);

    expect(first.status).toBe('DONE');
    expect(first.changed).toHaveLength(5);
    expect(first.missing).toEqual([
      expect.stringMatching(/^Tài khoản 5112, đích của dòng tra .*account-chart-23-12/),
      expect.stringMatching(/^Tài khoản 5118, đích của dòng tra .*account-chart-23-12/),
    ]);

    await app.prisma.account.delete({ where: { id: taken } });
    expect((await command.apply(accountChartStep)).status).toBe('DONE');
    expect((await command.apply(misaLookupStep)).changed).toHaveLength(2);
    expect(await readTargets()).toEqual(CODES.map((code) => TARGETS[code]));
  });

  it('E43 points 5112 at the shared account a user added under that code', async () => {
    const theirs = await createSharedAccount(app, '5112', '511');
    await command.apply(accountChartStep);

    await command.apply(misaLookupStep);

    const row = await app.prisma.misaAccount.findUniqueOrThrow({ where: { code: '5112' } });
    expect(row.finnyAccountId).toBe(theirs);
  });

  it('R16 changes no row to an account out of use, nor to one with a child', async () => {
    await command.apply(accountChartStep);
    await app.prisma.account.updateMany({
      where: { code: '3341' },
      data: { status: ECatalogStatus.Inactive },
    });
    await createSharedAccount(app, '35251', '3525');

    const { changed, pending } = await command.apply(misaLookupStep);

    expect(pending).toEqual([
      'Tài khoản MISA cũ 334 không đổi: tài khoản đích 3341 đang Ngừng dùng',
      'Tài khoản MISA cũ 3524 không đổi: tài khoản đích 3525 đã có tài khoản con dùng chung',
    ]);
    expect(changed).toHaveLength(5);
    expect(await finnyOf('334')).toBeNull();
    expect(await finnyOf('3524')).toBeNull();
  });
});
