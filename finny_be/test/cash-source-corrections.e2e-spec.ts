import {
  EApiErrorCode,
  EApprovalRequestStatus,
  EAuditModule,
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalIssueCode,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { allow, PASSWORD, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  IClerk,
  IJournalCatalogues,
  journalApi,
  lineOf,
  registerClerk,
} from './support/journal-books';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  NV012,
  openPayrollBooks,
  payrollApi,
  payrollImportEntrySchema,
  payrollImportSchema,
} from './support/payroll-imports';
import { versionOf } from './support/versions';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

const AMOUNT = 20_000_000;

/**
 * TASK-1427: a fund source stopped (QT-59 g) while an entry that names it is corrected. An
 * amendment or a cancellation changes what the source holds, so it takes turns with the stop.
 */
describe('Fund sources: a stop and a correction of the books at once (e2e)', () => {
  let app: ITestApp;
  let journalCatalogues: IJournalCatalogues;
  let payrollCatalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let clerk: IClerk;
  let ceo: IClerk;
  let journal: ReturnType<typeof journalApi>;
  let employeeId: string;
  /** The source stopped, and another one of the same account. */
  let sourceId: string;
  let otherId: string;

  const as = (by: IClerk) => ({ token: by.token, companyId: by.companyId });
  const accountOf = (code: string) => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account;
  };

  const addSource = async (code: string): Promise<string> => {
    const { id } = await app.prisma.cashSource.create({
      data: {
        companyId: books.company.id,
        code,
        name: code,
        kind: 'BANK',
        bankId: journalCatalogues.bankId,
        accountNumber: `00110012${code}`,
        currencyCode: 'VND',
        accountId: accountOf('1121').id,
        custodianUserId: clerk.userId,
        status: 'ACTIVE',
      },
    });
    return id;
  };

  /** The money of `fundSourceId` in or out, against the salary owed. */
  const move = (side: 'debit' | 'credit', fundSourceId: string): IJournalEntryLineInput[] => [
    lineOf(accountOf('1121'), { [side]: AMOUNT }, { fundSourceId }),
    lineOf(accountOf('3341'), { [side === 'debit' ? 'credit' : 'debit']: AMOUNT }, { employeeId }),
  ];
  const contentOf = (lines: IJournalEntryLineInput[]) => ({
    postingDate: '2025-07-15',
    documentDate: '2025-07-15',
    description: 'Chuyển khoản lương',
    currencyCode: 'VND',
    exchangeRate: '1',
    templateId: null,
    inputMode: EJournalEntryInputMode.Line,
    lines,
    attachments: [],
    cashFlowOverrides: [],
  });
  /** Typed: the document type has no numbering rule here. */
  let documentCount = 0;
  const numbering = () => {
    documentCount += 1;
    return {
      documentTypeId: payrollCatalogues.documentType.id,
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: `UNC-${documentCount}`,
      expectedDocumentNumber: null,
    };
  };
  const post = async (lines: IJournalEntryLineInput[]): Promise<IJournalEntry> => {
    const reply = await journal.create({ ...contentOf(lines), ...numbering(), post: true });
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult).toMatchObject({ posted: true, issues: [] });
    return saved.entry;
  };

  const amend = (entry: IJournalEntry, lines: IJournalEntryLineInput[]): Promise<IReply> =>
    app.api.post(`/journal-entries/${entry.id}/amend`, {
      ...as(clerk),
      body: {
        version: entry.version,
        reason: 'Sai nguồn tiền',
        entry: contentOf(lines.map((line, index) => ({ ...line, id: entry.lines[index]?.id }))),
      },
    });
  const cancel = (entry: IJournalEntry): Promise<IReply> =>
    app.api.post(`/journal-entries/${entry.id}/cancel`, {
      ...as(clerk),
      body: { version: entry.version, reason: 'Lập nhầm' },
    });

  /** A payroll import posted, its one entry paying the salary out of `sourceId`. */
  const postImportFromSource = async (): Promise<string> => {
    const payroll = payrollApi(app, clerk);
    const { id } = payrollImportSchema.parse((await payroll.create([NV012])).data);
    const [row] = payrollImportEntrySchema.array().parse((await payroll.entries(id)).data);
    const draft = journalEntryDetailSchema.parse((await journal.read(row?.id ?? '')).data);
    const saved = await journal.update(draft.id, {
      ...contentOf(move('credit', sourceId)),
      ...numbering(),
      postingDate: draft.postingDate,
      documentDate: draft.documentDate,
      version: draft.version,
    });
    expect(saved.status).toBe(200);
    const { version } = payrollImportSchema.loose().parse((await payroll.read(id)).data);
    expect((await payroll.post(id, version)).status).toBe(200);
    return id;
  };

  const requestOf = (id: string) =>
    app.prisma.approvalRequest.findFirstOrThrow({
      where: { targetKey: id },
      orderBy: { createdAt: 'desc' },
    });
  const askStop = async (id: string): Promise<void> => {
    const reply = await app.api.post(`/cash-sources/${id}/deactivate`, {
      ...as(clerk),
      body: {
        reason: 'Đóng tài khoản',
        expectedUpdatedAt: await versionOf(app, 'cashSource', id),
      },
    });
    expect(reply.status).toBe(200);
  };
  const approve = async (id: string): Promise<IReply> =>
    app.api.post(`/approvals/${(await requestOf(id)).id}/approve`, {
      ...as(ceo),
      confirmPassword: PASSWORD,
    });

  /** The log is written last: whoever waits for it holds every row it took before. */
  const holdLog = (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

  const readSource = async (id: string) => {
    const { status } = await app.prisma.cashSource.findUniqueOrThrow({ where: { id } });
    const { _sum } = await app.prisma.journalEntryLine.aggregate({
      where: { fundSourceId: id, journalEntry: { status: 'POSTED' } },
      _sum: { debit: true, credit: true },
    });
    return {
      status,
      balance: (_sum.debit?.toNumber() ?? 0) - (_sum.credit?.toNumber() ?? 0),
    };
  };

  /** The stop saw what the correction left: refused, the request still waits. */
  const expectStopRefused = async (reply: IReply, balance: number): Promise<void> => {
    expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.ApprovalCashSourceHasBalance]);
    expect((await requestOf(sourceId)).status).toBe(EApprovalRequestStatus.Pending);
    expect(await readSource(sourceId)).toEqual({ status: 'ACTIVE', balance });
  };

  /** Whether nobody holds the row: one that is held is passed over. */
  const isFree = (query: Prisma.Sql): Promise<boolean> =>
    app.prisma.$transaction(async (tx) => (await tx.$queryRaw<unknown[]>(query)).length > 0);
  const isSourceFree = (id: string) =>
    isFree(Prisma.sql`SELECT "id" FROM "cash_sources" WHERE "id" = ${id} FOR UPDATE SKIP LOCKED`);
  const isLogFree = () =>
    isFree(Prisma.sql`SELECT "id" FROM "audit_log_head" FOR UPDATE SKIP LOCKED`);

  /**
   * Sent while the correction waits for the log: by then it holds the source. The log alone would
   * put the two in order too, so the answers do not tell whether the source was held.
   */
  const stopWhileHeld = async (): Promise<IReply> => {
    expect(await isSourceFree(sourceId)).toBe(false);
    return approve(sourceId);
  };

  beforeAll(async () => {
    app = await startApp();
    journalCatalogues = await addJournalCatalogues(app);
    payrollCatalogues = await addPayrollCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openPayrollBooks(app);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    await allow(
      app,
      CompanyRole.CHIEF_ACCOUNTANT,
      [View, Create, Update, Delete].map((action) => [EAuditModule.Fin02, action]),
    );
    ceo = await registerClerk(app, books.company, CompanyRole.CEO, []);
    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { allowDualRoles: true },
    });
    journal = journalApi(app.api, clerk);
    employeeId = (await app.prisma.employee.findFirstOrThrow({ where: { code: NV012.code } })).id;
    sourceId = await addSource('VCB');
    otherId = await addSource('TCB');
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    ),
  );

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropPayrollCatalogues(app, payrollCatalogues);
    await dropJournalCatalogues(app, journalCatalogues);
    await app.close();
  });

  it('a stop sees what the cancellation of an entry leaves', async () => {
    await post(move('debit', sourceId));
    const paid = await post(move('credit', sourceId));
    await askStop(sourceId);

    const [cancelled, stopped] = await runInOrder(app, holdLog, () => cancel(paid), stopWhileHeld);

    expect(cancelled.status).toBe(200);
    await expectStopRefused(stopped, AMOUNT);
  });

  it('a stop sees what the cancellation of a payroll import leaves', async () => {
    await post(move('debit', sourceId));
    const importId = await postImportFromSource();
    await askStop(sourceId);

    const [cancelled, stopped] = await runInOrder(
      app,
      holdLog,
      () => payrollApi(app, clerk).cancel(importId, { version: 1, reason: 'Nhập nhầm tháng' }),
      stopWhileHeld,
    );

    expect(cancelled.status).toBe(200);
    await expectStopRefused(stopped, AMOUNT);
  });

  it('a stop sees what an amendment that moves an entry off the source leaves', async () => {
    await post(move('debit', sourceId));
    const paid = await post(move('credit', sourceId));
    await askStop(sourceId);

    const [amended, stopped] = await runInOrder(
      app,
      holdLog,
      () => amend(paid, move('credit', otherId)),
      stopWhileHeld,
    );

    expect(amended.status).toBe(200);
    await expectStopRefused(stopped, AMOUNT);
  });

  it('an amendment moves no entry to a source stopped meanwhile', async () => {
    const paid = await post(move('credit', otherId));
    await askStop(sourceId);

    const [stopped, amended] = await runInOrder(
      app,
      holdLog,
      () => approve(sourceId),
      () => amend(paid, move('credit', sourceId)),
    );

    expect(stopped.status).toBe(200);
    expect(amended.status).toBe(422);
    expect(issuesRefusalSchema.parse(amended.body).details).toEqual([
      expect.objectContaining({
        code: EJournalIssueCode.LineReferenceInactive,
        field: 'fundSourceId',
        params: { reference: 'VCB' },
      }),
    ]);
    expect(await readSource(sourceId)).toEqual({ status: 'INACTIVE', balance: 0 });
    expect(await readSource(otherId)).toEqual({ status: 'ACTIVE', balance: -AMOUNT });
  });

  /**
   * FIN-13, the rules on a catalogue row out of use: "Ghi đảo, hủy | Không xét trạng thái danh mục",
   * and an amendment only needs a row in use for the field it changes. As when done one by one, the
   * stopped source may end with a balance.
   */
  describe('a correction that comes after the stop is let through', () => {
    const correctAfterStop = async (correct: () => Promise<IReply>): Promise<void> => {
      await askStop(sourceId);

      const [stopped, corrected] = await runInOrder(app, holdLog, () => approve(sourceId), correct);

      expect([stopped.status, corrected.status]).toEqual([200, 200]);
      expect(await readSource(sourceId)).toEqual({ status: 'INACTIVE', balance: AMOUNT });
    };

    it('the cancellation of an entry', async () => {
      await post(move('debit', sourceId));
      const paid = await post(move('credit', sourceId));

      await correctAfterStop(() => cancel(paid));
    });

    it('the cancellation of a payroll import', async () => {
      await post(move('debit', sourceId));
      const importId = await postImportFromSource();

      await correctAfterStop(() =>
        payrollApi(app, clerk).cancel(importId, { version: 1, reason: 'Nhập nhầm tháng' }),
      );
    });

    it('an amendment that moves an entry to a source in use', async () => {
      await post(move('debit', sourceId));
      const paid = await post(move('credit', sourceId));

      await correctAfterStop(() => amend(paid, move('credit', otherId)));
    });
  });

  describe('a decision of the CEO and a correction take the source, then the log', () => {
    /** The decision waits for the source without the log, which the correction needs to end. */
    const decideWhileCorrecting = async (correct: () => Promise<IReply>): Promise<void> => {
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "cash_sources" WHERE "id" = ${sourceId} FOR UPDATE`,
      );
      const correcting = correct();
      await waitForBlocked(app, 1);
      const deciding = approve(sourceId);
      await waitForBlocked(app, 2);
      const wasLogFree = await isLogFree();
      await letGo();

      expect([(await correcting).status, (await deciding).status]).toEqual([200, 200]);
      expect(wasLogFree).toBe(true);
    };

    it('a new custodian', async () => {
      const paid = await post(move('credit', sourceId));
      const reply = await app.api.post(`/cash-sources/${sourceId}/custodian`, {
        ...as(clerk),
        body: {
          custodianUserId: books.accountant.userId,
          reason: 'Bàn giao',
          expectedUpdatedAt: await versionOf(app, 'cashSource', sourceId),
        },
      });
      expect(reply.status).toBe(200);

      await decideWhileCorrecting(() => cancel(paid));
    });

    it('a source used again', async () => {
      await post(move('debit', sourceId));
      const paid = await post(move('credit', sourceId));
      await askStop(sourceId);
      expect((await approve(sourceId)).status).toBe(200);
      const reply = await app.api.post(`/cash-sources/${sourceId}/reactivate`, {
        ...as(clerk),
        body: {
          reason: 'Mở lại',
          expectedUpdatedAt: await versionOf(app, 'cashSource', sourceId),
        },
      });
      expect(reply.status).toBe(200);

      await decideWhileCorrecting(() => cancel(paid));
    });
  });
});
