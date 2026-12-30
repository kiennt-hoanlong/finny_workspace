import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EDocumentNumberSource,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPayrollImportAccount,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { IClerk, journalApi, registerClerk } from './support/journal-books';
import { journalEntryListItemSchema } from './support/journal-read-schemas';
import { issuesRefusalSchema, postedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { JULY, payrollBench } from './support/payroll-bench';
import {
  addPayrollCatalogues,
  cancelledPayrollImportSchema,
  composePayrollFile,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  IPayrollRow,
  NV012,
  NV015,
  NV020,
  openPayrollBooks,
  payrollApi,
  payrollErrorRowsSchema,
  payrollImportDetailSchema,
  payrollImportEntrySchema,
  payrollImportSchema,
  postedPayrollImportSchema,
} from './support/payroll-imports';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const { View, Update, Delete, Post } = EPermissionAction;

/** 2j: 6421 asks for a department and the row gives none. */
const NO_DEPARTMENT: IPayrollRow = { ...NV015, department: null };
/** 2k: no such department, on an account that asks for none. */
const WRONG_DEPARTMENT: IPayrollRow = { ...NV012, account: '154', department: 'KTX' };

/**
 * FIN-13 UC 4.16, 5a to 5d, 2j, 2k and routes 8.10, 8.11: the drafts of an import, each posted as
 * soon as it can be, on its own or with the others, and what the import becomes with them.
 */
describe('The drafts of a payroll import (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let bench: ReturnType<typeof payrollBench>;

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addPayrollCatalogues(app);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropPayrollCatalogues(app, catalogues);
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openPayrollBooks(app);
    bench = payrollBench(app, books);
  });

  /** The draft of an employee of the import, as its page reads it. */
  const draftOf = async (importId: string, employeeCode: string) => {
    const entries = await bench.entriesOf(importId);
    const entry = entries.find(({ employee }) => employee?.code === employeeCode);
    if (entry === undefined) throw new Error(`the import has no entry of ${employeeCode}`);
    return bench.entryDetail(entry.id);
  };

  /** Fills in the department its expense lines wait for, on the page of the draft. */
  const giveDepartment = async (importId: string, row: IPayrollRow): Promise<void> => {
    const draft = await draftOf(importId, row.code);
    const form = bench.formOf(draft);
    const { id: expenseAccountId } = bench.accountOf(row.account);
    const reply = await bench.journal.update(draft.id, {
      ...form,
      lines: form.lines.map((line) =>
        line.accountId === expenseAccountId ? { ...line, departmentId: books.departmentId } : line,
      ),
    });
    expect(reply.status).toBe(200);
  };

  const holdImport = (id: string) => (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT 1 FROM "payroll_imports" WHERE "id" = ${id} FOR UPDATE`;

  describe('the accounts of the form (1b, 1c)', () => {
    const divide3383 = () =>
      app.prisma.account.create({
        data: {
          code: '33831',
          name: 'Bảo hiểm xã hội phải nộp',
          level: 3,
          type: 'LIABILITY',
          balanceNature: 'BOTH',
          parentId: bench.accountOf('3383').id,
        },
      });

    it('P5-T02-S3: are the ones the entries are written to, whatever each row costs', async () => {
      const { id: socialInsuranceAccountId } = await divide3383();
      const rows = [
        { ...NV020, account: '6271' },
        { ...NV015, account: '2412' },
      ];

      // The box starts empty: 3383 takes no line any more.
      const empty = await bench.api.create(rows);
      expect(empty.status).toBe(400);
      expect(fieldsRejectedSchema.parse(empty.body).fieldErrors).toEqual([
        {
          field: EPayrollImportAccount.SocialInsurance,
          code: EApiErrorCode.FieldRequired,
          mentions: [],
        },
      ]);

      const draft = await bench.importRows(rows, '2025-07', { socialInsuranceAccountId });
      expect(draft).toMatchObject({ employeeCount: 2, skippedCount: 0 });
      const debitsOf = async (employeeCode: string) =>
        (await draftOf(draft.id, employeeCode)).lines
          .filter(({ debit }) => debit > 0)
          .map(({ account, debit }) => [account.code, debit]);
      expect(await debitsOf('NV015')).toEqual([
        ['2412', 15_000_000],
        ['3341', 1_575_000],
        ['2412', 3_525_000],
      ]);
      expect(await debitsOf('NV020')).toEqual([
        ['6271', 12_000_000],
        ['3341', 1_260_000],
        ['6271', 2_820_000],
      ]);

      expect((await bench.postImport(draft)).postedCount).toBe(2);
      expect(await bench.creditOf('33831')).toBe(1_200_000 + 2_625_000 + 960_000 + 2_100_000);
      expect(await bench.creditOf('3383')).toBe(0);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('are named when they were stopped or divided since the form was opened', async () => {
      await divide3383();
      await bench.lockAccount('3386');
      const reply = await bench.api.create(JULY, {
        accounts: {
          unionFeeAccountId: '',
          unemploymentInsuranceAccountId: bench.accountOf('3386').id,
          socialInsuranceAccountId: bench.accountOf('3383').id,
        },
      });
      expect(reply.status).toBe(400);
      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
        {
          field: EPayrollImportAccount.SocialInsurance,
          code: EApiErrorCode.PayrollImportAccountUnusable,
          mentions: ['3383', '33831'],
        },
        {
          field: EPayrollImportAccount.UnemploymentInsurance,
          code: EApiErrorCode.PayrollImportAccountUnusable,
          mentions: ['3386'],
        },
        { field: EPayrollImportAccount.UnionFee, code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('make another request of the same press once one of them was changed', async () => {
      const key = randomUUID();
      const bytes = await composePayrollFile(JULY);
      const first = payrollImportSchema.parse((await bench.api.upload(bytes, { key })).data);

      const defaultsSpelledOut = await bench.api.upload(bytes, {
        key,
        accounts: { otherReceivableAccountId: bench.accountOf('1388').id },
      });
      expect(payrollImportSchema.parse(defaultsSpelledOut.data).id).toBe(first.id);

      const another = await bench.api.upload(bytes, {
        key,
        accounts: { otherReceivableAccountId: bench.accountOf('141').id },
      });
      // Everyone in the file is paid by the first one.
      expect(payrollImportSchema.parse(another.data)).toMatchObject({
        employeeCount: 0,
        skippedCount: 3,
      });

      await bench.postImport(first);
      expect((await bench.api.cancel(first.id, { version: 1, reason: 'Nhầm tệp' })).status).toBe(
        200,
      );
      // What the press made is cancelled: the form is to be started again.
      const late = await bench.api.upload(bytes, { key });
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.PayrollImportStale]);
    });
  });

  describe('posting what can be posted (5a)', () => {
    it('leaves the others as drafts, says what each lacks, and goes on from there', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT, NV020]);
      const left = await draftOf(draft.id, 'NV015');
      const mark = {
        entryId: left.id,
        lineNo: 3,
        employeeCode: 'NV015',
        code: EPayrollImportMarkCode.DepartmentRequired,
        params: { accountCode: '6421' },
        canDismiss: false,
      };
      expect((await bench.readImport(draft.id)).marks).toEqual([mark]);

      const first = await bench.postImport(draft);
      expect(first).toMatchObject({
        payrollImport: {
          status: EPayrollImportStatus.Posted,
          version: 1,
          entryCount: 3,
          draftCount: 1,
        },
        postedCount: 2,
        entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00002' },
        documentNumbers: { first: 'PKT-2025-00001', last: 'PKT-2025-00002' },
      });
      expect(
        first.issues.map(({ code, entryId, lineNo, field, params }) => [
          code,
          entryId,
          lineNo,
          field,
          params?.accountCode,
          params?.employeeCode,
          params?.fileLineNo,
        ]),
      ).toEqual(
        [1, 7].map((lineNo) => [
          EJournalIssueCode.LineDimensionRequired,
          left.id,
          lineNo,
          'departmentId',
          '6421',
          'NV015',
          3,
        ]),
      );
      expect(
        (await bench.entriesOf(draft.id)).map(({ entryNumber, status }) => [entryNumber, status]),
      ).toEqual([
        ['BT-2025-00001', EJournalEntryStatus.Posted],
        [null, EJournalEntryStatus.Draft],
        ['BT-2025-00002', EJournalEntryStatus.Posted],
      ]);
      expect(await bench.creditOf('3341')).toBe(19_780_000 + 10_740_000);
      expect((await bench.readImport(draft.id)).marks).toEqual([mark]);

      await giveDepartment(draft.id, NO_DEPARTMENT);
      expect((await bench.readImport(draft.id)).marks).toEqual([]);
      const second = await bench.postImport({ id: draft.id, version: 1 });
      expect(second).toMatchObject({
        payrollImport: { version: 2, draftCount: 0 },
        postedCount: 1,
        entryNumbers: { first: 'BT-2025-00003', last: 'BT-2025-00003' },
        documentNumbers: { first: 'PKT-2025-00003', last: 'PKT-2025-00003' },
        issues: [],
      });
      expect(await bench.creditOf('3341')).toBe(43_945_000);
      expect(await bench.compareBalances()).toEqual([]);
      const { PayrollImport } = EAuditObjectType;
      const audits = await bench.auditsOf(PayrollImport, EAuditAction.Post);
      expect(audits.map(({ after }) => after)).toEqual([
        expect.objectContaining({ entryCount: 2 }),
        expect.objectContaining({ entryCount: 1 }),
      ]);
    });

    it('is refused when none of what is left can be, unless it is the same press again', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT]);
      const { payrollImport, ...posted } = await bench.postImport(draft);

      const again = await bench.api.post(draft.id, payrollImport.version);
      expect([again.status, again.code]).toEqual([422, EApiErrorCode.PayrollImportPostBlocked]);
      expect(
        issuesRefusalSchema.parse(again.body).details.map(({ params }) => params?.employeeCode),
      ).toEqual(['NV015', 'NV015']);

      // The answer of the first press was lost: it is told what it did.
      const repeated = await bench.api.post(draft.id, draft.version);
      expect(postedPayrollImportSchema.parse(repeated.data)).toEqual({ payrollImport, ...posted });
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(1);
    });

    it('is a press of its own once another draft was deleted since it was posted (5c)', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT, { ...NV020, department: null }]);
      const { payrollImport } = await bench.postImport(draft);
      const { id, version } = await draftOf(draft.id, 'NV020');
      expect((await bench.journal.remove(id, version)).status).toBe(204);

      // One version further, as after a posting: this one posted nothing, and is not told it did.
      const late = await bench.api.post(draft.id, payrollImport.version);
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.PayrollImportStale]);
    });

    it('is not told of a draft the same person posted on its own page meanwhile', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT]);
      const { id, version } = await draftOf(draft.id, 'NV012');
      expect((await bench.journal.post(id, version)).status).toBe(200);

      const late = await bench.api.post(draft.id, draft.version);
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.PayrollImportStale]);
    });

    it('stops as a whole for a company without its chief accountant', async () => {
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: null },
      });
      const draft = await bench.importRows();
      const reply = await bench.api.post(draft.id, draft.version);
      expect(reply.code).toBe(EApiErrorCode.ChiefAccountantMissing);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Draft,
        draftCount: 3,
      });
    });
  });

  describe('cancelling an import posted in part (7a)', () => {
    const reason = 'Nhập nhầm tháng';

    it('cancels what is in the books and deletes the drafts left', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT, NV020]);
      const left = await draftOf(draft.id, 'NV015');
      await bench.postImport(draft);

      const reply = await bench.api.cancel(draft.id, { version: 1, reason });
      expect(cancelledPayrollImportSchema.parse(reply.data)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        cancelledCount: 2,
        entryCount: 2,
        draftCount: 0,
      });
      expect(
        (await bench.entriesOf(draft.id)).map(({ employee, status }) => [employee?.code, status]),
      ).toEqual([
        ['NV012', EJournalEntryStatus.Cancelled],
        ['NV020', EJournalEntryStatus.Cancelled],
      ]);
      expect((await bench.readImport(draft.id)).marks).toEqual([]);
      const { JournalEntry } = EAuditObjectType;
      expect(await bench.auditsOf(JournalEntry, EAuditAction.Delete)).toEqual([
        expect.objectContaining({ objectId: left.id }),
      ]);
      expect(await bench.creditOf('3341')).toBe(0);
      expect(await bench.compareBalances()).toEqual([]);
      expect((await bench.importRows()).employeeCount).toBe(3);
    });

    it('does not follow the last entry in the books while a draft is left to post', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT]);
      await bench.postImport(draft);
      const cancel = async (employeeCode: string) => {
        const { id } = await draftOf(draft.id, employeeCode);
        expect((await bench.cancelEntry(id, reason)).status).toBe(200);
        return (await bench.readImport(draft.id)).status;
      };

      expect(await cancel('NV012')).toBe(EPayrollImportStatus.Posted);
      await giveDepartment(draft.id, NO_DEPARTMENT);
      const { entryNumbers } = await bench.postImport(await bench.readImport(draft.id));
      expect(entryNumbers.first).toBe('BT-2025-00002');
      expect(await cancel('NV015')).toBe(EPayrollImportStatus.Cancelled);
    });
  });

  describe('an import whose entries are taken away one by one (1307-q2)', () => {
    const reason = 'Nhập nhầm tháng';
    const { PayrollImport } = EAuditObjectType;

    const cancelEntryOf = async (importId: string, employeeCode: string) => {
      const { id } = await draftOf(importId, employeeCode);
      return bench.cancelEntry(id, reason);
    };
    const removeDraftOf = async (importId: string, employeeCode: string) => {
      const { id, version } = await draftOf(importId, employeeCode);
      return bench.journal.remove(id, version);
    };

    it('is cancelled with its last draft, once the others are all cancelled', async () => {
      const draft = await bench.importRows([NV012, NO_DEPARTMENT, { ...NV020, department: null }]);
      await bench.postImport(draft);
      expect((await cancelEntryOf(draft.id, 'NV012')).status).toBe(200);
      expect((await removeDraftOf(draft.id, 'NV015')).status).toBe(204);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Posted,
        draftCount: 1,
      });

      expect((await removeDraftOf(draft.id, 'NV020')).status).toBe(204);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        cancelledBy: { id: books.accountant.userId },
        // Deleting a draft asks for no reason.
        cancelReason: null,
        entryCount: 1,
        draftCount: 0,
      });
      expect(await bench.auditsOf(PayrollImport, EAuditAction.Cancel)).toEqual([
        expect.objectContaining({
          objectId: draft.id,
          after: { status: 'CANCELLED', reason: null, cancelledEntryCount: 0 },
        }),
      ]);
      expect((await bench.importRows()).employeeCount).toBe(3);
    });

    it('stays posted while one of them may come back from its reversal', async () => {
      const draft = await bench.importRows([NV012, NV015]);
      await bench.postImport(draft);
      const { id: reversedId } = await draftOf(draft.id, 'NV012');
      const reversal = await bench.reverseEntry(reversedId);
      expect((await cancelEntryOf(draft.id, 'NV015')).status).toBe(200);
      expect((await bench.readImport(draft.id)).status).toBe(EPayrollImportStatus.Posted);

      expect((await bench.cancelEntry(reversal.id, reason)).status).toBe(200);
      expect((await bench.entryDetail(reversedId)).status).toBe(EJournalEntryStatus.Posted);
      expect(await bench.creditOf('3341')).toBe(19_780_000);
      expect((await cancelEntryOf(draft.id, 'NV012')).status).toBe(200);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        cancelReason: reason,
      });
    });

    it('stays a draft with every draft deleted: none was ever in the books', async () => {
      const draft = await bench.importRows([NV012]);
      expect((await removeDraftOf(draft.id, 'NV012')).status).toBe(204);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Draft,
        entryCount: 0,
      });
    });

    it('is cancelled by whichever of two people takes the last entry away', async () => {
      const colleague = journalApi(
        app.api,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Delete]),
      );
      for (const isCancelledFirst of [true, false]) {
        const draft = await bench.importRows([NV012, NO_DEPARTMENT]);
        await bench.postImport(draft);
        const posted = await draftOf(draft.id, 'NV012');
        const left = await draftOf(draft.id, 'NV015');
        const cancel = () => bench.cancelEntry(posted.id, reason);
        const remove = () => colleague.remove(left.id, left.version);
        const replies = await runInOrder(
          app,
          holdImport(draft.id),
          isCancelledFirst ? cancel : remove,
          isCancelledFirst ? remove : cancel,
        );
        expect(replies.map(({ status }) => status).sort()).toEqual([200, 204]);
        expect((await bench.readImport(draft.id)).status).toBe(EPayrollImportStatus.Cancelled);
      }
      expect(await bench.auditsOf(PayrollImport, EAuditAction.Cancel)).toHaveLength(2);
    });
  });

  describe('a draft on its own (5d)', () => {
    it('is posted with the next number of its document, and its import with it', async () => {
      const draft = await bench.importRows();
      const { id, version } = await draftOf(draft.id, 'NV015');

      const reply = await bench.journal.post(id, version);
      expect(reply.status).toBe(200);
      const posted = postedJournalEntrySchema.parse(reply.data);
      expect(posted).toMatchObject({
        entry: {
          status: EJournalEntryStatus.Posted,
          entryNumber: 'BT-2025-00001',
          documentNumber: 'PKT-2025-00001',
        },
        notices: [],
      });
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Posted,
        version: 1,
        draftCount: 2,
        postedBy: { id: books.accountant.userId },
      });
      const again = await bench.journal.post(id, version);
      expect(postedJournalEntrySchema.parse(again.data)).toEqual(posted);

      const rest = await bench.postImport({ id: draft.id, version: 1 });
      expect(rest).toMatchObject({
        postedCount: 2,
        entryNumbers: { first: 'BT-2025-00002', last: 'BT-2025-00003' },
        documentNumbers: { first: 'PKT-2025-00002', last: 'PKT-2025-00003' },
      });
      expect(await bench.creditOf('3341')).toBe(43_945_000);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('passes over a number typed on another draft of the import', async () => {
      const draft = await bench.importRows();
      const typed = await draftOf(draft.id, 'NV020');
      const saved = await bench.journal.update(typed.id, {
        ...bench.formOf(typed),
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'PKT-2025-00001',
      });
      expect(saved.status).toBe(200);

      const { id, version } = await draftOf(draft.id, 'NV012');
      const reply = await bench.journal.post(id, version);
      expect(postedJournalEntrySchema.parse(reply.data).entry.documentNumber).toBe(
        'PKT-2025-00002',
      );
    });

    it('says why it cannot be posted, as any draft does', async () => {
      const draft = await bench.importRows([NO_DEPARTMENT, NV012]);
      const lacking = await draftOf(draft.id, 'NV015');
      const blocked = await bench.journal.post(lacking.id, lacking.version);
      expect([blocked.status, blocked.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
      expect(
        issuesRefusalSchema.parse(blocked.body).details.map(({ code, lineNo }) => [code, lineNo]),
      ).toEqual([
        [EJournalIssueCode.LineDimensionRequired, 1],
        [EJournalIssueCode.LineDimensionRequired, 7],
      ]);

      await bench.lockJuly();
      const complete = await draftOf(draft.id, 'NV012');
      const locked = await bench.journal.post(complete.id, complete.version);
      expect([locked.status, locked.code]).toEqual([409, EApiErrorCode.PeriodLocked]);
      expect(mentionsSchema.parse(locked.body).mentions).toEqual(['2025-07']);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Draft,
        version: 0,
      });
    });

    it('keeps the posting date and the document type of its import', async () => {
      const { id } = await bench.importRows();
      const draft = await draftOf(id, 'NV012');
      const form = bench.formOf(draft);
      for (const over of [{ postingDate: '2025-07-30' }, { documentTypeId: null }]) {
        const reply = await bench.journal.update(draft.id, { ...form, ...over });
        expect([reply.status, reply.code]).toEqual([
          409,
          EApiErrorCode.JournalEntryInPayrollImport,
        ]);
      }
      expect((await bench.entryDetail(draft.id)).version).toBe(draft.version);
    });

    it('is deleted on its own, and the import read before is not the one there is now', async () => {
      const draft = await bench.importRows();
      const { id, version } = await draftOf(draft.id, 'NV015');
      expect((await bench.journal.remove(id, version)).status).toBe(204);

      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Draft,
        version: 1,
        employeeCount: 3,
        entryCount: 2,
        draftCount: 2,
        totalAmount: 28_920_000 + 16_080_000,
        // The file keeps its totals; the entries left come to less.
        columnTotals: { salary: 47_000_000, netPay: 43_945_000 },
        entryTotals: {
          salary: 32_000_000,
          allowance: 2_000_000,
          employeeInsurance: 3_360_000,
          personalIncomeTax: 120_000,
          netPay: 30_520_000,
        },
      });
      const { JournalEntry } = EAuditObjectType;
      expect(await bench.auditsOf(JournalEntry, EAuditAction.Delete)).toEqual([
        expect.objectContaining({ objectId: id }),
      ]);
      expect((await bench.api.post(draft.id, 0)).code).toBe(EApiErrorCode.PayrollImportStale);
      expect((await bench.api.remove(draft.id, 0)).code).toBe(EApiErrorCode.PayrollImportStale);
      expect((await bench.postImport({ id: draft.id, version: 1 })).postedCount).toBe(2);
    });

    it('takes turns with whoever posts the import', async () => {
      const draft = await bench.importRows();
      const colleague = journalApi(
        app.api,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
          View,
          Update,
          Delete,
          Post,
        ]),
      );
      const { id, version } = await draftOf(draft.id, 'NV012');
      const [removed, whole] = await runInOrder(
        app,
        holdImport(draft.id),
        () => colleague.remove(id, version),
        () => bench.api.post(draft.id, draft.version),
      );
      expect(removed.status).toBe(204);
      expect([whole.status, whole.code]).toEqual([409, EApiErrorCode.PayrollImportStale]);

      const next = await draftOf(draft.id, 'NV015');
      const [posted, alone] = await runInOrder(
        app,
        holdImport(draft.id),
        () => bench.api.post(draft.id, 1),
        () => colleague.post(next.id, next.version),
      );
      expect(postedPayrollImportSchema.parse(posted.data).postedCount).toBe(2);
      expect([alone.status, alone.code]).toEqual([409, EApiErrorCode.JournalEntryNotDraft]);
      expect(await bench.creditOf('3341')).toBe(13_425_000 + 10_740_000);
    });
  });

  describe('a department the company does not have in use (2k)', () => {
    it('keeps the draft until someone says that it goes without', async () => {
      const draft = await bench.importRows([WRONG_DEPARTMENT]);
      const { id: entryId } = await draftOf(draft.id, 'NV012');
      expect((await bench.readImport(draft.id)).marks).toEqual([
        {
          entryId,
          lineNo: 2,
          employeeCode: 'NV012',
          code: EPayrollImportMarkCode.DepartmentInvalid,
          params: { departmentCode: 'KTX' },
          canDismiss: true,
        },
      ]);
      const blocked = await bench.api.post(draft.id, draft.version);
      expect(
        issuesRefusalSchema
          .parse(blocked.body)
          .details.map(({ code, lineNo, field, params }) => [
            code,
            lineNo,
            field,
            params?.reference,
          ]),
      ).toEqual(
        [1, 9].map((lineNo) => [
          EJournalIssueCode.LineReferenceInactive,
          lineNo,
          'departmentId',
          'KTX',
        ]),
      );

      // Pressed twice, it is done once.
      for (const reply of [
        await bench.api.dismissMark(draft.id, entryId),
        await bench.api.dismissMark(draft.id, entryId),
      ]) {
        expect(reply.status).toBe(200);
        expect(payrollImportSchema.parse(reply.data).id).toBe(draft.id);
      }
      expect((await bench.readImport(draft.id)).marks).toEqual([]);
      const mark = {
        entryId,
        code: EPayrollImportMarkCode.DepartmentInvalid,
        departmentCode: 'KTX',
      };
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Update)).toEqual([
        expect.objectContaining({
          objectId: draft.id,
          before: { mark: { ...mark, dismissed: false } },
          after: { mark: { ...mark, dismissed: true } },
        }),
      ]);

      expect((await bench.postImport(draft)).postedCount).toBe(1);
      const { lines } = await bench.entryDetail(entryId);
      expect(new Set(lines.map(({ department }) => department))).toEqual(new Set([null]));
    });

    it('is asked for still by an account that needs one', async () => {
      const row = { ...WRONG_DEPARTMENT, account: '6421' };
      const draft = await bench.importRows([row]);
      const { id: entryId } = await draftOf(draft.id, 'NV012');
      expect((await bench.readImport(draft.id)).marks).toMatchObject([
        { code: EPayrollImportMarkCode.DepartmentInvalid, canDismiss: false },
      ]);
      for (const id of [entryId, randomUUID()]) {
        const reply = await bench.api.dismissMark(draft.id, id);
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PayrollImportStale]);
      }

      await giveDepartment(draft.id, row);
      expect((await bench.readImport(draft.id)).marks).toEqual([]);
      expect((await bench.postImport(draft)).postedCount).toBe(1);
    });
  });

  describe('the rows left out, to be sent again (8.10)', () => {
    it('are given as they are in the file, with everything wrong, and each time is logged', async () => {
      const wrong = { ...NV012, code: 'NV099', netPay: 1 };
      const { id } = await bench.importRows([NV012, wrong]);
      const poster = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Post,
      ]);

      const reply = await payrollApi(app, poster).errorRows(id);
      expect(reply.status).toBe(200);
      expect(payrollErrorRowsSchema.parse(reply.data)).toEqual({
        fileName: 'luong-07-2025.xlsx',
        rows: [
          {
            lineNo: 3,
            cells: {
              employeeCode: 'NV099',
              salaryMonth: '07/2025',
              salary: 20_000_000,
              allowance: 2_000_000,
              employeeSocialInsurance: 1_600_000,
              employeeHealthInsurance: 300_000,
              employeeUnemploymentInsurance: 200_000,
              personalIncomeTax: 120_000,
              netPay: 1,
              expenseAccount: '6421',
              companySocialInsurance: 3_500_000,
              companyHealthInsurance: 600_000,
              companyUnemploymentInsurance: 200_000,
              unionFee: 400_000,
              advanceDeduction: 0,
              otherDeduction: 0,
              department: 'KT',
            },
            reasons: [
              { code: EPayrollImportSkipReason.EmployeeNotFound, field: 'employeeCode' },
              {
                code: EPayrollImportSkipReason.NetPayMismatch,
                field: 'netPay',
                params: { netPay: 1, expected: 19_780_000 },
              },
            ],
          },
        ],
      });
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Export)).toEqual([
        expect.objectContaining({
          objectId: id,
          actorId: poster.userId,
          after: { salaryMonth: '2025-07', fileName: 'luong-07-2025.xlsx', skippedRowCount: 1 },
        }),
      ]);
    });
  });

  describe('an import made before v0.4.0', () => {
    it('is read with the one reason a row it kept, and the amounts of its entries', async () => {
      const { id } = await bench.importRows([NV012, { ...NV020, code: 'NV030' }]);
      await app.prisma.payrollImportRow.deleteMany({ where: { payrollImportId: id } });
      const { EmployeeResigned } = EPayrollImportSkipReason;
      const left = { lineNo: 3, employeeCode: 'NV030', jobTitle: 'Kế toán viên' };
      await app.prisma.payrollImport.update({
        where: { id },
        data: { skippedRows: [{ ...left, reason: EmployeeResigned }] },
      });
      await app.prisma.journalEntry.updateMany({
        where: { payrollImportId: id },
        data: { description: 'Lương tháng 07/2025 NV012' },
      });

      expect(await bench.readImport(id)).toMatchObject({
        skippedCount: 1,
        skipped: [{ ...left, reasons: [{ code: EmployeeResigned }] }],
        marks: [],
        // Not kept by employee, but every entry of the file is still there.
        entryTotals: { salary: 20_000_000, allowance: 2_000_000, netPay: 19_780_000 },
      });
      expect(await bench.entriesOf(id)).toMatchObject([
        {
          lineNo: null,
          description: 'Lương tháng 07/2025 NV012',
          amounts: {
            salary: null,
            allowance: null,
            employeeInsurance: 2_100_000,
            personalIncomeTax: 120_000,
            netPay: 19_780_000,
          },
        },
      ]);
      const errorRows = payrollErrorRowsSchema.parse((await bench.api.errorRows(id)).data);
      expect(errorRows.rows).toMatchObject([
        { lineNo: 3, cells: { employeeCode: 'NV030' }, reasons: [{ code: EmployeeResigned }] },
      ]);

      const viewer = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const masked = payrollImportEntrySchema.array().parse((await viewer.entries(id)).data);
      expect(masked).toMatchObject([{ employee: null, description: null, amounts: null }]);
      expect(payrollImportDetailSchema.parse((await viewer.read(id)).data).skipped).toEqual([
        { ...left, reasons: [{ code: EmployeeResigned }], reason: EmployeeResigned },
      ]);

      expect((await bench.postImport({ id, version: 0 })).postedCount).toBe(1);
    });
  });

  describe('a draft the backend before v0.4.0 left in an import it cancelled', () => {
    it('is only deleted: a cancelled import does not come back', async () => {
      const draft = await bench.importRows();
      await app.prisma.payrollImport.update({
        where: { id: draft.id },
        data: { status: 'CANCELLED' },
      });
      const { id, version } = await draftOf(draft.id, 'NV012');

      for (const reply of [
        await bench.journal.post(id, version),
        await bench.api.post(draft.id, draft.version),
      ]) {
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PayrollImportNotDraft]);
      }
      expect(await bench.creditOf('3341')).toBe(0);

      expect((await bench.journal.remove(id, version)).status).toBe(204);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        draftCount: 2,
      });
    });
  });

  describe('someone who may not see pay', () => {
    it('finds a draft by its description only while that names nobody (QT-59 d)', async () => {
      const { id } = await bench.importRows();
      const named = await draftOf(id, 'NV012');
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      const find = async (clerk: IClerk, words: string) => {
        const { data } = await app.api.get(`/journal-entries?q=${encodeURIComponent(words)}`, {
          token: clerk.token,
          companyId: clerk.companyId,
        });
        return journalEntryListItemSchema.array().parse(data);
      };
      const nameless = await find(viewer, 'lương tháng 07');
      expect(nameless.map(({ description }) => description)).toEqual(
        JULY.map(() => 'Lương tháng 07/2025'),
      );

      const saved = await bench.journal.update(named.id, {
        ...bench.formOf(named),
        description: 'Lương tháng 07/2025 của Nhân viên NV012',
      });
      expect(saved.status).toBe(200);
      expect(await find(viewer, 'lương tháng 07')).toHaveLength(2);
      expect(await find(viewer, 'NV012')).toEqual([]);
      expect(await find(books.accountant, 'NV012')).toHaveLength(1);
    });

    it('is told what keeps a draft, not whose it is nor the department of the file', async () => {
      const draft = await bench.importRows([WRONG_DEPARTMENT, NO_DEPARTMENT, NV020]);
      const poster = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [
        View,
        Post,
      ]);
      const reply = await payrollApi(app, poster).post(draft.id, draft.version);
      const { postedCount, issues } = postedPayrollImportSchema.parse(reply.data);
      expect(postedCount).toBe(1);
      const { LineReferenceInactive, LineDimensionRequired } = EJournalIssueCode;
      expect(
        issues.map(({ code, params }) => [code, params?.employeeCode, params?.fileLineNo]),
      ).toEqual(
        expect.arrayContaining([
          [LineReferenceInactive, null, 2],
          [LineDimensionRequired, null, 3],
        ]),
      );
      expect(JSON.stringify(issues)).not.toMatch(/NV0|KTX/);

      const { id, version } = await draftOf(draft.id, 'NV012');
      const alone = await journalApi(app.api, poster).post(id, version);
      expect(alone.code).toBe(EApiErrorCode.JournalEntryPostBlocked);
      const { details } = issuesRefusalSchema.parse(alone.body);
      expect(
        new Set(details.map(({ code, params }) => `${code} ${String(params?.reference)}`)),
      ).toEqual(new Set([`${LineReferenceInactive} null`]));
    });
  });
});
