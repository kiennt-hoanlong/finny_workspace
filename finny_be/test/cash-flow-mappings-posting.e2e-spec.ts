import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  IJournalEntryLineInput,
} from '@finny/shared';
import { Account } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { cashFlowLookupSchema, cashFlowMappingSchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { journalApi, lineOf, OWN } from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { seedCatalogs } from './support/seed-catalogs';

const IP = '203.0.113.193';
const AMOUNT = 20_000_000;

/**
 * FIN-02 UC 4.19 kiểm thêm 2 (QT-90 d, f): what FIN-13 puts on a cash line as an entry is posted,
 * read from the same table and by the same rule as "Thử tra".
 */
describe('FIN-02 UC 4.19: the mapping as FIN-13 posts (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let voucherTypeId: string;
  let partnerId: string;
  let fundSourceId: string;
  let bank: Account;
  let payable: Account;
  let templateId: string;

  const account = (code: string): Promise<Account> =>
    app.prisma.account.findFirstOrThrow({ where: { code } });
  const lineIdOf = async (code: string): Promise<string> =>
    (
      await app.prisma.reportLine.findUniqueOrThrow({
        where: { template_code: { template: 'B03', code } },
      })
    ).id;
  const as = () => ({ ...ktt, ip: IP });

  const addMapping = async (sampleEntryId: string | null, line: string) => {
    const reply = await app.api.post('/cash-flow-mappings', {
      ...as(),
      body: {
        direction: 'OUT',
        contraAccountId: payable.id,
        sampleEntryId,
        indicatorId: await lineIdOf(line),
        isExcluded: false,
      },
    });
    expect(reply.status).toBe(201);
    return cashFlowMappingSchema.parse(reply.data);
  };

  /** Posts Nợ `debit` / Có 1121 20.000.000 and gives the id of the entry. */
  const pay = async (debit: Account, entryTemplateId: string | null = null): Promise<string> => {
    const journal = journalApi(app.api, ktt);
    const lines: IJournalEntryLineInput[] = [
      lineOf(debit, { debit: AMOUNT }, debit.tracksPartner ? { partnerId } : {}),
      lineOf(bank, { credit: AMOUNT }, { fundSourceId }),
    ];
    const reply = await journal.create({
      postingDate: '2027-01-12',
      documentDate: '2027-01-12',
      documentTypeId: voucherTypeId,
      documentNumberSource: EDocumentNumberSource.System,
      documentNumber: null,
      expectedDocumentNumber: null,
      description: 'Trả tiền',
      currencyCode: 'VND',
      exchangeRate: '1',
      templateId: entryTemplateId,
      inputMode: EJournalEntryInputMode.Line,
      lines,
      attachments: [],
      cashFlowOverrides: [],
      post: true,
    });
    // The body names the refusal when the entry is not posted.
    expect([reply.status, reply.body]).toEqual([201, reply.body]);
    return savedJournalEntrySchema.parse(reply.data).entry.id;
  };

  const indicatorOf = async (entryId: string): Promise<string | null | undefined> => {
    const [line] = await app.prisma.cashFlowLine.findMany({
      where: { journalEntryId: entryId },
      select: { indicator: { select: { code: true } } },
    });
    return line?.indicator?.code;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
    group = await setUpGroup(app);
    const companyId = group.hoanLong.id;
    ktt = await openSession(app, group.people.chiefAccountant.email, { ip: IP, companyId });
    [bank, payable] = [await account('1121'), await account('331')];
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    voucherTypeId = (
      await app.prisma.voucherType.create({
        data: {
          code: `${OWN}-CFM`,
          name: 'Phiếu kiểm thử',
          retention: 'TEN_YEARS',
          defaultPrefix: 'CFM',
        },
      })
    ).id;
    await app.prisma.fiscalYear.create({
      data: {
        companyId,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
        periods: {
          create: {
            number: 1,
            startDate: toDateColumn('2027-01-01'),
            endDate: toDateColumn('2027-01-31'),
          },
        },
      },
    });
    partnerId = (
      await app.prisma.partner.create({
        data: {
          code: 'DT00150',
          name: 'Công ty Sông Hồng',
          isSupplier: true,
          createdById: ktt.userId,
          updatedById: ktt.userId,
        },
      })
    ).id;
    const bankRow = await app.prisma.bank.upsert({
      where: { code: `${OWN}CFM` },
      update: {},
      create: { code: `${OWN}CFM`, name: 'Ngân hàng kiểm thử', shortName: 'KT' },
    });
    fundSourceId = (
      await app.prisma.cashSource.create({
        data: {
          companyId,
          code: 'VCB',
          name: 'Vietcombank',
          kind: 'BANK',
          bankId: bankRow.id,
          accountNumber: '0011001234567',
          currencyCode: 'VND',
          accountId: bank.id,
          custodianUserId: ktt.userId,
          status: 'ACTIVE',
        },
      })
    ).id;
    templateId = (
      await app.prisma.sampleEntry.create({
        data: {
          code: 'NV060',
          name: 'Trả tiền mua máy tính',
          lines: {
            create: { lineNo: 1, debitAccountId: payable.id, creditAccountId: bank.id },
          },
        },
      })
    ).id;
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.bank.deleteMany({ where: { code: `${OWN}CFM` } });
    await app.close();
  });

  it('H32 a changed row applies to the entries posted after it, not to those before', async () => {
    const before = await pay(payable);
    expect(await indicatorOf(before)).toBe('02');
    const row = await app.prisma.cashFlowMapping.findFirstOrThrow({
      where: { direction: 'OUTFLOW', contraAccountId: payable.id },
    });

    const changed = await app.api.patch(`/cash-flow-mappings/${row.id}`, {
      ...as(),
      body: {
        direction: 'OUT',
        contraAccountId: payable.id,
        sampleEntryId: null,
        indicatorId: await lineIdOf('07'),
        isExcluded: false,
        expectedUpdatedAt: row.updatedAt.toISOString(),
      },
    });
    expect(changed.status).toBe(200);
    const after = await pay(payable);

    expect([await indicatorOf(before), await indicatorOf(after)]).toEqual(['02', '07']);
  });

  it('E44 a row for the sample entry comes first; once deleted, the wider one applies', async () => {
    const row = await addMapping(templateId, '21');
    const before = await pay(payable, templateId);

    const removed = await app.api.delete(
      `/cash-flow-mappings/${row.id}?expectedUpdatedAt=${encodeURIComponent(row.updatedAt)}`,
      as(),
    );
    expect(removed.status).toBe(204);
    const after = await pay(payable, templateId);

    expect([await indicatorOf(before), await indicatorOf(after)]).toEqual(['21', '02']);
  });

  it("E45 a company's own account follows the shared one above it, as in Thử tra", async () => {
    const parent = await account('6417');
    const own = await app.prisma.account.create({
      data: {
        code: '64171',
        name: 'Chi phí riêng',
        level: 3,
        type: 'EXPENSE',
        parentId: parent.id,
        companyId: group.hoanLong.id,
      },
    });

    const entryId = await pay(own);
    const lookup = await app.api.get(
      `/cash-flow-mappings/lookup?direction=OUT&accountId=${parent.id}`,
      as(),
    );

    expect(await indicatorOf(entryId)).toBe('02');
    expect(cashFlowLookupSchema.parse(lookup.data)).toMatchObject({
      indicator: { code: '02' },
      mapping: { contraAccount: { code: '641' } },
    });
  });
});
