import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EPermissionAction,
  IJournalEntry,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';
import { CompanyRole, ExpenseItem, Partner, Project } from '@prisma/client';
import { allow } from './support/actors';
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
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { mergeThroughSuggestion } from './support/merge';
import { holdRows, waitForBlocked } from './support/overlap';
import { createGate } from './support/reconciliation';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const CODE = 'DA-2027-01';

/** US-12, FIN-02 Bảng 4.15 dòng 4: a project with entries keeps a customer. */
describe('The customer of a project with journal entries (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let anPhat: Partner;
  let saoMai: Partner;
  let projectCost: ExpenseItem;

  const customer = (code: string, name: string): Promise<Partner> =>
    app.prisma.partner.create({
      data: { code, name, isCustomer: true, createdById: clerk.userId, updatedById: clerk.userId },
    });

  const addProject = (customerPartnerId: string | null = anPhat.id): Promise<Project> =>
    app.prisma.project.create({
      data: { companyId: books.company.id, code: CODE, name: 'Cổng thanh toán', customerPartnerId },
    });

  const edit = async (id: string, over: object = {}): Promise<IReply> =>
    app.api.patch(`/projects/${id}`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: {
        code: CODE,
        name: 'Cổng thanh toán',
        customerPartnerId: null,
        managerUserId: null,
        startDate: null,
        endDate: null,
        expectedUpdatedAt: await versionOf(app, 'project', id),
        ...over,
      },
    });

  const saveEntry = async (projectId: string, post: boolean): Promise<IJournalEntry> => {
    const onProject = { expenseItemId: projectCost.id, projectId };
    const party = { partnerId: books.partners.songHong.id };
    const lines = [
      lineOf(books.accounts.expense, { debit: 1_000_000 }, onProject),
      lineOf(books.accounts.payable, { credit: 1_000_000 }, party),
    ];
    const reply = await journalApi(app.api, clerk).create({ ...entryOf(books, lines), post });
    expect(reply.status).toBe(201);
    const { entry, postResult } = savedJournalEntrySchema.parse(reply.data);
    if (post) {
      expect(postResult).toMatchObject({ posted: true, issues: [] });
    }
    return entry;
  };

  const customerOf = async (id: string) =>
    (await app.prisma.project.findUniqueOrThrow({ where: { id } })).customerPartnerId;

  const expectKept = async (reply: IReply, project: Project): Promise<void> => {
    expect(reply.status).toBe(409);
    expect(mentionsSchema.parse(reply.body)).toMatchObject({
      code: EApiErrorCode.ProjectCustomerRequired,
      mentions: [CODE],
    });
    expect(await customerOf(project.id)).toBe(anPhat.id);
    expect(
      await app.prisma.auditLog.count({
        where: { objectId: project.id, action: EAuditAction.Update },
      }),
    ).toBe(0);
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [EAuditModule.Fin02, View],
      [EAuditModule.Fin02, Update],
    ]);
    anPhat = await customer('KH-AP', 'Công ty An Phát');
    saoMai = await customer('KH-SM', 'Công ty Sao Mai');
    projectCost = await app.prisma.expenseItem.upsert({
      where: { code: PROJECT_COST_ITEM_CODE },
      update: {},
      create: {
        code: PROJECT_COST_ITEM_CODE,
        name: 'Chi phí cho dự án',
        nameFold: 'chi phi cho du an',
        level: 1,
        nature: 'DIRECT_SERVICE',
        status: 'ACTIVE',
      },
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('R17, R18 is not left empty once an entry in the books names the project', async () => {
    const project = await addProject();
    await saveEntry(project.id, true);

    await expectKept(await edit(project.id), project);
  });

  it('E56 a draft keeps it too; a cancelled entry does not', async () => {
    const project = await addProject();
    const entry = await saveEntry(project.id, true);
    const draft = await saveEntry(project.id, false);
    const cancelled = await app.api.post(`/journal-entries/${entry.id}/cancel`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: { version: entry.version, reason: 'Lập nhầm' },
    });
    expect(cancelled.status).toBe(200);

    await expectKept(await edit(project.id), project);

    expect((await journalApi(app.api, clerk).remove(draft.id, draft.version)).status).toBe(204);
    expect((await edit(project.id)).status).toBe(200);
    expect(await customerOf(project.id)).toBeNull();
  });

  it('H22 changes to another customer', async () => {
    const project = await addProject();
    await saveEntry(project.id, true);

    expect((await edit(project.id, { customerPartnerId: saoMai.id })).status).toBe(200);
    expect(await customerOf(project.id)).toBe(saoMai.id);
  });

  it.each([
    ['out of use', { status: 'INACTIVE' as const }],
    ['no longer a customer', { isCustomer: false, isSupplier: true }],
  ])('E57 keeps a customer %s while the rest is edited', async (_case, change) => {
    const project = await addProject();
    await saveEntry(project.id, true);
    await app.prisma.partner.update({ where: { id: anPhat.id }, data: change });

    const renamed = await edit(project.id, { customerPartnerId: anPhat.id, name: 'Tên mới' });

    expect(renamed.status).toBe(200);
    expect(renamed.data).toMatchObject({ name: 'Tên mới', customer: { id: anPhat.id } });
    // Not offered to another project any more.
    const other = await app.prisma.project.create({
      data: { companyId: books.company.id, code: 'DA-2027-02', name: 'Khác' },
    });
    expect((await edit(other.id, { code: 'DA-2027-02', customerPartnerId: anPhat.id })).code).toBe(
      EApiErrorCode.ProjectCustomerNotSelectable,
    );
  });

  describe('a customer merged into another partner (issue #79, việc 25, 33)', () => {
    const projectOf = async (id: string) =>
      (await app.api.get(`/projects/${id}`, { token: clerk.token })).data;
    const shown = ({ id, code, name }: Partner) => ({ customer: { id, code, name } });
    const logOf = (id: string) =>
      app.prisma.auditLog.findMany({
        where: { objectId: id, action: EAuditAction.Update },
        orderBy: { seq: 'asc' },
      });

    it('H33, E93 shows the partner kept in the list and on the page, however many merges later', async () => {
      const project = await addProject();
      const lanChi = await customer('KH-LC', 'Công ty Lan Chi');

      await mergeThroughSuggestion(app, saoMai, anPhat);
      expect(await projectOf(project.id)).toMatchObject(shown(saoMai));

      await mergeThroughSuggestion(app, lanChi, saoMai);
      expect(await projectOf(project.id)).toMatchObject(shown(lanChi));
      const list = await app.api.get('/projects', { token: clerk.token });
      expect(list.data).toEqual([expect.objectContaining(shown(lanChi))]);
      // The project itself is left as it was.
      expect(await customerOf(project.id)).toBe(anPhat.id);
    });

    it.each([
      ['active', {}],
      ['out of use', { status: 'INACTIVE' as const }],
      ['no longer a customer', { isCustomer: false, isSupplier: true }],
    ])(
      'E94 the rest is saved with the partner kept, %s, and the log names no other customer',
      async (_case, change) => {
        const project = await addProject();
        await saveEntry(project.id, true);
        await mergeThroughSuggestion(app, saoMai, anPhat);
        await app.prisma.partner.update({ where: { id: saoMai.id }, data: change });

        // The form sends the partner it shows; one opened before the merge sends the one before.
        const fresh = await edit(project.id, { customerPartnerId: saoMai.id, name: 'Tên mới' });
        const stale = await edit(project.id, { customerPartnerId: anPhat.id, name: 'Tên khác' });

        expect([fresh.status, stale.status]).toEqual([200, 200]);
        expect(fresh.data).toMatchObject({ name: 'Tên mới', ...shown(saoMai) });
        expect(await customerOf(project.id)).toBe(anPhat.id);
        const lines = await logOf(project.id);
        expect(lines).toHaveLength(2);
        for (const { before, after } of lines) {
          expect(before).toMatchObject({ customerPartnerId: anPhat.id });
          expect(after).toMatchObject({ customerPartnerId: anPhat.id });
        }
      },
    );

    it('E95 a closed project changes its name with the partner kept', async () => {
      const project = await addProject();
      await mergeThroughSuggestion(app, saoMai, anPhat);
      await app.prisma.project.update({ where: { id: project.id }, data: { status: 'CLOSED' } });

      const renamed = await edit(project.id, { customerPartnerId: saoMai.id, name: 'Tên mới' });

      expect(renamed.status).toBe(200);
    });

    it('E96 still changes to another customer, and is still not left empty with an entry', async () => {
      const project = await addProject();
      await saveEntry(project.id, true);
      const lanChi = await customer('KH-LC', 'Công ty Lan Chi');
      await mergeThroughSuggestion(app, saoMai, anPhat);

      await expectKept(await edit(project.id), project);
      const changed = await edit(project.id, { customerPartnerId: lanChi.id });

      expect(changed.status).toBe(200);
      expect(await customerOf(project.id)).toBe(lanChi.id);
      expect((await logOf(project.id))[0]).toMatchObject({
        before: { customerPartnerId: anPhat.id },
        after: { customerPartnerId: lanChi.id },
      });
    });

    it('R57 the partner merged away is not chosen for another project', async () => {
      const other = await addProject(null);
      await mergeThroughSuggestion(app, saoMai, anPhat);

      expect((await edit(other.id, { customerPartnerId: anPhat.id })).code).toBe(
        EApiErrorCode.ProjectCustomerNotSelectable,
      );
    });
  });

  it('E59 an internal project with an entry still changes its name', async () => {
    const project = await addProject();
    await saveEntry(project.id, true);
    // Its customer was taken away before this rule was there.
    await app.prisma.project.update({
      where: { id: project.id },
      data: { customerPartnerId: null },
    });

    expect((await edit(project.id, { name: 'Tên mới' })).status).toBe(200);
  });

  it.each([
    ['is refused once it is saved', true],
    ['goes through once it is given up', false],
  ])('E58 waits for the entry being written, and %s', async (_case, isSaved) => {
    const project = await addProject();
    const other = await app.prisma.project.create({
      data: { companyId: books.company.id, code: 'DA-2027-02', name: 'Khác' },
    });
    const entry = await saveEntry(project.id, false);
    const line = await app.prisma.journalEntryLine.findFirstOrThrow({
      where: { journalEntryId: entry.id, projectId: project.id },
    });
    // The only line of the project moves away, then comes back in a transaction left open.
    const name = (projectId: string) => ({ where: { id: line.id }, data: { projectId } });
    await app.prisma.journalEntryLine.update(name(other.id));
    const written = createGate();
    const end = createGate();
    const writing = app.prisma
      .$transaction(async (tx) => {
        await tx.journalEntryLine.update(name(project.id));
        written.open();
        await end.opened;
        if (!isSaved) {
          throw new Error('given up');
        }
      })
      .catch((error: unknown) => error);
    await written.opened;

    const editing = edit(project.id);
    await waitForBlocked(app, 1);
    end.open();
    await writing;
    const reply = await editing;

    if (isSaved) {
      await expectKept(reply, project);
    } else {
      expect(reply.status).toBe(200);
      expect(await customerOf(project.id)).toBeNull();
    }
  });

  it('an edit that locks no project gives up on time too, when the log is held', async () => {
    const project = await addProject(null);
    const letGo = await holdRows(
      app,
      (tx) => tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`,
    );
    const startedAt = Date.now();

    const busy = await edit(project.id, { name: 'Tên mới' });
    const waited = Date.now() - startedAt;
    await letGo();

    expect([busy.status, busy.code]).toEqual([409, EApiErrorCode.LedgerBusy]);
    expect(waited).toBeLessThan(13_500);
    // Its turn was given on.
    expect((await edit(project.id, { name: 'Tên mới' })).status).toBe(200);
  });
});
