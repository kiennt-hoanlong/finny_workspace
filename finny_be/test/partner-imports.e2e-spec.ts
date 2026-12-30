import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerDuplicateSignal,
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSearchMatchField,
  EPartnerSource,
  EPartnerStatus,
  EPermissionAction,
  IPartner,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerImportRowInput,
  IResolvedPartnerImportRow,
  IWorkingCompany,
  maskPartnerNumber,
  PARTNER_IMPORT_CELL_MAX_LENGTH,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH,
  TPartnerImportCells,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { PartnerImportRunner } from '../src/modules/partners/partner-import.runner';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  fieldsRejectedSchema,
  loginResultSchema,
  mentionsSchema,
  pageMetaSchema,
  partnerBankAccountSchema,
  partnerCodeChangeSchema,
  partnerGroupSchema,
  partnerImportPendingRowSchema,
  partnerImportRowSchema,
  partnerImportSchema,
  partnerListItemSchema,
  partnerMergeSuggestionSchema,
  partnerMergeSuggestionSummarySchema,
  partnerProvenanceSchema,
  partnerSchema,
  resolvedPartnerImportRowSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 3;

const { Imported, Error: InError, Skipped, Pending } = EPartnerImportRowResult;
const { Code, Name, Kind, IsForeign, TaxCode, IsCustomer, IsSupplier, IdentityNo, Note } =
  EPartnerImportColumn;
const { GroupCodes } = EPartnerImportColumn;
const { BankShortName, BankAccountNo, BankAccountHolder, BankBranch } = EPartnerImportColumn;

interface ISignedIn {
  id: string;
  token: string;
  /** The working company, sent with each write (FIN-01 QT-08 d). */
  companyId: string;
}

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** An organization in Vietnam of a file: `NK037` named "Công ty Hàng 37", its own tax code. */
const organizationRow = (
  rowNumber: number,
  change: TPartnerImportCells = {},
): IPartnerImportRowInput => ({
  rowNumber,
  cells: {
    [Code]: `NK${String(rowNumber).padStart(3, '0')}`,
    [Name]: `Công ty Hàng ${rowNumber}`,
    [Kind]: 'Tổ chức',
    [TaxCode]: `0300000${String(rowNumber).padStart(3, '0')}`,
    [IsCustomer]: 'Có',
    ...change,
  },
});

/** Row 50 of P0-S4: "Cty Minh An", no code, the tax code of DT00125. */
const minhAnRow = (rowNumber = 1, change: TPartnerImportCells = {}): IPartnerImportRowInput => ({
  rowNumber,
  cells: {
    [Name]: 'Cty Minh An',
    [Kind]: 'Tổ chức',
    [TaxCode]: '0101234567',
    [IsSupplier]: 'Có',
    ...change,
  },
});

describe('FIN-03 UC 4.6: importing partners from Excel', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  /** An accountant of Hoàn Long: "Không phải, thêm đối tác mới" remembers the pair (QT-22 e). */
  let accountant: ISignedIn;
  /** Not an accountant: "Không phải, thêm đối tác mới" leaves a suggestion waiting (QT-22 f). */
  let clerk: ISignedIn;
  /** "Công ty TNHH Vật tư Minh An", the partner of the examples. */
  let minhAn: IPartner;

  const signInAt = async (company: IWorkingCompany, role: CompanyRole): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: company.id, name: `Người ${role}` });
    await grantRole(app, user.id, company.id, role);
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    return { id: user.id, token: session.accessToken, companyId: company.id };
  };

  /** Another requester who may import: did not upload what `clerk` did, and may not edit partners. */
  const signInOtherClerk = (): Promise<ISignedIn> => signInAt(hoanLong, CompanyRole.REQUESTER);

  const get = (path: string, as: ISignedIn = clerk): Promise<IReply> =>
    app.api.get(path, { token: as.token });
  const post = (path: string, body: object, as: ISignedIn = clerk): Promise<IReply> =>
    app.api.post(path, { token: as.token, companyId: as.companyId, body });

  const createPartner = async (
    code: string,
    name: string,
    body: object = {},
  ): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody({ code, name, ...body }));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  /** The default account of the partner, at Techcombank: the number of a row is compared with it. */
  const addAccount = async ({ id: partnerId, name }: IPartner, accountNo: string) => {
    const bank = await app.prisma.bank.findFirstOrThrow({ where: { shortName: 'Techcombank' } });
    await app.prisma.partnerBankAccount.create({
      data: { partnerId, bankId: bank.id, accountNo, accountHolder: name, isDefault: true },
    });
  };

  const upload = (rows: IPartnerImportRowInput[], as: ISignedIn = clerk): Promise<IReply> =>
    post('/partner-imports', { fileName: 'DanhBaDoiTac.xlsx', rows }, as);

  /** Reads the import again until it ends, as the import page does. */
  const waitFor = async (id: string): Promise<IPartnerImport> => {
    for (let attempt = 0; attempt < 600; attempt += 1) {
      const found = partnerImportSchema.parse((await get(`/partner-imports/${id}`)).data);
      if (
        found.status === EPartnerImportStatus.Completed ||
        found.status === EPartnerImportStatus.Failed
      ) {
        return found;
      }
      await pause(50);
    }
    throw new Error(`Import ${id} did not end`);
  };

  const runImport = async (
    rows: IPartnerImportRowInput[],
    as: ISignedIn = clerk,
  ): Promise<IPartnerImport> => {
    const reply = await upload(rows, as);
    expect(reply.status).toBe(201);
    const created = partnerImportSchema.parse(reply.data);
    expect(created).toMatchObject({
      status: EPartnerImportStatus.Pending,
      totalRows: rows.length,
      importedCount: 0,
      pendingCount: 0,
    });
    return waitFor(created.id);
  };

  const rowsOf = async (id: string, query = ''): Promise<IPartnerImportRow[]> => {
    const reply = await get(`/partner-imports/${id}/rows${query}`);
    expect(reply.status).toBe(200);
    return z.array(partnerImportRowSchema).parse(reply.data);
  };

  /** "Dòng chưa thêm được tài khoản ngân hàng": the row, its partner, and what was wrong. */
  const accountNotesOf = async (id: string, query = '') => {
    const reply = await get(`/partner-imports/${id}/account-notes${query}`);
    expect(reply.status).toBe(200);
    return z
      .array(partnerImportRowSchema)
      .parse(reply.data)
      .map(({ rowNumber, partner, accountNote }) => [rowNumber, partner?.code, accountNote]);
  };

  const pendingRowsOf = (id: string): Promise<IPartnerImportRow[]> =>
    rowsOf(id, `?result=${Pending}`);

  const pendingRowOf = async (id: string): Promise<IPartnerImportRow> => {
    const [row, ...others] = await pendingRowsOf(id);
    expect(others).toEqual([]);
    if (!row) {
      throw new Error(`Import ${id} has no row waiting`);
    }
    return row;
  };

  const resolve = (row: IPartnerImportRow, body: object, as: ISignedIn = clerk): Promise<IReply> =>
    post(`/partner-import-rows/${row.id}/resolve`, body, as);

  /** "Dùng đối tác này" for a row waiting, and what it answers. */
  const useFor = async (
    row: IPartnerImportRow,
    partner: IPartner,
    as?: ISignedIn,
  ): Promise<IResolvedPartnerImportRow> => {
    const choice = { action: EPartnerImportRowAction.UseExisting, partnerId: partner.id };
    const reply = await resolve(row, choice, as);
    expect(reply.status).toBe(200);
    return resolvedPartnerImportRowSchema.parse(reply.data);
  };

  /** "Mã cũ" of the page of a partner. */
  const oldCodesOf = async ({ id }: Pick<IPartner, 'id'>) =>
    partnerProvenanceSchema.parse((await get(`/partners/${id}/provenance`)).data).oldCodes;

  /** What the directory finds for these words, and why. */
  const search = async (words: string) =>
    z
      .array(partnerListItemSchema)
      .parse((await get(`/partners?q=${encodeURIComponent(words)}`)).data)
      .map(({ code, searchMatches }) => [code, searchMatches]);

  /** The rows of an import as the "Dòng chờ chọn" tab lists them. */
  const tabRowsOf = async (id: string): Promise<IPartnerImportPendingRow[]> => {
    const reply = await get(`/partner-import-rows/pending?importId=${id}`);
    expect(reply.status).toBe(200);
    return z.array(partnerImportPendingRowSchema).parse(reply.data);
  };

  const partnerCount = (): Promise<number> => app.prisma.partner.count();

  /** Gives the partner another code, approved (UC 4.10): nobody else may take the old one (QT-01). */
  const changeCode = async (partner: IPartner, newCode: string): Promise<void> => {
    const chiefAccountant = await signInAt(hoanLong, CompanyRole.CHIEF_ACCOUNTANT);
    const ceo = await signInAt(hoanLong, CompanyRole.CEO);
    const sent = await post(
      `/partners/${partner.id}/code-changes`,
      { newCode, reason: 'Khớp mã bên MISA' },
      accountant,
    );
    const change = partnerCodeChangeSchema.parse(sent.data);
    const approvals = [
      await post(
        `/partner-code-changes/${change.id}/approve`,
        { role: ECompanyRole.ChiefAccountant },
        chiefAccountant,
      ),
      await post(`/partner-code-changes/${change.id}/approve`, { role: ECompanyRole.Ceo }, ceo),
    ];
    expect(approvals.map(({ status }) => status)).toEqual([200, 200]);
    expect(partnerSchema.parse((await get(`/partners/${partner.id}`)).data).code).toBe(newCode);
  };

  const deletePartner = async (partner: IPartner): Promise<void> => {
    const removed = await app.api.delete(`/partners/${partner.id}`, {
      token: accountant.token,
      companyId: accountant.companyId,
    });
    expect(removed.status).toBe(204);
  };

  /** The codes of the partners imports created, in order. */
  const importedCodes = async (): Promise<string[]> =>
    (
      await app.prisma.partner.findMany({
        where: { source: EPartnerSource.Excel },
        orderBy: { code: 'asc' },
        select: { code: true },
      })
    ).map(({ code }) => code);

  /** Every row of an import with its result, the rows not checked yet included. */
  const resultsOf = async (importId: string): Promise<[number, string | null][]> =>
    (
      await app.prisma.partnerImportRow.findMany({
        where: { importId },
        orderBy: { rowNumber: 'asc' },
        select: { rowNumber: true, result: true },
      })
    ).map(({ rowNumber, result }) => [rowNumber, result]);

  /**
   * Runs `work` while the database fails the write of partner NK003, as it does when its
   * connection drops in the middle of a row (UC 4.6 3a): the run meets a real database error. A
   * trigger raises it, and is gone again whatever `work` does.
   */
  const whileDatabaseFailsAtNk003 = async <T>(work: () => Promise<T>): Promise<T> => {
    const drop = async (): Promise<void> => {
      await app.prisma.$executeRaw`DROP TRIGGER IF EXISTS "e2e_fail_partner_write" ON "partners"`;
      await app.prisma.$executeRaw`DROP FUNCTION IF EXISTS "e2e_fail_partner_write"()`;
    };
    await drop();
    await app.prisma.$executeRaw`
      CREATE FUNCTION "e2e_fail_partner_write"() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW."code" = 'NK003' THEN
          RAISE EXCEPTION 'e2e: the connection to the database was lost';
        END IF;
        RETURN NEW;
      END $$`;
    await app.prisma.$executeRaw`
      CREATE TRIGGER "e2e_fail_partner_write" BEFORE INSERT ON "partners"
      FOR EACH ROW EXECUTE FUNCTION "e2e_fail_partner_write"()`;
    try {
      return await work();
    } finally {
      await drop();
    }
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    // A requester who may import: the choice of someone not an accountant (QT-22 f).
    await allowPartnerDirectory(app, { [ECompanyRole.Requester]: [EPermissionAction.Create] });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await signInAt(hoanLong, CompanyRole.ACCOUNTANT);
    clerk = await signInAt(hoanLong, CompanyRole.REQUESTER);
    minhAn = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An', {
      taxCode: '0101234567',
      isSupplier: true,
      address: '12 Láng Hạ, Đống Đa, Hà Nội',
    });
  });

  afterAll(() => app.close());

  it('P0-S4: imports a file row by row, each row with one result', async () => {
    const file = Array.from({ length: 120 }, (_, index) => organizationRow(index + 1));
    file[36] = {
      rowNumber: 37,
      cells: { [Code]: 'NK037', [Kind]: 'Tổ chức', [TaxCode]: '0300000037', [IsCustomer]: 'Có' },
    };
    file[87] = organizationRow(88, { [Code]: 'NK012' });
    file[49] = minhAnRow(50);

    const first = await runImport(file);

    expect(first).toMatchObject({
      source: EPartnerImportSource.Excel,
      fileName: 'DanhBaDoiTac.xlsx',
      createdBy: { id: clerk.id },
      status: EPartnerImportStatus.Completed,
      totalRows: 120,
      lastRowNumber: 120,
      importedCount: 117,
      errorCount: 1,
      skippedCount: 1,
      pendingCount: 1,
      failedAtRowNumber: null,
    });
    const rows = await rowsOf(first.id);
    expect(rows.map(({ rowNumber, result, reason }) => [rowNumber, result, reason])).toEqual([
      [37, InError, { code: EPartnerImportRowReason.Required, column: Name, value: null }],
      [
        50,
        Pending,
        { code: EPartnerImportRowReason.DuplicateSuggested, column: null, value: null },
      ],
      [88, Skipped, { code: EPartnerImportRowReason.CodeExists, column: null, value: null }],
    ]);
    const waiting = await pendingRowOf(first.id);
    expect(waiting.suggestions).toEqual([
      {
        partner: {
          id: minhAn.id,
          code: 'DT00125',
          name: 'Công ty TNHH Vật tư Minh An',
          taxCode: '0101234567',
          address: '12 Láng Hạ, Đống Đa, Hà Nội',
          status: EPartnerStatus.Active,
          isInternal: false,
        },
        signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
        matchedMerged: null,
      },
    ]);
    expect(await partnerCount()).toBe(1 + 117);
    expect(
      await app.prisma.partner.findUniqueOrThrow({
        where: { code: 'NK012' },
        select: { name: true, source: true },
      }),
    ).toEqual({ name: 'Công ty Hàng 12', source: EPartnerSource.Excel });

    const chosen = await resolve(waiting, {
      action: EPartnerImportRowAction.UseExisting,
      partnerId: minhAn.id,
    });

    expect(chosen.status).toBe(200);
    expect(resolvedPartnerImportRowSchema.parse(chosen.data)).toMatchObject({
      result: Skipped,
      reason: { code: EPartnerImportRowReason.UsedExisting, column: null, value: 'DT00125' },
      partner: { id: minhAn.id, code: 'DT00125' },
      savedAlias: 'Cty Minh An',
    });
    const kept = partnerSchema.parse((await get(`/partners/${minhAn.id}`)).data);
    expect(kept.aliases).toEqual(['Cty Minh An']);
    expect(await partnerCount()).toBe(1 + 117);

    const again = await runImport(file);

    expect(again).toMatchObject({
      status: EPartnerImportStatus.Completed,
      importedCount: 0,
      errorCount: 1,
      skippedCount: 118,
      pendingCount: 1,
    });
    expect(await partnerCount()).toBe(1 + 117);
    const [reason] = (await rowsOf(again.id, `?result=${Skipped}&limit=1`)).map(
      (row) => row.reason,
    );
    expect(reason?.code).toBe(EPartnerImportRowReason.CodeExists);
    expect((await pendingRowOf(again.id)).suggestions[0]?.signals).toEqual([
      EPartnerDuplicateSignal.TaxCode,
      EPartnerDuplicateSignal.SameName,
    ]);
  }, 120_000);

  it('adds an organization in Vietnam without its tax code, but none with a wrong one (UC 4.6 Kiểm thêm 7, QT-04 a, c)', async () => {
    const done = await runImport([
      organizationRow(1, { [TaxCode]: '' }),
      organizationRow(2, { [TaxCode]: '123' }),
    ]);

    expect(done).toMatchObject({ importedCount: 1, errorCount: 1 });
    expect(await rowsOf(done.id)).toMatchObject([
      {
        rowNumber: 2,
        result: InError,
        reason: { code: EPartnerImportRowReason.InvalidTaxCode, column: TaxCode },
      },
    ]);
    expect(await app.prisma.partner.findUniqueOrThrow({ where: { code: 'NK001' } })).toMatchObject({
      kind: EPartnerKind.Organization,
      isForeign: false,
      taxCode: null,
    });
    expect(await partnerCount()).toBe(1 + 1);
  });

  it('adds a waiting row without a tax code as a new partner (QT-04 a, QT-22 e)', async () => {
    const done = await runImport([minhAnRow(1, { [TaxCode]: '' })]);

    const added = await resolve(await pendingRowOf(done.id), {
      action: EPartnerImportRowAction.CreateNew,
    });

    expect(added.status).toBe(200);
    expect(resolvedPartnerImportRowSchema.parse(added.data)).toMatchObject({
      result: Imported,
      partner: { code: 'DT00126' },
    });
    expect(
      await app.prisma.partner.findUniqueOrThrow({ where: { code: 'DT00126' } }),
    ).toMatchObject({ name: 'Cty Minh An', taxCode: null });
  });

  it('tells a row with several faults the first group of them, and an "x" as neither Có nor Không (UC 4.6 step 1, step 4)', async () => {
    const done = await runImport([
      organizationRow(1, { [Code]: 'NK 001', [Name]: '', [IsCustomer]: '' }),
      organizationRow(2, { [Code]: 'N'.repeat(31), [IsCustomer]: 'Không' }),
      organizationRow(3, { [Code]: 'N'.repeat(31), [IsCustomer]: 'x' }),
      organizationRow(4, { [IsCustomer]: 'x' }),
    ]);

    expect(done).toMatchObject({ importedCount: 0, errorCount: 4 });
    const { Required, RoleRequired, CodeTooLong, InvalidValue } = EPartnerImportRowReason;
    expect((await rowsOf(done.id)).map(({ reason }) => reason)).toEqual([
      { code: Required, column: Name, value: null },
      { code: RoleRequired, column: null, value: null },
      { code: CodeTooLong, column: Code, value: null },
      { code: InvalidValue, column: IsCustomer, value: null },
    ]);
  });

  it('adds a row waiting since the release that took "x" for Có', async () => {
    const waiting = await pendingRowOf((await runImport([minhAnRow()])).id);
    await app.prisma.partnerImportRow.update({
      where: { id: waiting.id },
      data: { cells: { ...waiting.cells, [IsSupplier]: 'x', [IsForeign]: '0' } },
    });

    const added = await resolve(waiting, { action: EPartnerImportRowAction.CreateNew });

    expect(added.status).toBe(200);
    expect(resolvedPartnerImportRowSchema.parse(added.data).result).toBe(Imported);
    expect(
      await app.prisma.partner.findUniqueOrThrow({ where: { code: 'DT00126' } }),
    ).toMatchObject({ isCustomer: false, isSupplier: true, isForeign: false });
  });

  it('gives a row without a code the next DT code, and its bank account as the default one', async () => {
    // A migration loads the banks; the row is made here only if that list ever leaves it out.
    const bank = await app.prisma.bank.upsert({
      where: { code: 'VCB' },
      update: {},
      create: {
        code: 'VCB',
        name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
        shortName: 'Vietcombank',
      },
    });
    const done = await runImport([
      {
        rowNumber: 2,
        cells: {
          [Name]: 'Công ty CP In Hoa Sen',
          [Kind]: 'Tổ chức',
          [TaxCode]: '0108765432',
          [IsCustomer]: 'Có',
          [EPartnerImportColumn.BankShortName]: 'VIETCOMBANK',
          [EPartnerImportColumn.BankAccountNo]: 'minhan6868',
          [EPartnerImportColumn.BankAccountHolder]: 'CONG TY CP IN HOA SEN',
        },
      },
      {
        rowNumber: 5,
        cells: {
          [Name]: 'Trần Thị Bình',
          [Kind]: 'Cá nhân',
          [IsSupplier]: 'có',
          [IdentityNo]: '0010 8501 2345',
        },
      },
    ]);

    expect(done).toMatchObject({ importedCount: 2, totalRows: 2, lastRowNumber: 5 });
    const reply = await get(`/partner-imports/${done.id}/assigned-codes`);
    const assigned = z.array(partnerImportRowSchema).parse(reply.data);
    expect(z.object({ meta: pageMetaSchema }).parse(reply.body).meta.total).toBe(2);
    expect(
      assigned.map(({ rowNumber, partner, isCodeAssigned }) => [
        rowNumber,
        partner?.code,
        isCodeAssigned,
      ]),
    ).toEqual([
      [2, 'DT00126', true],
      [5, 'DT00127', true],
    ]);
    const [printer, person] = await Promise.all(
      ['DT00126', 'DT00127'].map((code) =>
        app.prisma.partner.findUniqueOrThrow({ where: { code } }),
      ),
    );
    expect(person).toMatchObject({ kind: EPartnerKind.Individual, identityNo: '001085012345' });
    expect(
      await app.prisma.partnerBankAccount.findMany({
        where: { partnerId: printer?.id },
        select: { bankId: true, accountNo: true, accountHolder: true, isDefault: true },
      }),
    ).toEqual([
      {
        bankId: bank.id,
        accountNo: 'MINHAN6868',
        accountHolder: 'CONG TY CP IN HOA SEN',
        isDefault: true,
      },
    ]);
    expect(await rowsOf(done.id)).toEqual([]);
  });

  it('adds a partner without its bank account when that is wrong, and lists the row with a note (QT-28 d)', async () => {
    const supplier = (rowNumber: number, code: string, name: string, change: TPartnerImportCells) =>
      organizationRow(rowNumber, {
        [Code]: code,
        [Name]: name,
        [IsCustomer]: '',
        [IsSupplier]: 'Có',
        [BankShortName]: 'Techcombank',
        [BankAccountHolder]: 'NGUYEN VAN GIAM DOC',
        ...change,
      });

    const done = await runImport([
      // UC 4.6, row 3 of the checks: a holder of another name takes no note.
      supplier(4, 'NCC-04', 'Công ty TNHH Bao bì Hải Long', { [BankAccountNo]: '19036868686868' }),
      // Row 6 of the checks, with a wrong number too: only the bank is told.
      supplier(6, 'NCC-09', 'Công ty TNHH Thiết bị An Phú', {
        [BankShortName]: 'ABCBANK',
        [BankAccountNo]: '1903 9999',
      }),
      supplier(7, 'NCC-10', 'Công ty CP Vận tải Thành Công', { [BankAccountNo]: '1903-7777' }),
      supplier(8, 'NCC-11', 'Công ty TNHH Nhựa Bình Minh', {
        [BankAccountNo]: '19038888',
        [BankAccountHolder]: '',
      }),
      supplier(9, 'NCC-12', 'Công ty CP Cơ khí Đông Anh', {
        [BankAccountNo]: '19035555',
        [BankAccountHolder]: 'A'.repeat(256),
      }),
    ]);

    expect(done).toMatchObject({
      importedCount: 5,
      errorCount: 0,
      skippedCount: 0,
      pendingCount: 0,
    });
    expect(await rowsOf(done.id)).toEqual([]);
    const { BankNotFound, InvalidAccountNo, Missing, TooLong } = EPartnerImportAccountFault;
    expect(await accountNotesOf(done.id)).toEqual([
      [6, 'NCC-09', { fault: BankNotFound, column: BankShortName }],
      [7, 'NCC-10', { fault: InvalidAccountNo, column: BankAccountNo }],
      [8, 'NCC-11', { fault: Missing, column: BankAccountHolder }],
      [9, 'NCC-12', { fault: TooLong, column: BankAccountHolder }],
    ]);
    expect(await accountNotesOf(done.id, '?limit=2&page=2')).toEqual([
      [8, 'NCC-11', { fault: Missing, column: BankAccountHolder }],
      [9, 'NCC-12', { fault: TooLong, column: BankAccountHolder }],
    ]);
    expect(
      await app.prisma.partnerBankAccount.findMany({
        select: { partner: { select: { code: true } }, accountNo: true, isDefault: true },
      }),
    ).toEqual([{ partner: { code: 'NCC-04' }, accountNo: '19036868686868', isDefault: true }]);
    expect((await get(`/partner-imports/${randomUUID()}/account-notes`)).status).toBe(404);
  });

  it('adds a partner without an account when the bank column says "Ngân hàng nước ngoài", which the template cannot name (QT-27.1 d, QT-28 d)', async () => {
    const done = await runImport([
      {
        rowNumber: 1,
        cells: {
          [Code]: 'NN001',
          [Name]: 'Mueller GmbH',
          [Kind]: 'Tổ chức',
          [IsForeign]: 'Có',
          [IsSupplier]: 'Có',
          [BankShortName]: 'Ngân hàng nước ngoài',
          [BankAccountNo]: 'DE89370400440532013000',
          [BankAccountHolder]: 'MUELLER GMBH',
        },
      },
      organizationRow(2, {
        [BankShortName]: 'ngân hàng nước ngoài',
        [BankAccountNo]: '0011004567890',
        [BankAccountHolder]: 'CONG TY HANG 2',
      }),
    ]);

    expect(done).toMatchObject({ importedCount: 2, errorCount: 0 });
    const notInCatalogue = {
      fault: EPartnerImportAccountFault.BankNotFound,
      column: BankShortName,
    };
    expect(await accountNotesOf(done.id)).toEqual([
      [1, 'NN001', notInCatalogue],
      [2, 'NK002', notInCatalogue],
    ]);
    expect(await app.prisma.partnerBankAccount.count()).toBe(0);
  });

  it('adds the account of a row waiting with its partner, or the note when it is wrong (QT-28 d)', async () => {
    const done = await runImport([
      minhAnRow(1, {
        [BankShortName]: 'Techcombank',
        [BankAccountNo]: '19036868686868',
        [BankAccountHolder]: 'CTY MINH AN',
      }),
      minhAnRow(2, {
        [Name]: 'Minh An Hà Nội',
        [BankShortName]: 'ABCBANK',
        [BankAccountNo]: '19037777',
        [BankAccountHolder]: 'MINH AN HA NOI',
      }),
    ]);
    // Nothing is added yet, so nothing is left out.
    expect(await accountNotesOf(done.id)).toEqual([]);
    const note = { fault: EPartnerImportAccountFault.BankNotFound, column: BankShortName };

    const added: IResolvedPartnerImportRow[] = [];
    for (const row of await pendingRowsOf(done.id)) {
      const reply = await resolve(row, { action: EPartnerImportRowAction.CreateNew }, accountant);
      expect(reply.status).toBe(200);
      added.push(resolvedPartnerImportRowSchema.parse(reply.data));
    }

    expect(
      added.map(({ rowNumber, result, reason, accountNote }) => [
        rowNumber,
        result,
        reason,
        accountNote,
      ]),
    ).toEqual([
      [1, Imported, null, null],
      [2, Imported, null, note],
    ]);
    expect(await accountNotesOf(done.id)).toEqual([[2, added[1]?.partner?.code, note]]);
    expect(
      await app.prisma.partnerBankAccount.findMany({
        select: { partnerId: true, accountNo: true, isDefault: true },
      }),
    ).toEqual([{ partnerId: added[0]?.partner?.id, accountNo: '19036868686868', isDefault: true }]);
  });

  it('asks about the partner paid at the number of a row, though the account of the row is wrong (QT-21 b)', async () => {
    await addAccount(minhAn, '19036868686868');

    const waiting = await pendingRowOf(
      (
        await runImport([
          organizationRow(1, {
            [BankShortName]: 'ABCBANK',
            [BankAccountNo]: '19036868686868',
            [BankAccountHolder]: 'CONG TY HANG 1',
          }),
        ])
      ).id,
    );

    expect(waiting.suggestions.map(({ partner, signals }) => [partner.id, signals])).toEqual([
      [minhAn.id, [EPartnerDuplicateSignal.BankAccount]],
    ]);
    expect(waiting.accountNote).toBeNull();
  });

  it('masks the numbers of a person in the rows without their account, but to who uploaded them (QT-34 a)', async () => {
    const done = await runImport([
      {
        rowNumber: 1,
        cells: {
          [Code]: 'CN001',
          [Name]: 'Trần Thị Bình',
          [Kind]: 'Cá nhân',
          [IsSupplier]: 'Có',
          [BankShortName]: 'ABCBANK',
          [BankAccountNo]: '0021000987654',
          [BankAccountHolder]: 'TRAN THI BINH',
        },
      },
    ]);
    const numberFor = async (viewer: ISignedIn) => {
      const reply = await get(`/partner-imports/${done.id}/account-notes`, viewer);
      return z.array(partnerImportRowSchema).parse(reply.data)[0]?.cells[BankAccountNo];
    };

    expect(await numberFor(clerk)).toBe('0021000987654');
    expect(await numberFor(accountant)).toBe(maskPartnerNumber('0021000987654'));
  });

  it('skips a row like a row of an earlier import still waiting (UC 4.6 step 4c)', async () => {
    const earlier = await runImport([minhAnRow()]);
    const waiting = await pendingRowOf(earlier.id);

    const later = await runImport([minhAnRow(1, { [Name]: 'Minh An Hà Nội' })]);

    expect(later).toMatchObject({ skippedCount: 1, pendingCount: 0 });
    expect((await rowsOf(later.id))[0]?.reason?.code).toBe(
      EPartnerImportRowReason.PendingInEarlierImport,
    );
    const imports = await get(`/partner-imports?hasPending=true`);
    expect(
      z
        .array(partnerImportSchema)
        .parse(imports.data)
        .map(({ id }) => id),
    ).toEqual([earlier.id]);

    expect(
      (
        await resolve(waiting, {
          action: EPartnerImportRowAction.Skip,
          reason: '  Trùng nhà cung cấp cũ ',
        })
      ).data,
    ).toMatchObject({
      result: Skipped,
      reason: { code: EPartnerImportRowReason.SkippedByUser, value: 'Trùng nhà cung cấp cũ' },
      partner: null,
    });
    // UC 4.6 step 6: the skip is logged on the import, as done by who skipped the row.
    expect(
      await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.PartnerImport, action: EAuditAction.Update },
        select: { objectId: true, actorId: true, before: true, after: true },
      }),
    ).toEqual([
      {
        objectId: earlier.id,
        actorId: clerk.id,
        before: { rowNumber: 1, result: Pending },
        after: { rowNumber: 1, result: Skipped, reason: 'Trùng nhà cung cấp cũ' },
      },
    ]);
    const third = await runImport([minhAnRow(1, { [Name]: 'Minh An Hà Nội' })]);
    expect(third).toMatchObject({ skippedCount: 0, pendingCount: 1 });
  });

  it('skips a row with the old code of a partner, or the code of a deleted one (UC 4.6 step 4b, QT-01)', async () => {
    await changeCode(
      await createPartner('NK001', 'Công ty Hồng Hà', { taxCode: '0109000001' }),
      'NCC-01',
    );
    await deletePartner(await createPartner('NK002', 'Công ty Sông Đà', { taxCode: '0109000002' }));
    const before = await partnerCount();

    const done = await runImport([organizationRow(1), organizationRow(2)]);

    expect(done).toMatchObject({
      importedCount: 0,
      skippedCount: 2,
      errorCount: 0,
      pendingCount: 0,
    });
    const codeExists = { code: EPartnerImportRowReason.CodeExists, column: null, value: null };
    expect(
      (await rowsOf(done.id)).map(({ rowNumber, result, reason }) => [rowNumber, result, reason]),
    ).toEqual([
      [1, Skipped, codeExists],
      [2, Skipped, codeExists],
    ]);
    expect(await partnerCount()).toBe(before);
  });

  it('creates the partner of a row despite the hint, and leaves a merge suggestion (QT-22 e, f)', async () => {
    const byClerk = await pendingRowOf((await runImport([minhAnRow()])).id);

    const created = await resolve(byClerk, { action: EPartnerImportRowAction.CreateNew });

    expect(created.status).toBe(200);
    const row = resolvedPartnerImportRowSchema.parse(created.data);
    expect(row).toMatchObject({
      result: Imported,
      reason: null,
      partner: { code: 'DT00126', name: 'Cty Minh An' },
      isCodeAssigned: true,
      savedAlias: null,
    });
    const waitingSuggestion = await app.prisma.partnerMergeSuggestion.findFirstOrThrow({
      where: { firstPartnerId: row.partner?.id },
    });
    expect(waitingSuggestion).toMatchObject({
      secondPartnerId: minhAn.id,
      signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
      origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
      status: EPartnerMergeSuggestionStatus.Pending,
      createdById: clerk.id,
    });
    // The answer names it, for "Đã tạo đề xuất gộp để kế toán xem lại" (step 6).
    const { id, code, name } = minhAn;
    expect(row.createdMergeSuggestions).toEqual([
      { id: waitingSuggestion.id, other: { id, code, name } },
    ]);

    const byAccountant = await pendingRowOf(
      (
        await runImport(
          [minhAnRow(1, { [Name]: 'Minh An Đà Nẵng', [TaxCode]: '0101234567-002' })],
          accountant,
        )
      ).id,
    );
    const remembered = await resolve(
      byAccountant,
      { action: EPartnerImportRowAction.CreateNew },
      accountant,
    );

    expect(remembered.status).toBe(200);
    const rememberedRow = resolvedPartnerImportRowSchema.parse(remembered.data);
    expect(rememberedRow.createdMergeSuggestions).toEqual([]);
    const pair = await app.prisma.partnerMergeSuggestion.findFirstOrThrow({
      where: { firstPartnerId: rememberedRow.partner?.id },
    });
    expect(pair).toMatchObject({
      status: EPartnerMergeSuggestionStatus.Rejected,
      decidedById: accountant.id,
      rejectReason: null,
    });
    const shown = await get(`/partner-merge-suggestions/${pair.id}`, accountant);
    expect(partnerMergeSuggestionSchema.parse(shown.data).decision).toMatchObject({
      decidedBy: { id: accountant.id },
      rejectReason: null,
    });
  });

  it('leaves a merge suggestion with each partner suggested when a requester creates the row (UC 4.6 Kiểm thêm 1)', async () => {
    // A branch on the tax code of DT00125 (QT-05).
    await createPartner('DT00126', 'Công ty TNHH Vật tư Minh An - Chi nhánh Hà Nội', {
      taxCode: '0101234567',
      isSupplier: true,
    });
    const waiting = await pendingRowOf((await runImport([minhAnRow()])).id);
    expect(waiting.suggestions.map(({ partner }) => partner.code).sort()).toEqual([
      'DT00125',
      'DT00126',
    ]);

    const created = await resolve(waiting, { action: EPartnerImportRowAction.CreateNew });

    expect(created.status).toBe(200);
    const row = resolvedPartnerImportRowSchema.parse(created.data);
    expect(row).toMatchObject({
      result: Imported,
      partner: { code: 'DT00127', name: 'Cty Minh An' },
    });
    expect(row.createdMergeSuggestions.map(({ other }) => other.code)).toEqual([
      'DT00125',
      'DT00126',
    ]);
    const partner = partnerSchema.parse((await get(`/partners/${row.partner?.id}`)).data);
    expect(partner.source).toBe(EPartnerSource.Excel);
    // Every suggestion, whatever its status: two, both waiting for an accountant, so neither pair
    // is remembered (QT-22 f).
    const suggestions = z
      .array(partnerMergeSuggestionSummarySchema)
      .parse((await get('/partner-merge-suggestions', accountant)).data)
      .toSorted((a, b) => a.second.code.localeCompare(b.second.code));
    expect(
      suggestions.map(({ first, second, status, origin, createdBy }) => [
        first.code,
        second.code,
        status,
        origin,
        createdBy?.id,
      ]),
    ).toEqual(
      ['DT00125', 'DT00126'].map((code) => [
        'DT00127',
        code,
        EPartnerMergeSuggestionStatus.Pending,
        EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
        clerk.id,
      ]),
    );
  });

  it('uses an inactive partner only when told to use it again (QT-22 g)', async () => {
    await app.prisma.partner.update({
      where: { id: minhAn.id },
      data: { status: EPartnerStatus.Inactive },
    });
    const waiting = await pendingRowOf((await runImport([minhAnRow()])).id);
    const other = await createPartner('NCC001', 'Công ty Khác');

    const notSuggested = await resolve(waiting, {
      action: EPartnerImportRowAction.UseExisting,
      partnerId: other.id,
    });
    const refused = await resolve(waiting, {
      action: EPartnerImportRowAction.UseExisting,
      partnerId: minhAn.id,
    });

    expect(notSuggested.status).toBe(400);
    expect(refused.status).toBe(409);
    expect(refused.code).toBe(EApiErrorCode.PartnerInactive);
    const again = {
      action: EPartnerImportRowAction.UseExisting,
      partnerId: minhAn.id,
      reactivate: true,
    };
    // Using it again needs the Delete cell, which the requester lacks (QT-19 e).
    const notAllowed = await resolve(waiting, again);
    expect([notAllowed.status, notAllowed.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    const used = await resolve(waiting, again, accountant);
    expect(used.status).toBe(200);
    expect(partnerSchema.parse((await get(`/partners/${minhAn.id}`)).data).status).toBe(
      EPartnerStatus.Active,
    );
  });

  it('adds no bank account to the partner a row is used for (QT-28 c)', async () => {
    const waiting = await pendingRowOf(
      (
        await runImport([
          minhAnRow(1, {
            [BankShortName]: 'Vietcombank',
            [BankAccountNo]: '0011004567890',
            [BankAccountHolder]: 'CONG TY TNHH VAT TU MINH AN',
            [BankBranch]: 'Hà Nội',
          }),
        ])
      ).id,
    );

    const used = await resolve(waiting, {
      action: EPartnerImportRowAction.UseExisting,
      partnerId: minhAn.id,
    });

    expect(used.status).toBe(200);
    expect(resolvedPartnerImportRowSchema.parse(used.data)).toMatchObject({
      result: Skipped,
      partner: { id: minhAn.id },
    });
    const accounts = await get(`/partners/${minhAn.id}/bank-accounts`);
    expect(z.array(partnerBankAccountSchema).parse(accounts.data)).toEqual([]);
    expect(await app.prisma.partnerBankAccount.count()).toBe(0);
  });

  it('decides a row once when two people choose at the same moment', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const waiting = await pendingRowOf(
        (await runImport([minhAnRow(1, { [Name]: `Minh An ${round}`, [Code]: `MA-${round}` })])).id,
      );
      const before = await partnerCount();

      const replies = await Promise.all([
        resolve(waiting, { action: EPartnerImportRowAction.CreateNew }, accountant),
        resolve(waiting, { action: EPartnerImportRowAction.CreateNew }, clerk),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.PartnerImportRowDecided,
      );
      expect(await partnerCount()).toBe(before + 1);
    }
  });

  it('makes one of two different choices pressed at the same moment (FIN-03 mục 6)', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const name = `Minh An ${round}`;
      const waiting = await pendingRowOf((await runImport([minhAnRow(1, { [Name]: name })])).id);

      const [used, skipped] = await Promise.all([
        resolve(
          waiting,
          { action: EPartnerImportRowAction.UseExisting, partnerId: minhAn.id },
          accountant,
        ),
        resolve(waiting, { action: EPartnerImportRowAction.Skip, reason: 'Dòng trùng' }, clerk),
      ]);

      expect([used.status, skipped.status].sort()).toEqual([200, 409]);
      expect([used.code, skipped.code]).toContain(EApiErrorCode.PartnerImportRowDecided);
      // The partner keeps the name of the row only when the row was used for it (QT-22 b).
      const { aliases } = partnerSchema.parse((await get(`/partners/${minhAn.id}`)).data);
      expect(aliases.includes(name)).toBe(used.status === 200);
    }
  });

  it('answers the same choice sent again as made, once, and only to who made it (FIN-03 mục 6)', async () => {
    const choices = [
      { action: EPartnerImportRowAction.UseExisting, partnerId: minhAn.id },
      { action: EPartnerImportRowAction.CreateNew },
      { action: EPartnerImportRowAction.Skip, reason: 'Trùng dòng khác' },
    ];
    const names = ['Cty Minh An', 'Minh An Hà Nội', 'Vật tư Minh An'];
    const done = await runImport(
      names.map((name, index) => minhAnRow(index + 1, { [Name]: name, [Code]: `MA-${index}` })),
    );
    const waiting = await pendingRowsOf(done.id);
    const kept = [
      { savedAlias: 'Cty Minh An', savedOldCode: 'MA-0' },
      { savedAlias: null, savedOldCode: null },
      { savedAlias: null, savedOldCode: null },
    ];

    for (const [index, choice] of choices.entries()) {
      const row = waiting[index];
      if (!row) {
        throw new Error(`Row ${index + 1} does not wait`);
      }
      const first = await resolve(row, choice, accountant);
      const partners = await partnerCount();
      const again = await resolve(row, choice, accountant);

      expect([first.status, again.status]).toEqual([200, 200]);
      expect(again.data).toEqual(first.data);
      expect(resolvedPartnerImportRowSchema.parse(again.data)).toMatchObject(kept[index] ?? {});
      expect(await partnerCount()).toBe(partners);
      const others = [
        await resolve(row, choice, clerk),
        await resolve(row, { action: EPartnerImportRowAction.Skip, reason: 'Khác' }, accountant),
      ];
      expect(others.map(({ status, code }) => [status, code])).toEqual(
        others.map(() => [409, EApiErrorCode.PartnerImportRowDecided]),
      );
    }
    expect(partnerSchema.parse((await get(`/partners/${minhAn.id}`)).data).aliases).toEqual([
      'Cty Minh An',
    ]);
  });

  it('names the suggestions a choice left when it is sent again, whatever was decided of them since, and those of no other choice (QT-22 f, FIN-03 mục 6)', async () => {
    const createNew = { action: EPartnerImportRowAction.CreateNew };
    const waiting = await pendingRowOf((await runImport([minhAnRow()])).id);
    const first = await resolve(waiting, createNew);
    const { partner, createdMergeSuggestions } = resolvedPartnerImportRowSchema.parse(first.data);
    const [suggestion] = createdMergeSuggestions;
    const rejected = await post(
      `/partner-merge-suggestions/${suggestion?.id}/reject`,
      { reason: 'Hai công ty khác nhau' },
      accountant,
    );
    expect(rejected.status).toBe(200);
    // Made on the partner's own page, by the same person: no part of the choice.
    const other = await createPartner('DT00150', 'Minh An Phát');
    const suggested = await post(
      '/partner-merge-suggestions',
      { firstPartnerId: partner?.id, secondPartnerId: other.id },
      clerk,
    );
    expect(suggested.status).toBe(201);

    expect((await resolve(waiting, createNew)).data).toEqual(first.data);

    // Another row, used for the partner that choice added.
    const later = await pendingRowOf((await runImport([minhAnRow()])).id);
    const useExisting = { action: EPartnerImportRowAction.UseExisting, partnerId: partner?.id };
    for (const reply of [await resolve(later, useExisting), await resolve(later, useExisting)]) {
      expect(resolvedPartnerImportRowSchema.parse(reply.data)).toMatchObject({
        partner: { id: partner?.id },
        createdMergeSuggestions: [],
      });
    }
  });

  it('ends a waiting row in Lỗi, with no partner and no suggestion, once its group is stopped (QT-22 e, QT-35 e)', async () => {
    const group = partnerGroupSchema.parse(
      (await post('/partner-groups', { code: 'VT', name: 'Vật tư' }, accountant)).data,
    );
    const waiting = await pendingRowOf(
      (await runImport([minhAnRow(1, { [GroupCodes]: 'VT' })])).id,
    );
    const stopped = await app.api.patch(`/partner-groups/${group.id}`, {
      token: accountant.token,
      companyId: accountant.companyId,
      body: { expectedUpdatedAt: group.updatedAt, isActive: false },
    });
    expect(stopped.status).toBe(200);
    const before = await partnerCount();
    const createNew = { action: EPartnerImportRowAction.CreateNew };

    // Sent twice: the second one is answered as the first.
    for (const reply of [await resolve(waiting, createNew), await resolve(waiting, createNew)]) {
      expect(resolvedPartnerImportRowSchema.parse(reply.data)).toMatchObject({
        result: InError,
        reason: { code: EPartnerImportRowReason.GroupInactive, column: GroupCodes, value: 'VT' },
        partner: null,
        createdMergeSuggestions: [],
      });
    }
    expect(await partnerCount()).toBe(before);
    expect(await app.prisma.partnerMergeSuggestion.count()).toBe(0);
    expect(await waitFor(waiting.importId)).toMatchObject({ pendingCount: 0, errorCount: 1 });
  });

  it('makes one choice pressed twice at once a single time (FIN-03 mục 6)', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const waiting = await pendingRowOf(
        (await runImport([minhAnRow(1, { [Name]: `Minh An ${round}`, [Code]: `MA-${round}` })])).id,
      );
      const before = await partnerCount();
      const choice = { action: EPartnerImportRowAction.CreateNew };

      const replies = await Promise.all([resolve(waiting, choice), resolve(waiting, choice)]);

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      expect(replies[1]?.data).toEqual(replies[0]?.data);
      expect(await partnerCount()).toBe(before + 1);
    }
  });

  it('skips a row with a reason of 1 to 1.000 characters; without one the row still waits (UC 4.6 6a, 6b)', async () => {
    const waiting = await pendingRowOf((await runImport([minhAnRow()])).id);
    const skip = (reason?: string) =>
      resolve(waiting, { action: EPartnerImportRowAction.Skip, reason });
    // Three bytes each: the limit counts characters.
    const longest = 'ệ'.repeat(PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH);
    const missing = { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] };
    const tooLong = { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] };

    for (const [reason, refusal] of [
      [undefined, missing],
      ['   ', missing],
      [`${longest}ệ`, tooLong],
    ] as const) {
      const refused = await skip(reason);
      expect(refused.status).toBe(400);
      expect(fieldsRejectedSchema.parse(refused.body).fieldErrors).toEqual([refusal]);
    }
    expect(await pendingRowOf(waiting.importId)).toEqual(waiting);

    const saved = await skip(` ${longest} `);
    expect(resolvedPartnerImportRowSchema.parse(saved.data)).toMatchObject({
      result: Skipped,
      reason: { code: EPartnerImportRowReason.SkippedByUser, value: longest },
      partner: null,
    });
  });

  it('adds no partner for a row whose code is taken, and the row still waits (UC 4.6 6c, BA-Q-091)', async () => {
    const codes = ['MA-1', 'MA-2', 'MA-3', 'MA-4'];
    const done = await runImport([
      minhAnRow(1, { [Code]: ' ma-1 ' }),
      ...codes.slice(1).map((code, index) => minhAnRow(index + 2, { [Code]: code })),
    ]);
    const waiting = await pendingRowsOf(done.id);
    expect((await tabRowsOf(done.id)).map(({ takenCode }) => takenCode)).toEqual(
      codes.map(() => null),
    );
    // Taken since the import: by a partner added by hand, by one deleted, by one whose code has
    // changed, and by one merged (QT-01).
    await createPartner('MA-1', 'Công ty Hồng Hà');
    await deletePartner(await createPartner('MA-2', 'Công ty Sông Đà'));
    await changeCode(await createPartner('MA-3', 'Công ty Hải Âu'), 'NCC-03');
    await app.prisma.partner.update({
      where: { id: (await createPartner('MA-4', 'Công ty Biển Xanh')).id },
      data: { status: EPartnerStatus.Merged, mergedIntoId: minhAn.id },
    });
    const before = await partnerCount();

    // The tab knows before the button is pressed.
    expect((await tabRowsOf(done.id)).map(({ takenCode }) => takenCode)).toEqual(codes);
    const replies: IReply[] = [];
    for (const row of waiting) {
      replies.push(await resolve(row, { action: EPartnerImportRowAction.CreateNew }, accountant));
    }

    expect(replies.map(({ status }) => status)).toEqual([409, 409, 409, 409]);
    expect(replies.map(({ body }) => mentionsSchema.parse(body))).toMatchObject(
      codes.map((code) => ({ code: EApiErrorCode.PartnerCodeTaken, mentions: [code] })),
    );
    expect(await partnerCount()).toBe(before);
    expect(await pendingRowsOf(done.id)).toEqual(waiting);
    expect(await waitFor(done.id)).toMatchObject({ pendingCount: 4, importedCount: 0 });

    // What the message points to: the other two buttons still decide such a row.
    const [first, second] = waiting;
    if (!first || !second) {
      throw new Error('The rows no longer wait');
    }
    const decided = [
      await resolve(first, { action: EPartnerImportRowAction.UseExisting, partnerId: minhAn.id }),
      await resolve(second, { action: EPartnerImportRowAction.Skip, reason: 'Trùng mã' }),
    ];
    expect(decided.map(({ status }) => status)).toEqual([200, 200]);
    expect(await waitFor(done.id)).toMatchObject({ pendingCount: 2, skippedCount: 2 });
  });

  it('says of no row without a code, or with a free one, that its code is taken', async () => {
    const done = await runImport([minhAnRow(1), minhAnRow(2, { [Code]: 'MA-2' })]);

    expect((await tabRowsOf(done.id)).map(({ takenCode }) => takenCode)).toEqual([null, null]);
  });

  it('keeps the name of a row used for a partner, never a code another partner has (QT-22 b, BA-Q-091)', async () => {
    const names = ['Cty Minh An', 'Cty Minh An', 'CTY VẬT TƯ MINH AN', 'Công ty TNHH'];
    const done = await runImport(
      names.map((name, index) => minhAnRow(index + 1, { [Code]: 'MA-1', [Name]: name })),
    );
    const waiting = await pendingRowsOf(done.id);
    await createPartner('MA-1', 'Công ty Hồng Hà');

    const answers: IResolvedPartnerImportRow[] = [];
    for (const row of waiting) {
      answers.push(await useFor(row, minhAn));
    }

    // Then a name the partner has carried since the first row, its own name, and no name at all.
    expect(answers).toMatchObject(
      ['Cty Minh An', null, null, null].map((savedAlias) => ({
        result: Skipped,
        partner: { code: 'DT00125' },
        savedAlias,
        savedOldCode: null,
      })),
    );
    const kept = partnerSchema.parse((await get(`/partners/${minhAn.id}`)).data);
    expect(kept).toMatchObject({ code: 'DT00125', aliases: ['Cty Minh An'] });
    // A partner is found by its old codes too (QT-25 b): MA-1 finds only the one that carries it.
    const found = await get('/partners?q=MA-1');
    expect(
      z
        .array(partnerListItemSchema)
        .parse(found.data)
        .map(({ code }) => code),
    ).toEqual(['MA-1']);
  });

  it('keeps the code of a row used for a partner as an old code of it (UC 4.6 Kiểm thêm 5, 9; QT-22 b, QT-01)', async () => {
    const byNameOnly = { [TaxCode]: '' };
    const first = await runImport([
      minhAnRow(5, { [Code]: ' dt00131 ', ...byNameOnly }),
      minhAnRow(6, { [Code]: 'MA-2', [Name]: minhAn.name, ...byNameOnly }),
    ]);
    const second = await runImport([minhAnRow(3, { [Code]: 'DT00131', [Name]: 'Minh An Group' })]);
    const waitingToo = await pendingRowOf(second.id);

    const answers: IResolvedPartnerImportRow[] = [];
    for (const row of await pendingRowsOf(first.id)) {
      answers.push(await useFor(row, minhAn));
    }

    expect(answers).toMatchObject([
      { rowNumber: 5, result: Skipped, savedAlias: 'Cty Minh An', savedOldCode: 'DT00131' },
      { rowNumber: 6, result: Skipped, savedAlias: null, savedOldCode: 'MA-2' },
    ]);
    expect(await oldCodesOf(minhAn)).toEqual([
      { code: 'MA-2', codeChangeId: null, mergedPartner: null },
      { code: 'DT00131', codeChangeId: null, mergedPartner: null },
    ]);
    const { OldCode } = EPartnerSearchMatchField;
    expect(await search('dt00131')).toEqual([
      ['DT00125', [{ field: OldCode, value: 'DT00131', bankName: null }]],
    ]);
    // Logged on the import, as skipping a row is.
    const line = await app.prisma.auditLog.findFirstOrThrow({
      where: {
        objectType: EAuditObjectType.PartnerImport,
        objectId: first.id,
        action: EAuditAction.Update,
      },
      orderBy: { seq: 'asc' },
    });
    expect(line).toMatchObject({
      actorId: clerk.id,
      before: { rowNumber: 5, result: Pending },
      after: { rowNumber: 5, result: Skipped, partnerId: minhAn.id, oldCode: 'DT00131' },
    });

    // The code is given to nobody else, by hand, by a row or by the next automatic one.
    const checked = await get('/partners/code-check?code=dt00131');
    expect(checked.data).toEqual({ code: 'DT00131', isTaken: true });
    const byHand = await post('/partners', partnerBody({ code: 'DT00131', name: 'Công ty Khác' }));
    const byRow = await resolve(waitingToo, { action: EPartnerImportRowAction.CreateNew });
    for (const refused of [byHand, byRow]) {
      expect(refused.status).toBe(409);
      expect(mentionsSchema.parse(refused.body)).toMatchObject({
        code: EApiErrorCode.PartnerCodeTaken,
        mentions: ['DT00131'],
      });
    }
    expect(await waitFor(second.id)).toMatchObject({ pendingCount: 1, importedCount: 0 });
    expect((await tabRowsOf(second.id)).map(({ takenCode }) => takenCode)).toEqual(['DT00131']);
    const later = await runImport([organizationRow(1, { [Code]: 'DT00131' })]);
    expect(await rowsOf(later.id)).toMatchObject([
      { result: Skipped, reason: { code: EPartnerImportRowReason.CodeExists } },
    ]);
    const next = await post('/partners', { ...partnerBody({ name: 'Công ty Khác' }), code: null });
    expect(partnerSchema.parse(next.data).code).toBe('DT00132');
  });

  it('keeps no code that a partner has already, this one or another (QT-22 b, QT-01)', async () => {
    const codes = ['MA-1', 'MA-2', 'MA-3', 'MA-4', 'MA-5', 'MA-5', 'MA-6'];
    const done = await runImport([
      ...codes.map((code, index) => minhAnRow(index + 1, { [Code]: code })),
      minhAnRow(codes.length + 1),
    ]);
    const waiting = await pendingRowsOf(done.id);
    // Taken since the import: by a partner added by hand, by one deleted, by one whose code has
    // changed, and by one a row was used for. Then the partner of the rows itself.
    await createPartner('MA-1', 'Công ty Hồng Hà');
    await deletePartner(await createPartner('MA-2', 'Công ty Sông Đà'));
    await changeCode(await createPartner('MA-3', 'Công ty Hải Âu'), 'NCC-03');
    const other = await createPartner('DT00140', 'Công ty Biển Xanh', { taxCode: '0109000001' });
    const ofOther = await runImport([
      minhAnRow(1, { [Code]: 'MA-4', [Name]: other.name, [TaxCode]: '0109000001' }),
    ]);
    const kept = await useFor(await pendingRowOf(ofOther.id), other);
    expect(kept.savedOldCode).toBe('MA-4');
    await changeCode(minhAn, 'MA-6');

    const answers: IResolvedPartnerImportRow[] = [];
    for (const row of waiting) {
      answers.push(await useFor(row, minhAn));
    }

    expect(answers.map(({ rowNumber, savedOldCode }) => [rowNumber, savedOldCode])).toEqual([
      [1, null],
      [2, null],
      [3, null],
      [4, null],
      [5, 'MA-5'],
      [6, null],
      [7, null],
      [8, null],
    ]);
    expect((await oldCodesOf(minhAn)).map(({ code }) => code)).toEqual(['DT00125', 'MA-5']);
    expect((await oldCodesOf(other)).map(({ code }) => code)).toEqual(['MA-4']);
  });

  it('gives a code taken off again to a new partner, in a row or by hand (UC 4.3 Kiểm thêm 7, QT-01)', async () => {
    const wrong = await runImport([minhAnRow(1, { [Code]: 'DT00131' })]);
    await useFor(await pendingRowOf(wrong.id), minhAn);

    const removed = await post(
      `/partners/${minhAn.id}/old-codes/remove`,
      { code: 'DT00131' },
      accountant,
    );

    expect(removed.status).toBe(200);
    expect(partnerSchema.parse(removed.data)).toMatchObject({ code: 'DT00125' });
    expect(await oldCodesOf(minhAn)).toEqual([]);
    expect(await search('DT00131')).toEqual([]);
    // A partner saved without a code does not get it: every code there ever was counts (QT-02 c).
    const next = await post('/partners', { ...partnerBody({ name: 'Công ty Khác' }), code: null });
    expect(partnerSchema.parse(next.data).code).toBe('DT00132');
    // The row waits for the tax code alone, and its partner takes the code.
    const again = await pendingRowOf((await runImport([minhAnRow(1, { [Code]: 'DT00131' })])).id);
    expect(again.suggestions.map(({ partner }) => partner.code)).toEqual(['DT00125']);
    const added = await resolve(again, { action: EPartnerImportRowAction.CreateNew }, accountant);
    expect(added.status).toBe(200);
    expect(resolvedPartnerImportRowSchema.parse(added.data)).toMatchObject({
      result: Imported,
      partner: { code: 'DT00131', name: 'Cty Minh An' },
      savedOldCode: null,
    });
  });

  it('keeps a code taken off one partner as an old code of the one its row is used for next (QT-22 b)', async () => {
    const other = await createPartner('DT00126', 'Minh An Group', { taxCode: '0109000001' });
    const rows = [minhAnRow(1, { [Code]: 'DT00131', [Name]: other.name })];
    await useFor(await pendingRowOf((await runImport(rows)).id), minhAn);
    const takeOff = (partner: IPartner): Promise<IReply> =>
      post(`/partners/${partner.id}/old-codes/remove`, { code: 'DT00131' }, accountant);
    expect((await takeOff(minhAn)).status).toBe(200);

    const kept = await useFor(await pendingRowOf((await runImport(rows)).id), other);

    expect(kept.savedOldCode).toBe('DT00131');
    expect(await oldCodesOf(minhAn)).toEqual([]);
    expect((await oldCodesOf(other)).map(({ code }) => code)).toEqual(['DT00131']);
    expect((await search('DT00131')).map(([code]) => code)).toEqual(['DT00126']);
    const byHand = await post('/partners', partnerBody({ code: 'DT00131', name: 'Công ty Khác' }));
    expect([byHand.status, byHand.code]).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    // And off again, this time from the partner that has it now.
    expect((await takeOff(other)).status).toBe(200);
    expect(await oldCodesOf(other)).toEqual([]);
    expect(await search('DT00131')).toEqual([]);
  });

  it('gives a code either to a partner saved with it or to the one its row is used for (QT-01)', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const code = `MA-${round}`;
      const done = await runImport(
        [1, 2].map((number) => minhAnRow(number, { [Code]: code, [Name]: `Cty ${round}` })),
      );
      const [first, second] = await pendingRowsOf(done.id);
      if (!first || !second) {
        throw new Error('The rows do not wait');
      }

      const [created, ...used] = await Promise.all([
        post('/partners', partnerBody({ code, name: `Công ty Mới ${round}` })),
        useFor(first, minhAn),
        useFor(second, minhAn, accountant),
      ]);

      const keepers = used.filter(({ savedOldCode }) => savedOldCode === code);
      const isKept = (await oldCodesOf(minhAn)).some((oldCode) => oldCode.code === code);
      expect(keepers).toHaveLength(isKept ? 1 : 0);
      expect([created.status, created.code]).toEqual(
        isKept ? [409, EApiErrorCode.PartnerCodeTaken] : [201, undefined],
      );
    }
  });

  it('keeps one alias when two rows with one name are used for a partner at the same moment (QT-22 b)', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const name = `Vật tư Minh An ${round}`;
      const done = await runImport([1, 2].map((number) => minhAnRow(number, { [Name]: name })));
      const waiting = await pendingRowsOf(done.id);
      expect(waiting).toHaveLength(2);

      const replies = await Promise.all(
        waiting.map((row) =>
          resolve(row, { action: EPartnerImportRowAction.UseExisting, partnerId: minhAn.id }),
        ),
      );

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      const saved = replies.map(
        ({ data }) => resolvedPartnerImportRowSchema.parse(data).savedAlias,
      );
      // One of the two says it kept the name, whichever came first.
      expect(new Set(saved)).toEqual(new Set([name, null]));
      const { aliases } = partnerSchema.parse((await get(`/partners/${minhAn.id}`)).data);
      expect(aliases.filter((alias) => alias === name)).toEqual([name]);
    }
  });

  it('adds one partner when two rows waiting with one code are chosen at the same moment (UC 4.6 6c)', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      // The names look like DT00125; nothing else is alike, so neither row waits for the other (4c).
      const rowOfBranch = async (branch: string, suffix: string): Promise<IPartnerImportRow> => {
        const row = minhAnRow(1, {
          [Code]: `MA-${round}`,
          [Name]: `Vật tư Minh An ${round} ${branch}`,
          [TaxCode]: `0101234567-${round}${suffix}`,
        });
        return pendingRowOf((await runImport([row])).id);
      };
      const waiting = [await rowOfBranch('Hà Nội', '01'), await rowOfBranch('Đà Nẵng', '02')];
      const before = await partnerCount();

      const replies = await Promise.all(
        waiting.map((row) => resolve(row, { action: EPartnerImportRowAction.CreateNew })),
      );

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.PartnerCodeTaken,
      );
      expect(await partnerCount()).toBe(before + 1);
      const results = await app.prisma.partnerImportRow.findMany({
        where: { id: { in: waiting.map(({ id }) => id) } },
        select: { result: true },
      });
      expect(results.map(({ result }) => result).sort()).toEqual([Imported, Pending].sort());
    }
  });

  it("masks an individual's numbers on the tab of rows waiting (QT-34 a)", async () => {
    await createPartner('KH001', 'Nguyễn Văn An', {
      kind: EPartnerKind.Individual,
      taxCode: '001085012345',
    });
    const done = await runImport([
      {
        rowNumber: 1,
        cells: {
          [Name]: 'Nguyễn Văn An',
          [Kind]: 'Cá nhân',
          [TaxCode]: '001085012345',
          [IdentityNo]: '001085012345',
          [IsCustomer]: 'Có',
        },
      },
    ]);

    const [row] = await tabRowsOf(done.id);

    expect(row?.cells).toMatchObject({ [TaxCode]: '********2345', [IdentityNo]: '********2345' });
    expect(row?.import).toMatchObject({ id: done.id, source: EPartnerImportSource.Excel });
    expect(row?.suggestions[0]?.partner.taxCode).toBe('********2345');
    expect((await pendingRowOf(done.id)).cells[TaxCode]).toBe('001085012345');
  });

  it('masks the numbers the row of an organization shares with a person, and no other (QT-34 a, d)', async () => {
    const taxCode = '8001234567';
    const accountNo = '0021000987654';
    await addAccount(
      await createPartner('NCC-05', 'Nguyễn Văn An', { kind: EPartnerKind.Individual, taxCode }),
      accountNo,
    );
    const account = { [BankShortName]: 'Techcombank', [BankAccountHolder]: 'CONG TY HANG' };
    const done = await runImport([
      organizationRow(1, { ...account, [BankAccountNo]: accountNo }),
      organizationRow(2, { ...account, [BankAccountNo]: '19036868686868', [TaxCode]: taxCode }),
      // Its tax code is the one of DT00125, an organization.
      minhAnRow(3, { ...account, [BankAccountNo]: accountNo }),
    ]);
    const numbersOf = (rows: IPartnerImportRow[]) =>
      rows.map(({ cells }) => [cells[TaxCode], cells[BankAccountNo]]);
    const rowsFor = async (viewer: ISignedIn): Promise<IPartnerImportRow[]> => {
      const reply = await get(`/partner-imports/${done.id}/rows`, viewer);
      return z.array(partnerImportRowSchema).parse(reply.data);
    };
    const masked = [
      ['0300000001', maskPartnerNumber(accountNo)],
      [maskPartnerNumber(taxCode), '19036868686868'],
      ['0101234567', maskPartnerNumber(accountNo)],
    ];

    expect(numbersOf(await tabRowsOf(done.id))).toEqual(masked);
    expect(numbersOf(await rowsFor(accountant))).toEqual(masked);
    // Who uploaded the file reads what they typed.
    expect(numbersOf(await rowsFor(clerk))).toEqual([
      ['0300000001', accountNo],
      [taxCode, '19036868686868'],
      ['0101234567', accountNo],
    ]);
  });

  it('keeps a number shared with a person masked in the error file, once its row ended there (QT-34 a)', async () => {
    const accountNo = '0021000987654';
    await addAccount(
      await createPartner('NCC-05', 'Nguyễn Văn An', { kind: EPartnerKind.Individual }),
      accountNo,
    );
    const group = partnerGroupSchema.parse(
      (await post('/partner-groups', { code: 'VT', name: 'Vật tư' }, accountant)).data,
    );
    const waiting = await pendingRowOf(
      (
        await runImport([
          organizationRow(1, {
            [GroupCodes]: 'VT',
            [BankShortName]: 'Techcombank',
            [BankAccountNo]: accountNo,
            [BankAccountHolder]: 'CONG TY HANG 1',
          }),
        ])
      ).id,
    );
    // The row can no longer be added: the choice ends it in Lỗi (QT-35 e).
    await app.prisma.partnerGroup.update({ where: { id: group.id }, data: { isActive: false } });
    const ended = await resolve(waiting, { action: EPartnerImportRowAction.CreateNew }, accountant);
    const numberInFileOf = async (viewer: ISignedIn): Promise<string | undefined> => {
      const reply = await get(`/partner-imports/${waiting.importId}/error-rows`, viewer);
      return z.array(partnerImportRowSchema).parse(reply.data)[0]?.cells[BankAccountNo];
    };

    expect(resolvedPartnerImportRowSchema.parse(ended.data)).toMatchObject({
      result: InError,
      cells: { [BankAccountNo]: maskPartnerNumber(accountNo) },
    });
    expect(await numberInFileOf(await signInOtherClerk())).toBe(maskPartnerNumber(accountNo));
    expect(await numberInFileOf(clerk)).toBe(accountNo);
  });

  it('masks the number of a person in a row of an organization that ended before it was compared (QT-34 a)', async () => {
    const identityNo = '001090054321';
    const otherIdentityNo = '012345678';
    const accountNo = '0021000987654';
    const inGroups = '0021 0009 87654';
    const person = await createPartner('NCC-05', 'Nguyễn Văn An', {
      kind: EPartnerKind.Individual,
      identityNo,
    });
    // What a merge leaves of the partner merged away (QT-13.3 f).
    await app.prisma.partner.update({
      where: { id: person.id },
      data: { otherIdentityNos: [otherIdentityNo] },
    });
    await addAccount(person, accountNo);
    const done = await runImport([
      // Skipped: its code is taken.
      organizationRow(1, { [Code]: minhAn.code, [BankAccountNo]: accountNo }),
      // In error, as the last one: an ID number is no tax code of an organization.
      organizationRow(2, { [TaxCode]: identityNo }),
      // Imported without its account: the number has spaces.
      organizationRow(3, {
        [BankShortName]: 'Techcombank',
        [BankAccountNo]: inGroups,
        [BankAccountHolder]: 'CONG TY HANG 3',
      }),
      organizationRow(4, { [TaxCode]: otherIdentityNo }),
    ]);
    const numbersOf = async (path: string, viewer: ISignedIn) => {
      const reply = await get(`/partner-imports/${done.id}/${path}`, viewer);
      return z
        .array(partnerImportRowSchema)
        .parse(reply.data)
        .map(({ rowNumber, cells }) => [rowNumber, cells[TaxCode], cells[BankAccountNo]]);
    };
    const inError = [
      [2, maskPartnerNumber(identityNo), undefined],
      [4, maskPartnerNumber(otherIdentityNo), undefined],
    ];

    expect(await numbersOf('rows', accountant)).toEqual([
      [1, '0300000001', maskPartnerNumber(accountNo)],
      ...inError,
    ]);
    expect(await numbersOf('error-rows', await signInOtherClerk())).toEqual(inError);
    expect(await numbersOf('account-notes', accountant)).toEqual([
      [3, '0300000003', maskPartnerNumber(inGroups)],
    ]);
    // Who uploaded the file reads what they typed.
    expect(await numbersOf('rows', clerk)).toEqual([
      [1, '0300000001', accountNo],
      [2, identityNo, undefined],
      [4, otherIdentityNo, undefined],
    ]);
    expect(await numbersOf('account-notes', clerk)).toEqual([[3, '0300000003', inGroups]]);
  });

  it('keeps the number of a person masked once they are deleted while the row waits (QT-34 a)', async () => {
    const accountNo = '0021000987654';
    const person = await createPartner('NCC-05', 'Nguyễn Văn An', {
      kind: EPartnerKind.Individual,
    });
    await addAccount(person, accountNo);
    const done = await runImport([organizationRow(1, { [BankAccountNo]: accountNo })]);
    const cells = { [BankAccountNo]: maskPartnerNumber(accountNo) };
    expect(await tabRowsOf(done.id)).toMatchObject([
      { cells, suggestions: [{ partner: { id: person.id } }] },
    ]);

    // Its account goes with it: the directory no longer has the number.
    await deletePartner(person);

    expect(await tabRowsOf(done.id)).toMatchObject([{ cells, suggestions: [] }]);
  });

  it('masks the numbers of a row that says neither kind, as those of a person (QT-34 a)', async () => {
    const cells = {
      [Name]: 'Trần Thị Bình',
      [TaxCode]: '8001234567',
      [IdentityNo]: '001090054321',
      [IsCustomer]: 'Có',
      [BankAccountNo]: '0021000987654',
    };
    const done = await runImport([
      { rowNumber: 1, cells: { ...cells, [Kind]: 'Cá nhân KD' } },
      { rowNumber: 2, cells },
      // An organization, in error for its tax code: its numbers are no person's (QT-34 d).
      organizationRow(3, { [TaxCode]: 'AB12345', [BankAccountNo]: '19036868686868' }),
    ]);
    const numbersInFileOf = async (viewer: ISignedIn) => {
      const reply = await get(`/partner-imports/${done.id}/error-rows`, viewer);
      return z
        .array(partnerImportRowSchema)
        .parse(reply.data)
        .map((row) => [row.cells[TaxCode], row.cells[IdentityNo], row.cells[BankAccountNo]]);
    };
    const typed = ['8001234567', '001090054321', '0021000987654'];
    const masked = typed.map(maskPartnerNumber);
    const ofOrganization = ['AB12345', undefined, '19036868686868'];

    expect(await numbersInFileOf(await signInOtherClerk())).toEqual([
      masked,
      masked,
      ofOrganization,
    ]);
    expect(await numbersInFileOf(clerk)).toEqual([typed, typed, ofOrganization]);
  });

  it('names the merged partner a row matched, merged before the row was checked or since (QT-21 f)', async () => {
    const taxCode = '8001234567';
    const person = await createPartner('DT00131', 'Nguyễn Văn An', {
      kind: EPartnerKind.Individual,
      taxCode,
    });
    const checkedBefore = await runImport([organizationRow(1, { [TaxCode]: taxCode })]);
    await app.prisma.partner.update({
      where: { id: person.id },
      data: { status: EPartnerStatus.Merged, mergedIntoId: minhAn.id },
    });
    const shown = {
      // The number of the person it was, though the partner kept is an organization (QT-34 a).
      cells: { [TaxCode]: maskPartnerNumber(taxCode) },
      suggestions: [
        {
          partner: { id: minhAn.id },
          signals: [EPartnerDuplicateSignal.TaxCode],
          matchedMerged: { id: person.id, code: 'DT00131', name: 'Nguyễn Văn An' },
        },
      ],
    };

    expect(await tabRowsOf(checkedBefore.id)).toMatchObject([shown]);
    // Skipped, so that the next file is not told the partner waits already.
    await resolve(await pendingRowOf(checkedBefore.id), {
      action: EPartnerImportRowAction.Skip,
      reason: 'Nhập lại bằng tệp mới',
    });
    const checkedAfter = await runImport([organizationRow(2, { [TaxCode]: taxCode })]);
    expect(await tabRowsOf(checkedAfter.id)).toMatchObject([shown]);
  });

  describe('with a person in error (UC 4.6 step 7, QT-34 a, b)', () => {
    const uploadPersonInError = (): Promise<IPartnerImport> =>
      runImport([
        {
          rowNumber: 1,
          cells: {
            [Name]: 'Trần Thị Bình',
            [Kind]: 'Cá nhân',
            [TaxCode]: 'AB12345',
            [IdentityNo]: '001090054321',
            [IsCustomer]: 'Có',
            [BankShortName]: 'Techcombank',
            [BankAccountNo]: '0021000987654',
            [BankAccountHolder]: 'TRAN THI BINH',
          },
        },
      ]);

    it('gives the error file as typed to who uploaded it and to who may edit partners, the list of rows to the first alone', async () => {
      const done = await uploadPersonInError();
      const numbersFor = async (path: string, viewer: ISignedIn) => {
        const reply = await get(`/partner-imports/${done.id}/${path}`, viewer);
        expect(reply.status).toBe(200);
        return z
          .array(partnerImportRowSchema)
          .parse(reply.data)
          .map(({ cells }) => [cells[TaxCode], cells[IdentityNo], cells[BankAccountNo]]);
      };
      const typed = [['AB12345', '001090054321', '0021000987654']];
      const masked = [['***2345', '********4321', '*********7654']];
      const otherClerk = await signInOtherClerk();

      expect(await numbersFor('error-rows', clerk)).toEqual(typed);
      expect(await numbersFor('error-rows', accountant)).toEqual(typed);
      expect(await numbersFor('error-rows', otherClerk)).toEqual(masked);
      expect(await numbersFor('rows', clerk)).toEqual(typed);
      expect(await numbersFor('rows', accountant)).toEqual(masked);
      expect(await numbersFor('rows', otherClerk)).toEqual(masked);
    });

    it('gives nothing of it to who uploaded it, once they are an administrator', async () => {
      const done = await uploadPersonInError();
      const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
      await grantRole(app, clerk.id, mindra.id, CompanyRole.COMPANY_ADMIN);

      const replies = [
        await get(`/partner-imports/${done.id}/error-rows`),
        await get(`/partner-imports/${done.id}/rows`),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual(
        Array(replies.length).fill([403, EApiErrorCode.PermissionDenied]),
      );
    });
  });

  it('answers a partner merged or deleted since the rows were read with the codes the page explains', async () => {
    const waiting = await pendingRowOf((await runImport([minhAnRow()])).id);
    const kept = await createPartner('DT00126', 'Vật tư Minh An');
    await app.prisma.partner.update({
      where: { id: minhAn.id },
      data: { status: EPartnerStatus.Merged, mergedIntoId: kept.id },
    });
    const use = (partnerId: string): Promise<IReply> =>
      resolve(waiting, { action: EPartnerImportRowAction.UseExisting, partnerId });

    const merged = await use(minhAn.id);
    await app.prisma.partner.update({ where: { id: kept.id }, data: { deletedAt: new Date() } });
    const deleted = await use(kept.id);

    expect([merged.status, merged.code]).toEqual([409, EApiErrorCode.PartnerMerged]);
    expect([deleted.status, deleted.code]).toEqual([404, EApiErrorCode.NotFound]);
    const row = await app.prisma.partnerImportRow.findUniqueOrThrow({ where: { id: waiting.id } });
    expect(row.result).toBe(Pending);
  });

  it('lists the rows of a failed import it never reached in the error file (UC 4.6 3a)', async () => {
    const failed = await app.prisma.partnerImport.create({
      data: {
        fileName: 'DanhBa-bo-sung.xlsx',
        status: EPartnerImportStatus.Failed,
        totalRows: 3,
        lastRowNumber: 4,
        failedAtRowNumber: 2,
        createdById: clerk.id,
        rows: {
          create: [
            {
              rowNumber: 1,
              cells: { [Code]: 'NK001' },
              result: InError,
              reasonCode: EPartnerImportRowReason.Required,
              reasonColumn: Name,
              checkedAt: new Date(),
            },
            { rowNumber: 2, cells: { [Name]: 'Công ty Hàng 2' } },
            { rowNumber: 4, cells: { [Name]: 'Công ty Hàng 4' } },
          ],
        },
      },
    });

    const reply = await get(`/partner-imports/${failed.id}/error-rows`);

    expect(reply.status).toBe(200);
    expect(
      z
        .array(partnerImportRowSchema)
        .parse(reply.data)
        .map(({ rowNumber, result }) => [rowNumber, result]),
    ).toEqual([
      [1, InError],
      [2, null],
      [4, null],
    ]);
    expect(
      partnerImportSchema.parse((await get(`/partner-imports/${failed.id}`)).data),
    ).toMatchObject({
      status: EPartnerImportStatus.Failed,
      failedAtRowNumber: 2,
      errorCount: 1,
    });
  });

  it('fails an import at the row a database error stops, and creates nothing twice when the file is sent again (UC 4.6 3a)', async () => {
    const file: IPartnerImportRowInput[] = [
      organizationRow(1),
      {
        rowNumber: 2,
        cells: {
          [Name]: 'Công ty CP In Hoa Sen',
          [Kind]: 'Tổ chức',
          [TaxCode]: '0108765432',
          [IsCustomer]: 'Có',
        },
      },
      organizationRow(3),
      organizationRow(4),
    ];

    const failed = await whileDatabaseFailsAtNk003(() => runImport(file));

    expect(failed).toMatchObject({
      status: EPartnerImportStatus.Failed,
      failedAtRowNumber: 3,
      importedCount: 2,
      errorCount: 0,
      skippedCount: 0,
      pendingCount: 0,
    });
    // The rows before row 3 keep what they did; row 3 and the rows after it have no result.
    expect(await resultsOf(failed.id)).toEqual([
      [1, Imported],
      [2, Imported],
      [3, null],
      [4, null],
    ]);
    expect(await importedCodes()).toEqual(['DT00126', 'NK001']);

    const again = await runImport(file);

    expect(again).toMatchObject({
      status: EPartnerImportStatus.Completed,
      importedCount: 2,
      errorCount: 0,
      skippedCount: 1,
      pendingCount: 1,
    });
    expect(
      (await rowsOf(again.id)).map(({ rowNumber, result, reason }) => [
        rowNumber,
        result,
        reason?.code,
      ]),
    ).toEqual([
      [1, Skipped, EPartnerImportRowReason.CodeExists],
      [2, Pending, EPartnerImportRowReason.DuplicateSuggested],
    ]);
    // The row without a code waits on the partner the failed import made of it.
    expect((await pendingRowOf(again.id)).suggestions).toMatchObject([
      {
        partner: { code: 'DT00126', name: 'Công ty CP In Hoa Sen' },
        signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SameName],
      },
    ]);
    expect(await importedCodes()).toEqual(['DT00126', 'NK001', 'NK003', 'NK004']);
  });

  it('takes up an import a stop left running at its first row without a result (UC 4.6 3a)', async () => {
    // What a server stopped during row 3 leaves: rows 1 and 2 checked, the import still running.
    const first = await createPartner('NK001', 'Công ty Hàng 1', { taxCode: '0300000001' });
    const checkedAt = new Date(Date.UTC(2027, 0, 5, 2, 0));
    const left = await app.prisma.partnerImport.create({
      data: {
        fileName: 'DanhBa-bo-sung-2028.xlsx',
        status: EPartnerImportStatus.Processing,
        totalRows: 4,
        lastRowNumber: 4,
        createdById: clerk.id,
        rows: {
          create: [
            {
              rowNumber: 1,
              cells: organizationRow(1).cells,
              result: Imported,
              partnerId: first.id,
              checkedAt,
            },
            {
              rowNumber: 2,
              cells: { [Code]: 'NK002' },
              result: InError,
              reasonCode: EPartnerImportRowReason.Required,
              reasonColumn: Name,
              checkedAt,
            },
            { rowNumber: 3, cells: organizationRow(3).cells },
            { rowNumber: 4, cells: organizationRow(4).cells },
          ],
        },
      },
    });

    // What a server runs as it starts.
    app.get(PartnerImportRunner).onApplicationBootstrap();
    const done = await waitFor(left.id);

    expect(done).toMatchObject({
      status: EPartnerImportStatus.Completed,
      importedCount: 3,
      errorCount: 1,
      failedAtRowNumber: null,
    });
    const rows = await app.prisma.partnerImportRow.findMany({
      where: { importId: left.id },
      orderBy: { rowNumber: 'asc' },
      select: {
        rowNumber: true,
        result: true,
        partner: { select: { code: true } },
        checkedAt: true,
      },
    });
    // Row 1 checked again would be skipped, its code now taken: it kept its first result.
    expect(rows.slice(0, 2)).toEqual([
      { rowNumber: 1, result: Imported, partner: { code: 'NK001' }, checkedAt },
      { rowNumber: 2, result: InError, partner: null, checkedAt },
    ]);
    expect(rows.slice(2).map(({ result, partner }) => [result, partner?.code])).toEqual([
      [Imported, 'NK003'],
      [Imported, 'NK004'],
    ]);
    // The run added the partners of rows 3 and 4, each once.
    expect(
      await app.prisma.auditLog.findMany({
        where: { traceId: left.id },
        orderBy: { seq: 'asc' },
        select: { action: true, objectType: true, after: true },
      }),
    ).toMatchObject([
      {
        action: EAuditAction.Create,
        objectType: EAuditObjectType.Partner,
        after: { code: 'NK003' },
      },
      {
        action: EAuditAction.Create,
        objectType: EAuditObjectType.Partner,
        after: { code: 'NK004' },
      },
    ]);
    expect(await partnerCount()).toBe(1 + 3);
  });

  it('turns away a request it cannot save, and takes a large body on this route only', async () => {
    expect((await upload([organizationRow(1), organizationRow(1)])).status).toBe(400);
    expect((await upload([])).status).toBe(400);
    const unknownColumn = await post('/partner-imports', {
      fileName: 'a.xlsx',
      rows: [{ rowNumber: 1, cells: { colour: 'xanh' } }],
    });
    expect(unknownColumn.code).toBe(EApiErrorCode.ValidationFailed);

    // About 160 KB: past the 100 KB every other route takes.
    const notes = Array.from({ length: 40 }, (_, index) =>
      organizationRow(index + 1, { [Note]: 'n'.repeat(4000) }),
    );
    const large = await runImport(notes);
    expect(large).toMatchObject({ errorCount: 40 });
    expect((await rowsOf(large.id, '?limit=1'))[0]?.reason).toEqual({
      code: EPartnerImportRowReason.TooLong,
      column: Note,
      value: null,
    });
    const elsewhere = await post(
      '/partners',
      partnerBody({ name: 'Ghi chú dài', note: 'n'.repeat(160_000) }),
    );
    expect(elsewhere.status).toBe(413);

    const cell = 'x'.repeat(PARTNER_IMPORT_CELL_MAX_LENGTH);
    const cells = Object.fromEntries(
      Object.values(EPartnerImportColumn).map((column) => [column, cell]),
    );
    const rowCount = Math.ceil(PARTNER_IMPORT_MAX_BODY_BYTES / JSON.stringify(cells).length) + 1;
    const tooLarge = await upload(
      Array.from({ length: rowCount }, (_, index) => ({ rowNumber: index + 1, cells })),
    );
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.code).toBe(EApiErrorCode.PartnerImportTooLarge);
    expect(await app.prisma.partnerImport.count()).toBe(1);
  });
});
