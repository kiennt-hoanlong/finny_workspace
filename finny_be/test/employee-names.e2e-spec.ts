import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
  USER_NAME_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, User } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { renameLinkedEmployees } from '../src/modules/employees/linked-employee-names';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import { linkedEmployeeNamesStep } from '../src/modules/seed-update/steps/linked-employee-names.step';
import {
  allow,
  createCompany,
  createEmployee,
  createUser,
  grantRole,
  registerAt,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { accountLedgerSchema } from './support/ledger-schemas';
import { runInOrder, waitForBlocked } from './support/overlap';
import { userDetailSchema } from './support/schemas';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Fin01, Fin01Hr } = EAuditModule;
const FIRST = 'Nguyễn Văn A';
const SECOND = 'Nguyễn Văn An';
const THIRD = 'Nguyễn Văn Ân';
const MIGRATION = path.join(
  __dirname,
  '../prisma/migrations/20261229040100_fin13_line_employee_name_backfill/migration.sql',
);

/** TASK-1419, FIN-01 QT-21 l and Bảng 4.4 row 2: where a new name shows, and where the old one stays. */
describe('The name of an employee after their account is renamed (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let chief: IClerk;
  let admin: IClerk;
  let person: User;
  let recordId: string;
  let command: ISeedUpdateCommand;

  const recordOf = async (userId: string, companyId: string) =>
    app.prisma.employee.findUniqueOrThrow({
      where: { companyId_userId: { companyId, userId } },
    });
  const rename = async (name: string, over: object = {}): Promise<IReply> => {
    const detail = userDetailSchema.parse(
      (await app.api.get(`/users/${person.id}`, { token: admin.token })).data,
    );
    return app.api.patch(`/users/${person.id}`, {
      token: admin.token,
      companyId: admin.companyId,
      body: {
        email: detail.email,
        name,
        phone: detail.phone,
        defaultCompanyId: detail.defaultCompanyId,
        updatedAt: detail.updatedAt,
        ...over,
      },
    });
  };
  const renamed = async (name: string): Promise<void> => {
    expect((await rename(name)).status).toBe(200);
  };
  const linesFor = (employeeId: string | null = recordId): IJournalEntryLineInput[] => [
    lineOf(books.accounts.expense, { debit: 1_000_000 }, { employeeId }),
    lineOf(books.accounts.vat, { credit: 1_000_000 }),
  ];
  const save = async (post: boolean, lines = linesFor()): Promise<IJournalEntry> => {
    const reply = await journalApi(app.api, chief).create({ ...entryOf(books, lines), post });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };
  const nameOn = async (id: string): Promise<string | undefined> =>
    journalEntryDetailSchema.parse((await journalApi(app.api, chief).read(id)).data).lines[0]
      ?.employee?.name;
  const namesInLedger = async (): Promise<(string | undefined)[]> => {
    const reply = await app.api.get(
      `/ledger/accounts/${books.accounts.expense.id}?from=2027-01-01&to=2027-02-28`,
      { token: chief.token, companyId: chief.companyId },
    );
    expect(reply.status).toBe(200);
    return accountLedgerSchema.parse(reply.data).lines.map(({ employee }) => employee?.name);
  };
  const correct = (id: string, action: string, body: object): Promise<IReply> =>
    app.api.post(`/journal-entries/${id}/${action}`, {
      token: chief.token,
      companyId: chief.companyId,
      body,
      headers: { 'Idempotency-Key': randomUUID() },
    });

  /** Amends the entry with this person on its first line; answers its new version. */
  const amend = async (
    entry: IJournalEntry,
    version: number,
    employeeId: string,
    description = 'Chi phí tư vấn, sửa',
  ): Promise<number> => {
    const reply = await correct(entry.id, 'amend', {
      version,
      reason: 'Sửa diễn giải theo hóa đơn',
      entry: {
        postingDate: entry.postingDate,
        documentDate: entry.documentDate,
        description,
        currencyCode: entry.currencyCode,
        exchangeRate: entry.exchangeRate,
        templateId: null,
        inputMode: entry.inputMode,
        lines: linesFor(employeeId).map((line, index) => ({
          ...line,
          id: entry.lines[index]?.id,
        })),
        attachments: [],
        cashFlowOverrides: [],
      },
    });
    expect(reply.status).toBe(200);
    return z.looseObject({ entry: z.looseObject({ version: z.number() }) }).parse(reply.data).entry
      .version;
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    await allow(app, CompanyRole.COMPANY_ADMIN, [
      [Fin01, View],
      [Fin01, Update],
      [Fin01Hr, View],
    ]);
    const actor = await registerAt(app, books.company, [CompanyRole.COMPANY_ADMIN]);
    admin = { token: actor.accessToken, userId: actor.user.id, companyId: books.company.id };
    person = await createUser(app, { name: FIRST });
    await createEmployee(app, person.id, books.company.id);
    const record = await recordOf(person.id, books.company.id);
    recordId = record.id;
    await app.prisma.employee.update({ where: { id: recordId }, data: { fullName: FIRST } });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await command.close();
    await app.close();
  });

  it('US-09 H104 shows the new code of an employee on an entry posted under the old one (QT-21 a)', async () => {
    await allow(app, CompanyRole.HR, [
      [Fin01Hr, View],
      [Fin01Hr, Update],
    ]);
    const hr = await registerAt(app, books.company, [CompanyRole.HR]);
    const entry = await save(true);
    const { departmentId, updatedAt } = await recordOf(person.id, books.company.id);

    const changed = await app.api.patch(`/employees/${recordId}`, {
      token: hr.accessToken,
      companyId: hr.companyId,
      body: {
        code: 'NV99',
        fullName: FIRST,
        userId: person.id,
        departmentId,
        jobTitle: null,
        managerId: null,
        citizenId: '001190012345',
        hireDate: null,
        updatedAt: updatedAt.toISOString(),
      },
    });

    expect(changed.status).toBe(200);
    const { data } = await journalApi(app.api, chief).read(entry.id);
    const [line] = journalEntryDetailSchema.parse(data).lines;
    expect(line?.employee).toMatchObject({ code: 'NV99', name: FIRST });
    const ledger = await app.api.get(
      `/ledger/accounts/${books.accounts.expense.id}?from=2027-01-01&to=2027-02-28`,
      { token: chief.token, companyId: chief.companyId },
    );
    expect(accountLedgerSchema.parse(ledger.data).lines[0]?.employee?.code).toBe('NV99');
  });

  it('H63 reaches every linked record, at whatever company and whatever its state, with a line each, and no other', async () => {
    const other = await createCompany(app);
    await createEmployee(app, person.id, other.id, EmployeeStatus.RESIGNED);
    const stranger = await createUser(app, { name: FIRST });
    await createEmployee(app, stranger.id, books.company.id);

    await renamed(SECOND);

    expect((await recordOf(person.id, books.company.id)).fullName).toBe(SECOND);
    expect((await recordOf(person.id, other.id)).fullName).toBe(SECOND);
    expect((await recordOf(stranger.id, books.company.id)).fullName).toBe('Test Employee');
    const lines = await app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.Employee, action: EAuditAction.Update },
      orderBy: { companyId: 'asc' },
      select: { companyId: true, actorId: true, before: true, after: true },
    });
    expect(lines).toEqual(
      [books.company.id, other.id].sort().map((companyId) => ({
        companyId,
        actorId: admin.userId,
        before: { fullName: companyId === other.id ? 'Test Employee' : FIRST },
        after: { fullName: SECOND },
      })),
    );
  });

  it('H63 names the head of a department anew', async () => {
    const { departmentId } = await recordOf(person.id, books.company.id);
    await app.prisma.department.update({
      where: { id: departmentId },
      data: { headUserId: person.id },
    });

    await renamed(SECOND);

    const reply = await app.api.get('/departments', { token: admin.token });
    expect(reply.status).toBe(200);
    expect(JSON.stringify(reply.data)).toContain(SECOND);
    expect(JSON.stringify(reply.data)).not.toContain(`"${FIRST}"`);
  });

  it('E55 leaves the records alone when the save keeps the name, or is refused', async () => {
    expect((await rename(FIRST, { phone: '0912 345 678' })).status).toBe(200);
    expect((await rename(SECOND, { updatedAt: new Date(0).toISOString() })).status).toBe(409);

    expect((await recordOf(person.id, books.company.id)).fullName).toBe(FIRST);
    expect(
      await app.prisma.auditLog.count({ where: { objectType: EAuditObjectType.Employee } }),
    ).toBe(0);
  });

  it('H64 keeps on each posted entry, and in the ledger, the name of the day it was posted', async () => {
    const before = await save(true);
    const draft = await save(false);
    await renamed(SECOND);
    const between = await save(true);
    await renamed(THIRD);
    const after = await save(true);

    expect(await nameOn(before.id)).toBe(FIRST);
    expect(await nameOn(between.id)).toBe(SECOND);
    expect(await nameOn(after.id)).toBe(THIRD);
    expect(await namesInLedger()).toEqual([FIRST, SECOND, THIRD]);
    // Not posted yet: the name of today, then the one of the day it is posted.
    expect(await nameOn(draft.id)).toBe(THIRD);
    expect((await journalApi(app.api, chief).post(draft.id, draft.version)).status).toBe(200);
    await renamed(FIRST);
    expect(await nameOn(draft.id)).toBe(THIRD);
  });

  it('E51 keeps the name through an amendment, takes the one of the day for a person put on it then, and keeps both in the history', async () => {
    const entry = await save(true);
    const other = await createUser(app, { name: 'Trần Thị B' });
    await createEmployee(app, other.id, books.company.id);
    const otherId = (await recordOf(other.id, books.company.id)).id;
    await renamed(SECOND);
    const second = await amend(entry, entry.version, recordId);
    expect(await nameOn(entry.id)).toBe(FIRST);
    const third = await amend(entry, second, otherId);
    expect(await nameOn(entry.id)).toBe('Test Employee');
    await amend(entry, third, recordId);
    expect(await nameOn(entry.id)).toBe(SECOND);

    const revision = await app.api.get(`/journal-entries/${entry.id}/revisions/2`, {
      token: chief.token,
      companyId: chief.companyId,
    });
    expect(JSON.stringify(revision.data)).toContain(FIRST);
    expect(JSON.stringify(revision.data)).not.toContain(SECOND);
  });

  it('E52 gives a reversal the name of the day it is posted, and leaves the entry it reverses', async () => {
    const entry = await save(true);
    await renamed(SECOND);
    const basis = await storeEvidence(app, books.company.id, chief.userId);

    const reply = await correct(entry.id, 'reversal', {
      version: entry.version,
      postingDate: '2027-02-05',
      reversalBasis: 'Biên bản đối chiếu số 12',
      basisFileIds: [basis.id],
    });

    expect(reply.status).toBe(201);
    const reversal = z.looseObject({ entry: z.looseObject({ id: z.uuid() }) }).parse(reply.data);
    await renamed(THIRD);
    expect(await nameOn(entry.id)).toBe(FIRST);
    expect(await nameOn(reversal.entry.id)).toBe(SECOND);
  });

  it('E53 finds the marks of the entries posted before the release, from the log', async () => {
    const before = await save(true);
    await renamed(SECOND);
    const between = await save(true);
    const draft = await save(false);
    await renamed(THIRD);
    // Amended after the last change of name: posted first when the person had the second one.
    await amend(between, between.version, recordId);
    await app.prisma.journalEntryLine.updateMany({ data: { employeeNameLogSeq: null } });
    // Without its mark, a line would show the first name of all.
    expect(await nameOn(between.id)).toBe(FIRST);
    const sql = readFileSync(MIGRATION, 'utf8');
    const backfill = sql.slice(sql.indexOf('WITH "found"'));

    await app.prisma.$executeRawUnsafe(backfill);

    expect(await nameOn(before.id)).toBe(FIRST);
    expect(await nameOn(between.id)).toBe(SECOND);
    expect(await nameOn(draft.id)).toBe(THIRD);
    expect(await app.prisma.$executeRawUnsafe(backfill)).toBe(0);
  });

  it('E59 finds the mark of a person an amendment put on the line before the release, and mends one left from who was there', async () => {
    const other = await createUser(app, { name: FIRST });
    await createEmployee(app, other.id, books.company.id);
    const otherId = (await recordOf(other.id, books.company.id)).id;
    await renamed(SECOND);
    const swapped = await save(true, linesFor(otherId));
    await renamed(THIRD);
    const version = await amend(swapped, swapped.version, recordId);
    await amend(swapped, version, recordId, 'Chi phí tư vấn, sửa lần hai');
    await renamed(FIRST);
    const lineId = swapped.lines[0]?.id;
    const { employeeNameLogSeq: right } = await app.prisma.journalEntryLine.findUniqueOrThrow({
      where: { id: lineId },
    });
    expect(await nameOn(swapped.id)).toBe(THIRD);
    const foreign = await app.prisma.auditLog.findFirstOrThrow({
      where: { objectType: { not: EAuditObjectType.Employee } },
      orderBy: { seq: 'asc' },
    });
    const sql = readFileSync(MIGRATION, 'utf8');
    const backfill = sql.slice(sql.indexOf('WITH "found"'));

    for (const left of [null, foreign.seq]) {
      await app.prisma.journalEntryLine.update({
        where: { id: lineId },
        data: { employeeNameLogSeq: left },
      });
      expect(await app.prisma.$executeRawUnsafe(backfill)).toBe(1);
      expect(
        (await app.prisma.journalEntryLine.findUniqueOrThrow({ where: { id: lineId } }))
          .employeeNameLogSeq,
      ).toBe(right);
      expect(await nameOn(swapped.id)).toBe(THIRD);
    }
    expect(await app.prisma.$executeRawUnsafe(backfill)).toBe(0);
  });

  it('E57 lets the log go at the end of its retention, and leaves the entries and their marks untouched', async () => {
    const before = await save(true);
    await renamed(SECOND);
    const after = await save(true);
    const booksNow = () =>
      Promise.all([
        app.prisma.journalEntry.findMany({ orderBy: { id: 'asc' } }),
        app.prisma.journalEntryLine.findMany({ orderBy: { id: 'asc' } }),
      ]);
    const kept = await booksNow();
    expect(kept[1].filter((line) => line.employeeNameLogSeq !== null)).toHaveLength(1);

    const removed = await app.prisma.$transaction((tx) =>
      app
        .get(AuditLogService)
        .purgeBefore(
          tx,
          composeSystemAuditContext(EAuditSource.Setup),
          new Date(Date.now() + 1000),
        ),
    );

    expect(removed).toBeGreaterThan(0);
    expect(await booksNow()).toEqual(kept);
    expect(await nameOn(after.id)).toBe(SECOND);
    // What the retention costs: the old name went with the line that held it.
    expect(await nameOn(before.id)).toBe(SECOND);
  });

  it('E58 keeps the 00:00 job behind a rename, without the log the rename still has to write', async () => {
    // Resigned at one company, still working at the other: only the role goes, not the account.
    const other = await createCompany(app);
    await createEmployee(app, person.id, other.id, EmployeeStatus.RESIGNED);
    await grantRole(app, person.id, other.id, CompanyRole.ACCOUNTANT);
    let job: Promise<void> | undefined;

    await app.prisma.$transaction(
      async (tx) => {
        await tx.user.update({ where: { id: person.id }, data: { name: SECOND } });
        await renameLinkedEmployees(tx, person.id, SECOND);
        job = app.get(ResignationJobService).run();
        await waitForBlocked(app, 1);
        // Held by the job, this would be a deadlock: the rename writes its lines last.
        await tx.$queryRaw`SELECT 1 FROM "audit_log_head" FOR UPDATE NOWAIT`;
      },
      { timeout: 20_000 },
    );
    await job;

    expect((await recordOf(person.id, other.id)).fullName).toBe(SECOND);
    expect((await recordOf(person.id, other.id)).resignationProcessedAt).not.toBeNull();
    expect(await app.prisma.userCompanyRole.count({ where: { userId: person.id } })).toBe(0);
  });

  it('E60 refuses a record form opened before the rename, which would bring the old name back', async () => {
    await allow(app, CompanyRole.HR, [
      [Fin01Hr, View],
      [Fin01Hr, Update],
    ]);
    const hr = await registerAt(app, books.company, [CompanyRole.HR]);
    const opened = await recordOf(person.id, books.company.id);
    await renamed(SECOND);

    const reply = await app.api.patch(`/employees/${recordId}`, {
      token: hr.accessToken,
      companyId: books.company.id,
      body: {
        fullName: opened.fullName,
        userId: person.id,
        departmentId: opened.departmentId,
        jobTitle: 'Kế toán',
        managerId: null,
        citizenId: '079200001234',
        hireDate: null,
        updatedAt: opened.updatedAt.toISOString(),
      },
    });

    expect(reply.status).toBe(409);
    expect(reply.code).toBe(EApiErrorCode.EmployeeChanged);
    expect(await recordOf(person.id, books.company.id)).toMatchObject({
      fullName: SECOND,
      jobTitle: opened.jobTitle,
    });
  });

  it('X1 shows the new name on the employee pages, the departments and a new entry, and the old one on what is posted', async () => {
    await allow(app, CompanyRole.HR, [[Fin01Hr, View]]);
    const hr = await registerAt(app, books.company, [CompanyRole.HR]);
    const posted = await save(true);
    await app.prisma.department.update({
      where: { id: (await recordOf(person.id, books.company.id)).departmentId },
      data: { headUserId: person.id },
    });

    await renamed(SECOND);

    const pages: [string, string][] = [
      [hr.accessToken, '/employees'],
      [hr.accessToken, `/employees/${recordId}`],
      [admin.token, '/departments'],
      [chief.token, `/accounting/lookups/employees?q=${encodeURIComponent(SECOND)}`],
    ];
    for (const [token, path] of pages) {
      const reply = await app.api.get(path, { token, companyId: books.company.id });
      expect({ path, status: reply.status }).toEqual({ path, status: 200 });
      expect(JSON.stringify(reply.data)).toContain(`"${SECOND}"`);
      expect(JSON.stringify(reply.data)).not.toContain(`"${FIRST}"`);
    }
    expect(await nameOn(posted.id)).toBe(FIRST);
    expect(await namesInLedger()).toEqual([FIRST]);
  });

  it('E61 carries the longest name, with markup and quotes in it, as it was typed', async () => {
    const typed = `<b>O'Nam</b> "Ân" %_\\`;
    const longest = typed.padEnd(USER_NAME_MAX_LENGTH, 'ă');
    const entry = await save(true);

    await renamed(longest);
    expect((await recordOf(person.id, books.company.id)).fullName).toBe(longest);
    const after = await save(true);
    await renamed(SECOND);

    expect(await nameOn(entry.id)).toBe(FIRST);
    expect(await nameOn(after.id)).toBe(longest);
  });

  it('H65 brings the records left behind before the release up to their accounts, once, and keeps the entries as they were', async () => {
    const entry = await save(true);
    await app.prisma.user.update({ where: { id: person.id }, data: { name: SECOND } });
    const { code } = await recordOf(person.id, books.company.id);
    const change = `Hồ sơ ${code} của ${books.company.code}, họ và tên: ${FIRST} -> ${SECOND}`;

    expect((await command.look(linkedEmployeeNamesStep)).changed).toEqual([change]);
    expect((await recordOf(person.id, books.company.id)).fullName).toBe(FIRST);
    expect((await command.apply(linkedEmployeeNamesStep)).changed).toEqual([change]);

    expect((await recordOf(person.id, books.company.id)).fullName).toBe(SECOND);
    expect(await nameOn(entry.id)).toBe(FIRST);
    expect(await findSetupLines(app.prisma)).toEqual([
      expect.objectContaining({
        objectId: recordId,
        before: { fullName: FIRST },
        after: { fullName: SECOND },
      }),
    ]);
    expect((await command.apply(linkedEmployeeNamesStep)).changed).toEqual([]);
  });

  it.each(['the new name', 'the link'])(
    'E54 leaves no record behind when an account is linked while it is renamed, %s first',
    async (first) => {
      await allow(app, CompanyRole.HR, [
        [Fin01Hr, View],
        [Fin01Hr, Create],
      ]);
      const hr = await registerAt(app, books.company, [CompanyRole.HR]);
      const { departmentId } = await recordOf(person.id, books.company.id);
      await app.prisma.employee.delete({ where: { id: recordId } });
      const link = (): Promise<IReply> =>
        app.api.post('/employees', {
          token: hr.accessToken,
          companyId: books.company.id,
          body: {
            code: 'NV900',
            fullName: 'Nhân sự gõ',
            userId: person.id,
            departmentId,
            jobTitle: null,
            managerId: null,
            citizenId: '079200001234',
            personalTaxCode: null,
            socialInsuranceNo: null,
            hireDate: null,
          },
        });
      const detail = userDetailSchema.parse(
        (await app.api.get(`/users/${person.id}`, { token: admin.token })).data,
      );
      const setName = (): Promise<IReply> =>
        app.api.patch(`/users/${person.id}`, {
          token: admin.token,
          companyId: admin.companyId,
          body: {
            email: detail.email,
            name: SECOND,
            phone: null,
            defaultCompanyId: null,
            updatedAt: detail.updatedAt,
          },
        });
      const [one, two] = first === 'the link' ? [link, setName] : [setName, link];

      const replies = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${person.id} FOR UPDATE`,
        one,
        two,
      );

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 201]);
      expect((await recordOf(person.id, books.company.id)).fullName).toBe(SECOND);
    },
  );
});
