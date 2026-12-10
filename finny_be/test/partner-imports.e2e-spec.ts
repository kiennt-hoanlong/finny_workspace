import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerDuplicateSignal,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSource,
  EPartnerStatus,
  EPermissionAction,
  IPartner,
  IPartnerImport,
  IPartnerImportRow,
  IPartnerImportRowInput,
  IWorkingCompany,
  PARTNER_IMPORT_CELL_MAX_LENGTH,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  TPartnerImportCells,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  loginResultSchema,
  pageMetaSchema,
  partnerImportPendingRowSchema,
  partnerImportRowSchema,
  partnerImportSchema,
  partnerMergeSuggestionSchema,
  partnerSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 3;

const { Imported, Error: InError, Skipped, Pending } = EPartnerImportRowResult;
const { Code, Name, Kind, TaxCode, IsCustomer, IsSupplier, IdentityNo, Note } =
  EPartnerImportColumn;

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
    [IsCustomer]: 'x',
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
    [IsSupplier]: 'x',
    ...change,
  },
});

describe('FIN-03 UC 4.6: importing partners from Excel', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  /** An accountant of Hoàn Long: "Không phải, tạo mới" remembers the pair (QT-22 e). */
  let accountant: ISignedIn;
  /** Not an accountant: "Không phải, tạo mới" leaves a merge suggestion waiting (QT-22 f). */
  let clerk: ISignedIn;
  /** "Công ty TNHH Vật tư Minh An", the partner of the examples. */
  let minhAn: IPartner;

  const signInAt = async (company: IWorkingCompany, role: CompanyRole): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: company.id, name: `Người ${role}` });
    await grantRole(app, user.id, company.id, role);
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    return { id: user.id, token: session.accessToken, companyId: company.id };
  };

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

  const pendingRowOf = async (id: string): Promise<IPartnerImportRow> => {
    const [row, ...others] = await rowsOf(id, `?result=${Pending}`);
    expect(others).toEqual([]);
    if (!row) {
      throw new Error(`Import ${id} has no row waiting`);
    }
    return row;
  };

  const resolve = (row: IPartnerImportRow, body: object, as: ISignedIn = clerk): Promise<IReply> =>
    post(`/partner-import-rows/${row.id}/resolve`, body, as);

  const partnerCount = (): Promise<number> => app.prisma.partner.count();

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
      cells: { [Code]: 'NK037', [Kind]: 'Tổ chức', [TaxCode]: '0300000037', [IsCustomer]: 'x' },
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
    expect(partnerImportRowSchema.parse(chosen.data)).toMatchObject({
      result: Skipped,
      reason: { code: EPartnerImportRowReason.UsedExisting, column: null, value: 'DT00125' },
      partner: { id: minhAn.id, code: 'DT00125' },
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
          [IsCustomer]: 'x',
          [EPartnerImportColumn.BankShortName]: 'VIETCOMBANK',
          [EPartnerImportColumn.BankAccountNo]: '0011 0045 67890',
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
        accountNo: '0011004567890',
        accountHolder: 'CONG TY CP IN HOA SEN',
        isDefault: true,
      },
    ]);
    expect(await rowsOf(done.id)).toEqual([]);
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
    // UC 4.6 step 6: the skip is logged on the import.
    expect(
      await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.PartnerImport, action: EAuditAction.Update },
        select: { objectId: true, before: true, after: true },
      }),
    ).toEqual([
      {
        objectId: earlier.id,
        before: { rowNumber: 1, result: Pending },
        after: { rowNumber: 1, result: Skipped, reason: 'Trùng nhà cung cấp cũ' },
      },
    ]);
    const third = await runImport([minhAnRow(1, { [Name]: 'Minh An Hà Nội' })]);
    expect(third).toMatchObject({ skippedCount: 0, pendingCount: 1 });
  });

  it('creates the partner of a row despite the hint, and leaves a merge suggestion (QT-22 e, f)', async () => {
    const byClerk = await pendingRowOf((await runImport([minhAnRow()])).id);

    const created = await resolve(byClerk, { action: EPartnerImportRowAction.CreateNew });

    expect(created.status).toBe(200);
    const row = partnerImportRowSchema.parse(created.data);
    expect(row).toMatchObject({
      result: Imported,
      reason: null,
      partner: { code: 'DT00126', name: 'Cty Minh An' },
      isCodeAssigned: true,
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
    const pair = await app.prisma.partnerMergeSuggestion.findFirstOrThrow({
      where: { firstPartnerId: partnerImportRowSchema.parse(remembered.data).partner?.id },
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
          [IsCustomer]: 'x',
        },
      },
    ]);

    const reply = await get(`/partner-import-rows/pending?importId=${done.id}`);
    const [row] = z.array(partnerImportPendingRowSchema).parse(reply.data);

    expect(row?.cells).toMatchObject({ [TaxCode]: '********2345', [IdentityNo]: '********2345' });
    expect(row?.import).toMatchObject({ id: done.id, source: EPartnerImportSource.Excel });
    expect(row?.suggestions[0]?.partner.taxCode).toBe('********2345');
    expect((await pendingRowOf(done.id)).cells[TaxCode]).toBe('001085012345');
  });

  it('shows the cells of an import as typed only to who uploaded the file (QT-34 a, b)', async () => {
    const done = await runImport([
      {
        rowNumber: 1,
        cells: {
          [Name]: 'Trần Thị Bình',
          [Kind]: 'Cá nhân',
          [TaxCode]: 'AB12345',
          [IdentityNo]: '001090054321',
          [IsCustomer]: 'x',
        },
      },
    ]);
    const rowsAs = async (path: string, as: ISignedIn): Promise<IPartnerImportRow[]> => {
      const reply = await get(`/partner-imports/${done.id}/${path}`, as);
      expect(reply.status).toBe(200);
      return z.array(partnerImportRowSchema).parse(reply.data);
    };

    const [own] = await rowsAs('error-rows', clerk);
    const [errorRow] = await rowsAs('error-rows', accountant);
    const [listed] = await rowsAs('rows', accountant);

    expect(own?.cells).toMatchObject({ [TaxCode]: 'AB12345', [IdentityNo]: '001090054321' });
    for (const row of [errorRow, listed]) {
      expect(row?.cells).toMatchObject({ [TaxCode]: '***2345', [IdentityNo]: '********4321' });
    }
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
