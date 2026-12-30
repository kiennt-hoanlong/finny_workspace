import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPartnerCodeChangeStatus,
  EPartnerImportColumn,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerMergeSuggestionStatus,
  EPartnerStatus,
  FOREIGN_BANK_CODE,
  IBank,
  IPartner,
  IPartnerCodeChange,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { PiiCipherService } from '../src/common/crypto/pii-cipher.service';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  createPartnerMergeSuggestionResultSchema,
  partnerCodeChangeSchema,
  partnerGroupSchema,
  partnerImportSchema,
  partnerSchema,
  savedPartnerBankAccountSchema,
} from './support/schemas';

const { Partner, PartnerAlias, PartnerBankAccount, PartnerCodeChange, PartnerGroup } =
  EAuditObjectType;
const { Create, Update, Delete, Approve } = EAuditAction;

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

describe('FIN-03 QT-18: every operation on partners is logged, before and after', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const post = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.post(path, { ...as(actor), body });

  const patch = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.patch(path, { ...as(actor), body });

  const create = async (body: Record<string, unknown>): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody(body));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  /** The lines of FIN-03 so far, oldest first, without the refusals. */
  const lines = (where: Prisma.AuditLogWhereInput = {}) =>
    app.prisma.auditLog.findMany({
      where: { module: EAuditModule.Fin03, action: { not: EAuditAction.Rejected }, ...where },
      orderBy: { seq: 'asc' },
      select: {
        action: true,
        objectType: true,
        objectId: true,
        actorId: true,
        companyId: true,
        traceId: true,
        before: true,
        after: true,
      },
    });

  /** Every line of the log as stored, in one text: what someone reading the table would see. */
  const storedLog = async (): Promise<string> => {
    const [raw] = await app.prisma.$queryRaw<{ lines: string | null }[]>`
      SELECT json_agg(l)::text AS lines FROM "audit_logs" l`;
    if (!raw?.lines) {
      throw new Error('The log has no line');
    }
    return raw.lines;
  };

  const bankOf = async (code: string): Promise<IBank> => {
    const banks = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const bank = banks.find((candidate) => candidate.code === code);
    if (!bank) {
      throw new Error(`The bank catalogue has no ${code}`);
    }
    return bank;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
  });

  afterAll(() => app.close());

  it('logs a partner added and changed, field by field, with its alias, group and accounts', async () => {
    const group = partnerGroupSchema.parse(
      (await post('/partner-groups', { code: 'VPP', name: 'Văn phòng phẩm' })).data,
    );
    const renamed = { name: 'VP phẩm', expectedUpdatedAt: group.updatedAt };
    expect((await patch(`/partner-groups/${group.id}`, renamed)).status).toBe(200);
    const partner = await create({ code: 'KH-01', name: 'Cty Sao Mai', groupIds: [group.id] });
    const path = `/partners/${partner.id}`;
    expect((await patch(path, { name: 'Cty Sao Mai Việt Nam' })).status).toBe(200);
    // The same values again change nothing, and log nothing.
    expect((await patch(path, { name: 'Cty Sao Mai Việt Nam' })).status).toBe(200);
    expect((await patch(path, { status: EPartnerStatus.Inactive })).status).toBe(200);
    expect((await patch(path, { status: EPartnerStatus.Active })).status).toBe(200);
    expect((await post(`${path}/aliases`, { name: 'Sao Mai Group' })).status).toBe(200);
    const [bank] = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const addAccount = async (accountNo: string, isDefault: boolean) =>
      savedPartnerBankAccountSchema.parse(
        (
          await post(`${path}/bank-accounts`, {
            bankId: bank?.id,
            accountNo,
            accountHolder: 'SAO MAI',
            isDefault,
          })
        ).data,
      );
    const first = await addAccount('0011004567890', false);
    const second = await addAccount('0022004567890', true);
    const removed = await app.api.delete(`${path}/bank-accounts/${second.id}`, as(accountant));
    expect(removed.status).toBe(204);

    const logged = await lines();

    expect(
      logged.map(({ action, objectType, before, after }) => [action, objectType, before, after]),
    ).toMatchObject([
      [Create, PartnerGroup, null, { code: 'VPP', name: 'Văn phòng phẩm', isActive: true }],
      [Update, PartnerGroup, { name: 'Văn phòng phẩm' }, { name: 'VP phẩm' }],
      [Create, Partner, null, { code: 'KH-01', name: 'Cty Sao Mai', groupIds: [group.id] }],
      [Update, Partner, { name: 'Cty Sao Mai' }, { name: 'Cty Sao Mai Việt Nam' }],
      [Update, Partner, { status: EPartnerStatus.Active }, { status: EPartnerStatus.Inactive }],
      [Update, Partner, { status: EPartnerStatus.Inactive }, { status: EPartnerStatus.Active }],
      [Create, PartnerAlias, null, { partnerId: partner.id, name: 'Sao Mai Group' }],
      // The first account is the default; the second takes the flag, and hands it back.
      [Create, PartnerBankAccount, null, { partnerId: partner.id, isDefault: true }],
      [Update, PartnerBankAccount, { isDefault: true }, { isDefault: false }],
      [Create, PartnerBankAccount, null, { partnerId: partner.id, isDefault: true }],
      [Update, PartnerBankAccount, { isDefault: false }, { isDefault: true }],
      [Delete, PartnerBankAccount, { partnerId: partner.id, isDefault: true }, null],
    ]);
    // A line holds what changed, and only that.
    expect(Object.keys(logged[3]?.after ?? {})).toEqual(['name']);
    expect(logged.map(({ objectId }) => objectId).slice(7)).toEqual([
      first.id,
      first.id,
      second.id,
      first.id,
      second.id,
    ]);
    expect(new Set(logged.map(({ actorId }) => actorId))).toEqual(new Set([accountant.user.id]));
    // QT-34: an account number is never in the log in clear.
    expect(JSON.stringify(logged)).not.toContain('0011004567890');
  });

  it('logs each change of an account, made inactive and active again, with the fields before and after (QT-18)', async () => {
    const partner = await create({
      code: 'DT00125',
      name: 'Công ty TNHH Vật tư Minh An',
      taxCode: '0101234567',
    });
    const path = `/partners/${partner.id}/bank-accounts`;
    const holder = 'CONG TY TNHH VAT TU MINH AN';
    const addAccount = async (bankCode: string, accountNo: string, branch: string | null) => {
      const reply = await post(path, {
        bankId: (await bankOf(bankCode)).id,
        accountNo,
        accountHolder: holder,
        branch,
      });
      expect(reply.status).toBe(201);
      return savedPartnerBankAccountSchema.parse(reply.data);
    };
    const vietcombank = await addAccount('VCB', '0011004567890', 'Hà Nội');
    const techcombank = await addAccount('TCB', '19034567890123', null);

    const changes = [
      await patch(`${path}/${vietcombank.id}`, {
        accountHolder: 'NGUYEN VAN AN',
        branch: 'Hoàn Kiếm',
      }),
      await patch(`${path}/${techcombank.id}`, { isActive: false }),
      await patch(`${path}/${techcombank.id}`, { isActive: true }),
    ];

    expect(changes.map(({ status }) => status)).toEqual([200, 200, 200]);
    const ofPartner = { partnerId: partner.id };
    // One line a change, holding the fields it changed and only those.
    expect(
      (await lines({ objectType: PartnerBankAccount, action: Update })).map(
        ({ objectId, actorId, before, after }) => [objectId, actorId, before, after],
      ),
    ).toEqual([
      [
        vietcombank.id,
        accountant.user.id,
        { ...ofPartner, accountHolder: holder, branch: 'Hà Nội' },
        { ...ofPartner, accountHolder: 'NGUYEN VAN AN', branch: 'Hoàn Kiếm' },
      ],
      [
        techcombank.id,
        accountant.user.id,
        { ...ofPartner, isActive: true },
        { ...ofPartner, isActive: false },
      ],
      [
        techcombank.id,
        accountant.user.id,
        { ...ofPartner, isActive: false },
        { ...ofPartner, isActive: true },
      ],
    ]);
    // QT-34: neither number is in the log in clear, the lines that added them included.
    const stored = await storedLog();
    for (const accountNo of ['0011004567890', '19034567890123']) {
      expect(stored).not.toContain(accountNo);
    }
  });

  it('logs the bank typed in at "Ngân hàng nước ngoài" on the line that adds the account (QT-18, QT-27.1 d)', async () => {
    const mueller = await create({ code: 'NCC-DE01', name: 'Mueller GmbH', isForeign: true });
    const foreign = await bankOf(FOREIGN_BANK_CODE);
    const iban = 'DE89370400440532013000';

    const reply = await post(`/partners/${mueller.id}/bank-accounts`, {
      bankId: foreign.id,
      foreignBank: { name: ' Deutsche Bank ', swiftCode: 'deut deff' },
      accountNo: 'de89370400440532013000',
      accountHolder: 'MUELLER GMBH',
    });

    expect(reply.status).toBe(201);
    const account = savedPartnerBankAccountSchema.parse(reply.data);
    expect(await lines({ objectType: PartnerBankAccount })).toMatchObject([
      {
        action: Create,
        objectId: account.id,
        actorId: accountant.user.id,
        before: null,
        after: {
          partnerId: mueller.id,
          bankId: foreign.id,
          foreignBankName: 'Deutsche Bank',
          foreignSwiftCode: 'DEUTDEFF',
          accountNo: expect.any(String) as string,
          accountHolder: 'MUELLER GMBH',
          isDefault: true,
        },
      },
    ]);
    // QT-34: the IBAN is kept encrypted, never in clear.
    expect(await storedLog()).not.toContain(iban);
  });

  it("logs a person's ID number and tax code encrypted, an organization's tax code as it is (QT-34)", async () => {
    const person = await create({
      code: 'NCC-05',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      taxCode: '8001234567',
    });
    await create({ code: 'KH-02', name: 'Cty Sao Mai', taxCode: '0101234567' });
    expect((await patch(`/partners/${person.id}`, { taxCode: '8007654321' })).status).toBe(200);

    const stored = await storedLog();
    for (const value of ['001090012345', '8001234567', '8007654321']) {
      expect(stored).not.toContain(value);
    }
    const [added, organization, changed] = await lines({ objectType: Partner });
    const cipher = app.get(PiiCipherService);
    const decrypted = (values: Prisma.JsonValue | undefined, field: string): unknown => {
      const value =
        typeof values === 'object' && values !== null && !Array.isArray(values)
          ? values[field]
          : undefined;
      return typeof value === 'string' ? cipher.decrypt(value) : value;
    };

    expect(decrypted(added?.after, 'identityNo')).toBe('001090012345');
    expect(decrypted(added?.after, 'personalTaxCode')).toBe('8001234567');
    expect(added?.after).not.toHaveProperty('taxCode');
    expect(organization?.after).toMatchObject({ taxCode: '0101234567' });
    expect(organization?.after).not.toHaveProperty('personalTaxCode');
    expect([
      decrypted(changed?.before, 'personalTaxCode'),
      decrypted(changed?.after, 'personalTaxCode'),
    ]).toEqual(['8001234567', '8007654321']);
  });

  it('logs a code change request sent, decided and withdrawn, and the code it gives', async () => {
    const chiefAccountant = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
    const ceo = await registerAt(app, hoanLong, [CompanyRole.CEO]);
    const send = async (partner: IPartner, newCode: string): Promise<IPartnerCodeChange> =>
      partnerCodeChangeSchema.parse(
        (await post(`/partners/${partner.id}/code-changes`, { newCode, reason: 'Gọn mã' })).data,
      );
    const decide = (change: IPartnerCodeChange, verb: string, body: object, actor: ICompanyActor) =>
      post(`/partner-code-changes/${change.id}/${verb}`, body, actor);
    const approved = await send(await create({ code: 'DT00126', name: 'Cty Hồng Hà' }), 'NCC-05');
    const withdrawn = await send(await create({ code: 'DT00127', name: 'Cty Hà An' }), 'NCC-06');
    const rejected = await send(await create({ code: 'DT00128', name: 'Cty An Phú' }), 'NCC-07');
    const { ChiefAccountant, Ceo } = ECompanyRole;
    expect(
      (await decide(approved, 'approve', { role: ChiefAccountant }, chiefAccountant)).status,
    ).toBe(200);
    expect((await decide(approved, 'approve', { role: Ceo }, ceo)).status).toBe(200);
    expect((await decide(withdrawn, 'withdraw', {}, accountant)).status).toBe(200);
    expect(
      (
        await decide(
          rejected,
          'reject',
          { role: ChiefAccountant, reason: 'Mã cũ đã in' },
          chiefAccountant,
        )
      ).status,
    ).toBe(200);
    const { Pending, Approved, Withdrawn, Rejected } = EPartnerCodeChangeStatus;

    const logged = await lines({
      objectType: { in: [PartnerCodeChange, Partner] },
      action: { not: Create },
    });
    const requestLines = await lines({ objectType: PartnerCodeChange, action: Create });

    expect(requestLines).toMatchObject(
      [approved, withdrawn, rejected].map((change) => ({
        objectId: change.id,
        companyId: hoanLong.id,
        actorId: accountant.user.id,
        after: { oldCode: change.oldCode, newCode: change.newCode, reason: 'Gọn mã' },
      })),
    );
    expect(
      logged.map(({ action, objectId, before, after }) => [action, objectId, before, after]),
    ).toMatchObject([
      [Approve, approved.id, { status: Pending }, { status: Pending, role: ChiefAccountant }],
      [Approve, approved.id, { status: Pending }, { status: Approved, role: Ceo }],
      [Update, approved.partner.id, { code: 'DT00126' }, { code: 'NCC-05' }],
      [Update, withdrawn.id, { status: Pending }, { status: Withdrawn }],
      [Update, rejected.id, { status: Pending }, { status: Rejected, rejectReason: 'Mã cũ đã in' }],
    ]);
    expect(logged.map(({ actorId }) => actorId)).toEqual([
      chiefAccountant.user.id,
      ceo.user.id,
      ceo.user.id,
      accountant.user.id,
      chiefAccountant.user.id,
    ]);
  });

  it('ties together the lines of a merge, and logs an import with the partners it adds', async () => {
    const kept = await create({ code: 'KH-01', name: 'Cty Sao Mai', isCustomer: true });
    const merged = await create({ code: 'KH-02', name: 'Cty Sao Mai HN', isSupplier: true });
    const [bank] = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const account = savedPartnerBankAccountSchema.parse(
      (
        await post(`/partners/${merged.id}/bank-accounts`, {
          bankId: bank?.id,
          accountNo: '19033344447890',
          accountHolder: 'SAO MAI HN',
        })
      ).data,
    );
    const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(
      (
        await post('/partner-merge-suggestions', {
          firstPartnerId: merged.id,
          secondPartnerId: kept.id,
        })
      ).data,
    );
    const confirmed = await post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
      keepPartnerId: kept.id,
      typedCode: 'KH-02',
    });
    expect(confirmed.status).toBe(200);

    const [approval] = await lines({ action: Approve });
    const merge = await lines({ traceId: approval?.traceId });

    expect(
      merge.map(({ action, objectType, before, after }) => [action, objectType, before, after]),
    ).toMatchObject([
      [Update, Partner, { isSupplier: false }, { isSupplier: true }],
      [
        Update,
        Partner,
        { status: EPartnerStatus.Active, mergedIntoId: null },
        { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
      ],
      [Create, PartnerBankAccount, null, { partnerId: kept.id, isDefault: false }],
      [Create, PartnerAlias, null, { partnerId: kept.id, name: 'Cty Sao Mai HN' }],
      [
        Approve,
        EAuditObjectType.PartnerMergeSuggestion,
        { status: EPartnerMergeSuggestionStatus.Pending },
        {
          status: EPartnerMergeSuggestionStatus.Merged,
          keptPartnerId: kept.id,
          mergedPartnerId: merged.id,
        },
      ],
    ]);
    const objectIds = merge.map(({ objectId }) => objectId);
    expect([objectIds[0], objectIds[1], objectIds[4]]).toEqual([kept.id, merged.id, suggestion.id]);
    // The account moved is a copy on the partner kept.
    expect(objectIds[2]).not.toBe(account.id);

    const uploaded = await post('/partner-imports', {
      fileName: 'DanhBaDoiTac.xlsx',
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
    });
    expect(uploaded.status).toBe(201);
    const { id: importId } = partnerImportSchema.parse(uploaded.data);
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const found = partnerImportSchema.parse(
        (await app.api.get(`/partner-imports/${importId}`, as(accountant))).data,
      );
      if (found.status === EPartnerImportStatus.Completed) {
        break;
      }
      await pause(50);
    }

    expect(await lines({ objectType: EAuditObjectType.PartnerImport })).toMatchObject([
      { action: Create, objectId: importId, actorId: accountant.user.id, after: { totalRows: 1 } },
    ]);
    // The run adds the partner on behalf of the person who uploaded the file.
    expect(await lines({ traceId: importId })).toMatchObject([
      {
        action: Create,
        objectType: Partner,
        actorId: accountant.user.id,
        after: { code: 'NK002', name: 'Công ty Hàng 2' },
      },
    ]);
  });
});
