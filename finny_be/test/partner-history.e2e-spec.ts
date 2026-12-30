import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyStatus,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerImportColumn,
  EPartnerImportRowResult,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  IPartner,
  IPartnerBankAccount,
  IPartnerHistoryEntry,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { composeLoggedChildrenQuery } from '../src/modules/partners/partner-history.service';
import { createCompany, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  partnerCodeChangeSchema,
  partnerGroupSchema,
  partnerHistoryPageSchema,
  partnerImportSchema,
  partnerSchema,
  savedPartnerBankAccountSchema,
} from './support/schemas';

const { Create, Update, Delete, Merge } = EPartnerHistoryAct;
const { Partner, BankAccount, Alias, CompanySetting } = EPartnerHistorySubject;
const Field = EPartnerHistoryField;

type TRow = [
  act: EPartnerHistoryAct,
  subject: EPartnerHistorySubject,
  name: string | null,
  changes: IPartnerHistoryEntry['changes'],
];

/** What a row says, without when and by whom. */
const said = ({ act, subject, subjectName, companyName, changes }: IPartnerHistoryEntry): TRow => [
  act,
  subject,
  subjectName ?? companyName,
  changes,
];

const change = (
  field: EPartnerHistoryField,
  before: string | boolean | null,
  after: string | boolean | null,
) => ({ field, before, after });

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

describe('FIN-03 UC 4.3 step 3: "Lịch sử thay đổi" of a partner', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;
  let accountant: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const post = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.post(path, { ...as(actor), body });

  const create = async (body: Record<string, unknown>): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody(body));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const edit = async (partner: IPartner, body: object): Promise<void> => {
    const reply = await app.api.patch(`/partners/${partner.id}`, { ...as(accountant), body });
    expect(reply.status).toBe(200);
  };

  const addAccount = async (partner: IPartner, accountNo: string): Promise<IPartnerBankAccount> => {
    const banks = bankSchema.array().parse((await app.api.get('/banks', as(accountant))).data);
    const bank = banks.find(({ code }) => code === 'VCB');
    const reply = await post(`/partners/${partner.id}/bank-accounts`, {
      bankId: bank?.id,
      accountNo,
      accountHolder: 'NGUYEN VAN AN',
    });
    expect(reply.status).toBe(201);
    return savedPartnerBankAccountSchema.parse(reply.data);
  };

  const putSetting = async (
    actor: ICompanyActor,
    partner: IPartner,
    company: IWorkingCompany,
    body: object,
  ): Promise<void> => {
    const reply = await app.api.put(`/partners/${partner.id}/company-settings/${company.id}`, {
      ...as(actor),
      body,
    });
    expect(reply.status).toBe(200);
  };

  const pageOf = async (
    partner: Pick<IPartner, 'id'>,
    query = '',
    actor: ICompanyActor = accountant,
  ) => {
    const reply = await app.api.get(`/partners/${partner.id}/history${query}`, as(actor));
    expect(reply.status).toBe(200);
    return partnerHistoryPageSchema.parse(reply.body);
  };

  const historyOf = async (partner: Pick<IPartner, 'id'>, actor?: ICompanyActor) =>
    (await pageOf(partner, '', actor)).data;

  /** Lines of the partner as the log would hold them, at the moments of a test. */
  const logEdits = (partner: IPartner, moments: string[]): Promise<void> =>
    app.prisma.$transaction(async (tx) => {
      const log = app.get(AuditLogService);
      for (const [index, moment] of moments.entries()) {
        await log.record(tx, composeSystemAuditContext(EAuditSource.AdminCommand), {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.Partner,
          module: EAuditModule.Fin03,
          objectId: partner.id,
          companyId: null,
          before: { note: moment },
          after: { note: `${moment} (${index})` },
        });
      }
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra', shortName: 'Mindra' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT], {
      name: 'Trần Kế Toán',
    });
    await grantRole(app, accountant.user.id, mindra.id, CompanyRole.ACCOUNTANT);
  });

  afterAll(() => app.close());

  it('lists the partner and what belongs to it, newest first, each act once (kiểm thêm 1)', async () => {
    const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
    const alias = { name: 'Cty Thiết bị An Phú' };
    expect((await post(`/partners/${partner.id}/aliases`, alias)).status).toBe(200);
    expect((await post(`/partners/${partner.id}/aliases/remove`, alias)).status).toBe(200);
    await putSetting(accountant, partner, mindra, { payableCreditDays: 30 });
    await putSetting(accountant, partner, mindra, { payableCreditDays: 45 });
    await edit(partner, { payableCreditDays: 60, status: EPartnerStatus.Active });
    await edit(partner, { status: EPartnerStatus.Inactive });
    await putSetting(accountant, partner, mindra, {});
    // The code of an Excel row, kept by "Dùng đối tác này" (step 7).
    const oldCode = { code: 'DT00131' };
    await app.prisma.partnerImportedCode.create({
      data: { ...oldCode, partnerId: partner.id, createdById: accountant.user.id },
    });
    expect((await post(`/partners/${partner.id}/old-codes/remove`, oldCode)).status).toBe(200);
    // Neither changes the data: a sight of the numbers, a refusal and an export.
    const viewer = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    expect((await post(`/partners/${partner.id}/reveal`, {})).status).toBe(200);
    expect((await post(`/partners/${partner.id}/reveal`, {}, viewer)).status).toBe(403);
    expect((await post('/partners/export', {})).status).toBe(200);

    const history = await historyOf(partner);

    expect(history.map(said)).toEqual([
      [Update, Partner, null, [change(Field.OldCode, oldCode.code, null)]],
      [Update, CompanySetting, 'Mindra', [change(Field.PayableCreditDays, '45', null)]],
      [
        Update,
        Partner,
        null,
        [change(Field.Status, EPartnerStatus.Active, EPartnerStatus.Inactive)],
      ],
      [Update, Partner, null, [change(Field.DefaultPayableCreditDays, null, '60')]],
      [Update, CompanySetting, 'Mindra', [change(Field.PayableCreditDays, '30', '45')]],
      [Update, CompanySetting, 'Mindra', [change(Field.PayableCreditDays, null, '30')]],
      [Delete, Alias, alias.name, [change(Field.Alias, alias.name, null)]],
      [Create, Alias, alias.name, [change(Field.Alias, null, alias.name)]],
      [
        Create,
        Partner,
        null,
        [
          change(Field.Code, null, 'DT00125'),
          change(Field.Name, null, 'Công ty TNHH Vật tư Minh An'),
          change(Field.Kind, null, EPartnerKind.Organization),
          change(Field.IsForeign, null, true),
          change(Field.IsCustomer, null, true),
          change(Field.IsSupplier, null, false),
          change(Field.Source, null, EPartnerSource.Manual),
          change(Field.Status, null, EPartnerStatus.Active),
        ],
      ],
    ]);
    expect(new Set(history.map(({ actorName }) => actorName))).toEqual(new Set(['Trần Kế Toán']));
  });

  it('shows an approved code change as one edit of the code, and no line of the requests (kiểm thêm 2)', async () => {
    const chiefAccountant = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
    const ceo = await registerAt(app, hoanLong, [CompanyRole.CEO], { name: 'Phó Tổng' });
    const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
    const send = async (newCode: string) =>
      partnerCodeChangeSchema.parse(
        (await post(`/partners/${partner.id}/code-changes`, { newCode, reason: 'Gọn mã' })).data,
      );
    const decide = async (id: string, verb: string, body: object, actor: ICompanyActor) => {
      expect((await post(`/partner-code-changes/${id}/${verb}`, body, actor)).status).toBe(200);
    };
    const withdrawn = await send('NCC-06');
    await decide(withdrawn.id, 'withdraw', {}, accountant);
    const rejected = await send('NCC-07');
    const role = CompanyRole.CHIEF_ACCOUNTANT;
    await decide(rejected.id, 'reject', { role, reason: 'Mã cũ đã in' }, chiefAccountant);
    const approved = await send('DT00125A');
    await decide(approved.id, 'approve', { role }, chiefAccountant);
    await decide(approved.id, 'approve', { role: CompanyRole.CEO }, ceo);

    const [latest, ...earlier] = await historyOf(partner);

    expect(latest && said(latest)).toEqual([
      Update,
      Partner,
      null,
      [change(Field.Code, 'DT00125', 'DT00125A')],
    ]);
    expect(latest?.actorName).toBe('Phó Tổng');
    expect(earlier.map(({ act }) => act)).toEqual([Create]);
  });

  it('masks every number of a person for everyone, whoever may show them on the page (kiểm thêm 3)', async () => {
    const viewer = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const person = await create({
      code: 'NCC-05',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      taxCode: '8001234567',
    });
    await edit(person, { taxCode: '8007654321' });
    const first = await addAccount(person, '0011004567890');
    await addAccount(person, '19033344447890');
    expect(
      (await app.api.delete(`/partners/${person.id}/bank-accounts/${first.id}`, as(accountant)))
        .status,
    ).toBe(204);

    for (const actor of [accountant, viewer]) {
      const history = await historyOf(person, actor);

      const [removed, newDefault, second, added, taxCode] = history;
      expect(removed).toMatchObject({ act: Delete, subjectName: '*********7890' });
      expect(removed?.changes).toContainEqual(change(Field.AccountNo, '*********7890', null));
      expect(newDefault && said(newDefault)).toEqual([
        Update,
        BankAccount,
        '**********7890',
        [change(Field.IsDefault, false, true)],
      ]);
      expect(second).toMatchObject({ act: Create, subjectName: '**********7890' });
      expect(added?.changes).toContainEqual(change(Field.AccountNo, null, '*********7890'));
      expect(taxCode?.changes).toEqual([change(Field.TaxCode, '******4567', '******4321')]);
      expect(history.at(-1)?.changes).toContainEqual(
        change(Field.IdentityNo, null, '********2345'),
      );
      for (const number of [
        '001090012345',
        '8001234567',
        '8007654321',
        '0011004567890',
        '19033344447890',
      ]) {
        expect(JSON.stringify(history)).not.toContain(number);
      }
    }
  });

  it('keeps the numbers of a person masked once the partner is an organization', async () => {
    const viewer = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const person = await create({
      code: 'NCC-05',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
    });
    const removed = await addAccount(person, '0011004567890');
    await addAccount(person, '19033344447890');
    const accountPath = `/partners/${person.id}/bank-accounts/${removed.id}`;
    expect((await app.api.delete(accountPath, as(accountant))).status).toBe(204);
    // The merge brings the ID number of the other one (QT-13.3 f).
    const other = await create({
      code: 'NCC-06',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '079090054321',
    });
    await mergeThroughSuggestion(app, person, other, 'Đã xem hai giấy tờ');

    await edit(person, { kind: EPartnerKind.Organization, taxCode: '0101234567' });
    await addAccount(person, '0999000111222');

    const history = await historyOf(person, viewer);
    const numbered = history
      .filter(({ subject }) => subject === BankAccount)
      .map(({ act, subjectName }) => [act, subjectName]);
    expect(numbered).toEqual([
      // Its own, to compare when paying (QT-34 d).
      [Create, '0999000111222'],
      [Delete, '*********7890'],
      [Update, '**********7890'],
      [Create, '**********7890'],
      [Create, '*********7890'],
    ]);
    const told = JSON.stringify(history);
    for (const number of ['001090012345', '079090054321', '0011004567890', '19033344447890']) {
      expect(told).not.toContain(number);
    }
    expect(told).toContain('********4321');
  });

  it('keeps the row of a company the viewer has no View cell at, without its values (kiểm thêm 6)', async () => {
    const director = await registerAt(app, mindra, [CompanyRole.CEO]);
    const partner = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
    await putSetting(accountant, partner, hoanLong, { receivableCreditDays: 45 });
    await putSetting(accountant, partner, hoanLong, { receivableCreditDays: 60 });
    await putSetting(accountant, partner, mindra, { receivableCreditDays: 15 });

    const history = (await historyOf(partner, director)).slice(0, 3);

    expect(history.map(said)).toEqual([
      [Update, CompanySetting, 'Mindra', [change(Field.ReceivableCreditDays, null, '15')]],
      [Update, CompanySetting, 'Công ty Hoàn Long', null],
      [Update, CompanySetting, 'Công ty Hoàn Long', null],
    ]);
    expect(history[1]).toMatchObject({ actorName: 'Trần Kế Toán' });
    // The cell is read again on every request, and a company that stopped still counts.
    await grantRole(app, director.user.id, hoanLong.id, CompanyRole.CEO);
    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: ECompanyStatus.Inactive },
    });
    expect((await historyOf(partner, director))[1]?.changes).toEqual([
      change(Field.ReceivableCreditDays, '45', '60'),
    ]);
  });

  it('tells a merge on both partners, with what the one kept took over', async () => {
    const kept = await create({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' });
    const merged = await create({ code: 'DT00131', name: 'Cty Minh An', phone: '0243888000' });
    await addAccount(merged, '0011004567890');

    await mergeThroughSuggestion(app, kept, merged);

    const onKept = (await historyOf(kept)).map(said);
    expect(onKept).toContainEqual([
      Merge,
      Partner,
      null,
      [change(Field.MergedPartner, null, 'DT00131 Cty Minh An')],
    ]);
    expect(onKept).toContainEqual([
      Create,
      Alias,
      'Cty Minh An',
      [change(Field.Alias, null, 'Cty Minh An')],
    ]);
    expect(onKept.map(([act, subject, name]) => [act, subject, name])).toContainEqual([
      Create,
      BankAccount,
      '0011004567890',
    ]);
    const [latest] = await historyOf(merged);
    expect(latest && said(latest)).toEqual([
      Merge,
      Partner,
      null,
      [
        change(Field.Status, EPartnerStatus.Active, EPartnerStatus.Merged),
        change(Field.MergedInto, null, 'DT00125 Công ty TNHH Vật tư Minh An'),
      ],
    ]);
  });

  it('names what was deleted since as the log last knew it', async () => {
    const group = partnerGroupSchema.parse(
      (await post('/partner-groups', { code: 'VT', name: 'Vật tư' })).data,
    );
    const groupPath = `/partner-groups/${group.id}`;
    const renamed = partnerGroupSchema.parse(
      (
        await app.api.patch(groupPath, {
          ...as(accountant),
          body: { name: 'Vật tư xây dựng', expectedUpdatedAt: group.updatedAt },
        })
      ).data,
    );
    const partner = await create({ code: 'NCC-01', name: 'Cty Hà An', groupIds: [group.id] });
    const account = await addAccount(partner, '0011004567890');
    const path = `/partners/${partner.id}/bank-accounts/${account.id}`;
    await app.api.patch(path, { ...as(accountant), body: { accountHolder: 'CTY HA AN' } });
    expect((await app.api.delete(path, as(accountant))).status).toBe(204);
    await edit(partner, { groupIds: [] });
    const deletion = `${groupPath}?expectedUpdatedAt=${renamed.updatedAt}`;
    expect((await app.api.delete(deletion, as(accountant))).status).toBe(204);

    const [emptied, removed, holder] = await historyOf(partner);

    expect(emptied && said(emptied)).toEqual([
      Update,
      Partner,
      null,
      [change(Field.Groups, 'VT Vật tư xây dựng', null)],
    ]);
    expect(removed).toMatchObject({ act: Delete, subject: BankAccount });
    expect(holder && said(holder)).toEqual([
      Update,
      BankAccount,
      '0011004567890',
      [change(Field.AccountHolder, 'NGUYEN VAN AN', 'CTY HA AN')],
    ]);
  });

  it('names the import a partner came from, and none for one a row was linked to', async () => {
    const existing = await create({ code: 'NCC-01', name: 'Cty Hà An' });
    const uploaded = partnerImportSchema.parse(
      (
        await post('/partner-imports', {
          fileName: 'DanhBaDoiTac-MISA.xlsx',
          rows: [
            {
              rowNumber: 2,
              cells: {
                [EPartnerImportColumn.Code]: 'NK002',
                [EPartnerImportColumn.Name]: 'Công ty Hàng 2',
                [EPartnerImportColumn.Kind]: 'Tổ chức',
                [EPartnerImportColumn.TaxCode]: '0300000002',
                [EPartnerImportColumn.IsCustomer]: 'Có',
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
        result: EPartnerImportRowResult.Imported,
        checkedAt: new Date(),
        partnerId: existing.id,
      },
    });

    expect((await historyOf(existing)).map(({ importName }) => importName)).toEqual([null]);
    const [added, ...others] = await historyOf(imported);

    expect(others).toEqual([]);
    expect(added).toMatchObject({
      act: Create,
      actorName: 'Trần Kế Toán',
      importName: 'DanhBaDoiTac-MISA.xlsx',
    });
    expect(added?.changes).toContainEqual(change(Field.Source, null, EPartnerSource.Excel));
  });

  it('answers 45 changes in pages of 20, 20 and 5 while someone goes on editing', async () => {
    const partner = await create({ code: 'NCC-01', name: 'Cty Hà An' });
    await logEdits(
      partner,
      Array.from({ length: 44 }, (_, index) => `lần ${index}`),
    );

    const first = await pageOf(partner, '?page=1&limit=20');
    await edit(partner, { note: 'Sửa giữa chừng' });
    const upTo = first.data[0]?.id ?? '';
    const second = await pageOf(partner, `?page=2&limit=20&upTo=${upTo}`);
    const third = await pageOf(partner, `?page=3&limit=20&upTo=${upTo}`);

    const pages = [first, second, third];
    expect(pages.map(({ data }) => data.length)).toEqual([20, 20, 5]);
    expect(pages.map(({ meta }) => [meta.total, meta.totalPages])).toEqual([
      [45, 3],
      [45, 3],
      [45, 3],
    ]);
    const rows = pages.flatMap(({ data }) => data);
    expect(new Set(rows.map(({ id }) => id)).size).toBe(45);
    expect(rows.at(-1)?.act).toBe(Create);
    expect((await pageOf(partner, '?limit=20')).meta.total).toBe(46);
  });

  it('keeps the days asked for, both included, counted in Vietnam time', async () => {
    const partner = await create({ code: 'NCC-01', name: 'Cty Hà An' });
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout'] });
    const moments = [
      '2027-01-05T16:59:00.000Z',
      '2027-01-05T17:00:00.000Z',
      '2027-01-07T03:00:00.000Z',
    ];
    try {
      for (const moment of moments) {
        jest.setSystemTime(new Date(moment));
        await logEdits(partner, [moment]);
      }
    } finally {
      jest.useRealTimers();
    }
    const [lateOnFifth, midnightOfSixth, onSeventh] = moments;
    const momentsOf = async (query: string) =>
      (await pageOf(partner, query)).data.map(({ occurredAt }) => occurredAt);

    expect(await momentsOf('?from=2027-01-05&to=2027-01-05')).toEqual([lateOnFifth]);
    expect(await momentsOf('?from=2027-01-06')).toEqual([onSeventh, midnightOfSixth]);
    expect((await pageOf(partner, '?from=2027-01-05&to=2027-01-06')).meta.total).toBe(2);
    const wrong = await app.api.get(`/partners/${partner.id}/history?from=31/06/2027`, {
      ...as(accountant),
    });
    expect(wrong.status).toBe(400);
  });

  it('is read with the View cell of the directory, and of a partner that is there', async () => {
    const cashier = await registerAt(app, hoanLong, [CompanyRole.CASHIER]);
    const partner = await create({ code: 'DT00019', name: 'Cty Hà An' });
    const path = `/partners/${partner.id}/history`;
    expect((await app.api.get(path, as(cashier))).status).toBe(403);
    expect((await app.api.get('/partners/khong-phai-id/history', as(accountant))).status).toBe(400);
    expect((await app.api.delete(`/partners/${partner.id}`, as(accountant))).status).toBe(204);

    for (const gone of [path, `/partners/${partner.id}`]) {
      const reply = await app.api.get(gone, as(accountant));
      expect(reply.status).toBe(404);
      // The page names the partner by its code (MSG-CHUNG-11).
      expect(reply.body).toMatchObject({ mentions: ['DT00019'] });
    }
    const unknown = await app.api.get(`/partners/${accountant.user.id}/history`, as(accountant));
    expect(unknown.status).toBe(404);
    expect(unknown.body).not.toHaveProperty('mentions');
  });

  it('reads the log through the index made for it, however long the log', async () => {
    await app.prisma.$executeRaw`
      INSERT INTO "audit_logs"
        ("seq", "occurredAt", "action", "objectType", "objectId", "after", "source", "hash")
      SELECT 1000 + n, now(), 'CREATE', 'PARTNER_ALIAS', 'pa-' || n,
        jsonb_build_object('partnerId', 'pt-' || n / 4), 'USER', repeat('0', 64)
      FROM generate_series(1, 5000) AS n`;
    await app.prisma.$executeRaw`ANALYZE "audit_logs"`;

    const plan = await app.prisma.$queryRaw(
      Prisma.sql`EXPLAIN ${composeLoggedChildrenQuery('pt-7')}`,
    );

    expect(await app.prisma.$queryRaw(composeLoggedChildrenQuery('pt-7'))).toHaveLength(4);
    const lines = z.array(z.strictObject({ 'QUERY PLAN': z.string() })).parse(plan);
    expect(lines.map((line) => line['QUERY PLAN']).join('\n')).toContain(
      'audit_logs_partner_child_idx',
    );
  });
});
