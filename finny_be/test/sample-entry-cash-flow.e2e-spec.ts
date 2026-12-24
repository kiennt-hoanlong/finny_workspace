import { ECashFlowClassification, ICashFlowTarget, ISampleEntryLineInput } from '@finny/shared';
import { z } from 'zod';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { cashFlowTargetSchema, sampleEntrySchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { seedCatalogs } from './support/seed-catalogs';

const IP = '203.0.113.194';

type TEntry = z.infer<typeof sampleEntrySchema>;
type TPair = readonly [debit: string | null, credit: string | null];

/** What the field shows: the code of a line of B03, "EXCLUDED" or "UNCLASSIFIED". */
const show = (targets: readonly ICashFlowTarget[]): string[] =>
  targets.map(({ classification, indicator }) => indicator?.code ?? classification);

/**
 * FIN-02 Bảng 4.11a dòng 7 (issues #55, #71): "Chỉ tiêu lưu chuyển tiền" of a sample transaction, read
 * from the mapping of UC 4.19 on the preloaded catalogues.
 */
describe('FIN-02 UC 4.11: cash flow lines of the sample entries (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;

  const as = () => ({ ...ktt, ip: IP });
  const accountId = async (code: string): Promise<string> =>
    (await app.prisma.account.findFirstOrThrow({ where: { code } })).id;

  const linesOf = (pairs: readonly TPair[]): Promise<ISampleEntryLineInput[]> =>
    Promise.all(
      pairs.map(async ([debit, credit], index) => ({
        lineNo: index + 1,
        debitAccountId: debit && (await accountId(debit)),
        creditAccountId: credit && (await accountId(credit)),
        amountMethod: null,
        description: null,
      })),
    );
  const body = async (code: string, pairs: readonly TPair[]) => ({
    code,
    name: `Nghiệp vụ ${code}`,
    voucherTypeId: null,
    expenseItemId: null,
    description: null,
    keywords: null,
    lines: await linesOf(pairs),
  });
  const add = async (code: string, pairs: readonly TPair[]): Promise<TEntry> => {
    const reply = await app.api.post('/sample-entries', { ...as(), body: await body(code, pairs) });
    expect(reply.status).toBe(201);
    return sampleEntrySchema.parse(reply.data);
  };
  const targetsById = async (): Promise<Map<string, string[]>> =>
    new Map(
      z
        .array(sampleEntrySchema)
        .parse((await app.api.get('/sample-entries?status=ALL', as())).data)
        .map(({ code, cashFlowTargets }) => [code, show(cashFlowTargets)]),
    );
  const preview = async (
    pairs: readonly TPair[],
    sampleEntryId: string | null = null,
  ): Promise<string[]> => {
    const reply = await app.api.post('/sample-entries/cash-flow-preview', {
      ...as(),
      body: {
        sampleEntryId,
        lines: (await linesOf(pairs)).map(({ debitAccountId, creditAccountId }) => ({
          debitAccountId,
          creditAccountId,
        })),
      },
    });
    expect(reply.status).toBe(200);
    return show(z.array(cashFlowTargetSchema).parse(reply.data));
  };
  const addMapping = async (sampleEntryId: string): Promise<string> => {
    const line = await app.prisma.reportLine.findUniqueOrThrow({
      where: { template_code: { template: 'B03', code: '21' } },
    });
    const mapping = await app.prisma.cashFlowMapping.create({
      data: {
        direction: 'OUTFLOW',
        contraAccountId: await accountId('331'),
        sampleEntryId,
        reportLineId: line.id,
      },
    });
    return mapping.id;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  it('H33, H34, E46, E47 gives each target once, and none without a cash line', async () => {
    const { Excluded, Unclassified } = ECashFlowClassification;
    await add('NV161', [
      ['6427', '1121'],
      ['6421', '1121'],
    ]);
    await add('NV163', [['121', '1121']]);

    const targets = await targetsById();

    expect(targets.get('NV001')).toEqual([]);
    expect(targets.get('NV005')).toEqual(['03']);
    expect(targets.get('NV051')).toEqual(['26']);
    expect(targets.get('NV047')).toEqual([Excluded]);
    expect(targets.get('NV161')).toEqual(['02', '03']);
    expect(targets.get('NV163')).toEqual([Unclassified]);
  });

  it('names the line of B03 as beside its code', async () => {
    const entry = await add('NV160', [['331', '1121']]);

    expect(entry.cashFlowTargets[0]?.indicator).toMatchObject({
      code: '02',
      name: 'Tiền chi trả cho người cung cấp hàng hóa và dịch vụ',
    });
  });

  it('H35, E49, E50 follows the mapping, for a stopped entry too', async () => {
    const entry = await add('NV160', [['331', '1121']]);
    expect(show(entry.cashFlowTargets)).toEqual(['02']);

    const mappingId = await addMapping(entry.id);
    expect((await targetsById()).get('NV160')).toEqual(['21']);
    await app.prisma.cashFlowMapping.delete({ where: { id: mappingId } });
    await app.api.post(`/sample-entries/${entry.id}/deactivate`, as());
    const line = await app.prisma.reportLine.findUniqueOrThrow({
      where: { template_code: { template: 'B03', code: '07' } },
    });
    await app.prisma.cashFlowMapping.updateMany({
      where: { direction: 'OUTFLOW', contraAccount: { code: '331' } },
      data: { reportLineId: line.id },
    });

    const targets = await targetsById();
    expect([targets.get('NV160'), targets.get('NV012')]).toEqual([['07'], ['07']]);
  });

  it('E48, E56 previews the lines being typed, a half typed one left out', async () => {
    expect(await preview([['6427', '1121']])).toEqual(['02']);
    expect(await preview([['6421', '1121']])).toEqual(['03']);
    expect(await preview([])).toEqual([]);
    expect(
      await preview([
        ['6427', '331'],
        [null, '1121'],
      ]),
    ).toEqual([]);
  });

  it('previews an entry being edited with the rows made for it', async () => {
    const entry = await add('NV160', [['331', '1121']]);
    await addMapping(entry.id);

    expect(await preview([['331', '1121']], entry.id)).toEqual(['21']);
    expect(await preview([['331', '1121']])).toEqual(['02']);
  });

  it('R54 does not take the field from a save', async () => {
    const entry = await add('NV160', [['331', '1121']]);

    const reply: IReply = await app.api.patch(`/sample-entries/${entry.id}`, {
      ...as(),
      body: {
        ...(await body('NV160', [['331', '1121']])),
        expectedUpdatedAt: entry.updatedAt,
        cashFlowTargets: [{ classification: 'CLASSIFIED', indicator: { code: '21' } }],
      },
    });

    expect(reply.status).toBe(400);
    expect((await targetsById()).get('NV160')).toEqual(['02']);
  });
});
