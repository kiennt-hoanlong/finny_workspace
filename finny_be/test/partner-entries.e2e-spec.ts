import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPartnerAliasSource,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerKind,
  EPartnerRole,
  EPartnerRoleHold,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
  IPartnerRoleHold,
  ISavedPartnerBankAccount,
  PARTNER_UPDATE_REASON_MAX_LENGTH,
} from '@finny/shared';
import { Account, CompanyRole, Partner } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { createCompany, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addAccount,
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { issuesRefusalSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { allowPartnerDirectory } from './support/partners';
import { addHolder, readNotices } from './support/reconciliation';
import {
  createPartnerMergeSuggestionResultSchema,
  fieldsRejectedSchema,
  mentionsSchema,
  partnerAliasSchema,
  partnerCompanyBalanceSchema,
  partnerHistoryPageSchema,
  partnerListItemSchema,
  partnerMergeSuggestionSchema,
  partnerOldBalanceLeftSchema,
  partnerRoleInUseSchema,
  partnerSchema,
  partnerUsageSchema,
  savedPartnerBankAccountSchema,
  savedPartnerSchema,
} from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

/** The figures of a company where the viewer is no accountant (QT-11.1 b). */
const HIDDEN = { receivable: null, payable: null, unpostedVoucherCount: null };

/**
 * The rules of FIN-03 that ask FIN-13 which entries name a partner: deleting (QT-12 a), merging
 * (QT-13.3 a, QT-13.7 c), what is open at each company (QT-11.1), the identity of a partner in the
 * books (QT-26 a to c), the roles something is open under (QT-26 e), the accounts a company stops
 * using for it (UC 4.7 3d) and its bank accounts (QT-27.3).
 */
describe('Partners and the entries that name them (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;

  const as = () => ({ token: clerk.token, companyId: clerk.companyId });

  const save = async (
    lines: IJournalEntryLineInput[],
    post: boolean,
    postingDate?: string,
    by = api,
  ): Promise<IJournalEntry> => {
    const over = postingDate === undefined ? {} : { postingDate };
    const reply = await by.create({ ...entryOf(books, lines, over), post });
    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult?.posted ?? false).toBe(post);
    return saved.entry;
  };

  /** The partner of each line, in order. */
  const partnersOf = async (entryId: string): Promise<(string | null)[]> => {
    const lines = await app.prisma.journalEntryLine.findMany({
      where: { journalEntryId: entryId },
      orderBy: { lineNo: 'asc' },
      select: { partnerId: true },
    });
    return lines.map(({ partnerId }) => partnerId);
  };

  const removePartner = (id: string): Promise<IReply> => app.api.delete(`/partners/${id}`, as());

  const patchPartner = (id: string, body: object): Promise<IReply> =>
    app.api.patch(`/partners/${id}`, { ...as(), body });

  const suggestMerge = async (first: string, second: string, by = as()): Promise<string> => {
    const reply = await app.api.post('/partner-merge-suggestions', {
      ...by,
      body: { firstPartnerId: first, secondPartnerId: second },
    });
    expect(reply.status).toBe(201);
    return createPartnerMergeSuggestionResultSchema.parse(reply.data).suggestion.id;
  };

  const confirmMerge = (
    suggestionId: string,
    kept: { id: string },
    merged: { code: string },
    by = as(),
  ): Promise<IReply> =>
    app.api.post(`/partner-merge-suggestions/${suggestionId}/confirm`, {
      ...by,
      body: { keepPartnerId: kept.id, typedCode: merged.code },
    });

  const merge = async (
    kept: { id: string },
    merged: { id: string; code: string },
    by = as(),
  ): Promise<ReturnType<typeof partnerMergeSuggestionSchema.parse>> => {
    const reply = await confirmMerge(await suggestMerge(merged.id, kept.id, by), kept, merged, by);
    expect(reply.status).toBe(200);
    return partnerMergeSuggestionSchema.parse(reply.data);
  };

  const asActor = ({ accessToken: token, companyId }: ICompanyActor) => ({ token, companyId });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allowPartnerDirectory(app);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    api = journalApi(app.api, clerk);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('deleting (UC 4.8 3a)', () => {
    it('refuses a partner that entries name, a draft too, and says how many', async () => {
      const { minhAn, songHong } = books.partners;
      const draft = await save(paymentLines(books), false);
      await save(consultingLines(books), true);
      await save(consultingLines(books), false);

      const byDraft = await removePartner(minhAn.id);
      const byBooks = await removePartner(songHong.id);

      expect(byDraft.status).toBe(409);
      expect(mentionsSchema.parse(byDraft.body)).toMatchObject({
        code: EApiErrorCode.PartnerHasEntries,
        mentions: ['1'],
      });
      expect(mentionsSchema.parse(byBooks.body)).toMatchObject({
        code: EApiErrorCode.PartnerHasEntries,
        mentions: ['2'],
      });

      // The draft gone, nothing names the partner any more.
      expect((await api.remove(draft.id, draft.version)).status).toBe(204);
      expect((await removePartner(minhAn.id)).status).toBe(204);
    });

    it('refuses a partner that only a cancelled entry names', async () => {
      const { minhAn } = books.partners;
      const { id, version } = await save(paymentLines(books), true);
      const cancelled = await app.api.post(`/journal-entries/${id}/cancel`, {
        ...as(),
        body: { version, reason: 'Lập nhầm' },
      });
      expect(cancelled.status).toBe(200);

      expect((await removePartner(minhAn.id)).code).toBe(EApiErrorCode.PartnerHasEntries);
    });

    it('tells of the entries before the project the partner is the customer of (3a, then 3f)', async () => {
      const { minhAn } = books.partners;
      const draft = await save(paymentLines(books), false);
      await app.prisma.project.create({
        data: {
          companyId: books.company.id,
          code: 'DA-2027-03',
          name: 'Cổng thanh toán',
          customerPartnerId: minhAn.id,
        },
      });

      expect((await removePartner(minhAn.id)).code).toBe(EApiErrorCode.PartnerHasEntries);

      expect((await api.remove(draft.id, draft.version)).status).toBe(204);
      expect((await removePartner(minhAn.id)).code).toBe(EApiErrorCode.PartnerIsProjectCustomer);
    });

    it('lets no draft be saved or posted with a partner deleted since it was saved', async () => {
      const { minhAn } = books.partners;
      const draft = await save(paymentLines(books), false);
      // As a deletion that ran beside the saving of the draft leaves it.
      await app.prisma.partner.update({
        where: { id: minhAn.id },
        data: { deletedAt: new Date() },
      });

      const lines = paymentLines(books).map((line, index) => ({
        ...line,
        id: draft.lines[index]?.id,
      }));
      const replies = [
        await api.update(draft.id, { ...entryOf(books, lines), version: draft.version }),
        await api.post(draft.id, draft.version),
      ];

      expect(replies.map(({ status }) => status)).toEqual([422, 422]);
      const issue = {
        lineNo: 1,
        code: EJournalIssueCode.LineReferenceInactive,
        severity: EJournalIssueSeverity.Error,
        field: 'partnerId',
        params: { reference: null },
      };
      expect(replies.map(({ body }) => issuesRefusalSchema.parse(body).details)).toEqual([
        [issue],
        [issue],
      ]);
      const { status, version } = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: draft.id },
      });
      expect([status, version]).toEqual([EJournalEntryStatus.Draft, draft.version]);
    });
  });

  describe('merging (UC 4.9)', () => {
    it('shows what is open and what would move, then moves the drafts and leaves the books', async () => {
      const { minhAn, songHong } = books.partners;
      const posted = await save(paymentLines(books), true);
      const draft = await save(paymentLines(books), false);
      await save(consultingLines(books), true);
      const id = await suggestMerge(minhAn.id, songHong.id);

      const page = partnerMergeSuggestionSchema.parse(
        (await app.api.get(`/partner-merge-suggestions/${id}`, as())).data,
      );

      const company = {
        id: books.company.id,
        code: books.company.code,
        name: books.company.name,
      };
      expect(page.first.balances).toEqual([
        {
          company,
          hasBalance: true,
          receivable: 20_000_000,
          payable: 0,
          unpostedVoucherCount: 1,
        },
      ]);
      expect(page.first.ifMerged).toMatchObject({
        unpostedVouchers: [{ voucherType: 'Phiếu kế toán', count: 1 }],
        postedVoucherCount: 1,
      });
      expect(page.second.balances).toEqual([
        {
          company,
          hasBalance: true,
          receivable: 0,
          payable: 33_000_000,
          unpostedVoucherCount: 0,
        },
      ]);
      expect(page.second.ifMerged).toMatchObject({ unpostedVouchers: [], postedVoucherCount: 1 });

      const reply = await confirmMerge(id, songHong, minhAn);

      expect(reply.status).toBe(200);
      const merged = partnerMergeSuggestionSchema.parse(reply.data);
      expect(merged.decision).toMatchObject({ movedVoucherCount: 1, misaCompanies: [company] });
      // QT-13.4: the balances of both are of the partner kept from now on.
      expect(merged.first.balances).toEqual([]);
      expect(merged.second.balances).toEqual([
        {
          company,
          hasBalance: true,
          receivable: 0,
          payable: 13_000_000,
          unpostedVoucherCount: 1,
        },
      ]);
      await expect(partnersOf(draft.id)).resolves.toEqual([songHong.id, null]);
      await expect(partnersOf(posted.id)).resolves.toEqual([minhAn.id, null]);
      // The one who had the draft open is told it changed, then posts it for the partner kept.
      expect((await api.post(draft.id, draft.version)).status).toBe(409);
      expect((await api.post(draft.id, draft.version + 1)).status).toBe(200);
      const cashLines = await app.prisma.cashFlowLine.findMany({
        where: { journalEntryId: draft.id },
        select: { contraPartnerId: true },
      });
      expect(cashLines).toEqual([{ contraPartnerId: songHong.id }]);
      const audit = await app.prisma.auditLog.findMany({
        where: {
          objectType: EAuditObjectType.JournalEntry,
          objectId: draft.id,
          action: EAuditAction.Update,
        },
        select: { before: true, after: true, companyId: true, actorId: true },
      });
      expect(audit).toEqual([
        {
          before: { partnerId: minhAn.id },
          after: { partnerId: songHong.id },
          companyId: books.company.id,
          actorId: clerk.userId,
        },
      ]);
    });

    it('reverses an entry of the partner merged under its own code (FIN-13 UC 4.5 step 2)', async () => {
      const { minhAn, songHong } = books.partners;
      const posted = await save(paymentLines(books), true);
      await merge(songHong, minhAn);
      const basis = await storeEvidence(app, books.company.id, clerk.userId);

      const reply = await app.api.post(`/journal-entries/${posted.id}/reversal`, {
        ...as(),
        body: {
          version: posted.version,
          postingDate: '2027-02-05',
          reversalBasis: 'Biên bản đối chiếu công nợ số 12',
          basisFileIds: [basis.id],
        },
        headers: { 'Idempotency-Key': randomUUID() },
      });

      expect(reply.status).toBe(201);
      const reversal = await app.prisma.journalEntry.findFirstOrThrow({
        where: { reversesEntryId: posted.id },
        select: { id: true, status: true },
      });
      expect(reversal.status).toBe(EJournalEntryStatus.Posted);
      await expect(partnersOf(reversal.id)).resolves.toEqual([minhAn.id, null]);
      const [line] = await app.prisma.journalEntryLine.findMany({
        where: { journalEntryId: reversal.id, partnerId: minhAn.id },
        select: { partnerCodeAtPosting: true },
      });
      const [cashLine] = await app.prisma.cashFlowLine.findMany({
        where: { journalEntryId: reversal.id },
        select: { contraPartnerId: true },
      });
      expect([line, cashLine]).toEqual([
        { partnerCodeAtPosting: minhAn.code },
        { contraPartnerId: minhAn.id },
      ]);
    });

    it('adds what the entries of both taught the suggestions together (QT-43 b)', async () => {
      const { minhAn, songHong } = books.partners;
      await save(paymentLines(books), true);
      const payToSongHong = paymentLines(books).map((line) =>
        line.partnerId === null ? line : { ...line, partnerId: songHong.id },
      );
      await save(payToSongHong, true);
      await save(payToSongHong, true);

      await merge(songHong, minhAn);
      const third = await app.prisma.postingSuggestionStat.findMany({
        select: { partnerId: true, dimensionKey: true, useCount: true },
      });

      expect(third).toHaveLength(1);
      expect(third[0]).toMatchObject({ partnerId: songHong.id, useCount: 3 });
      expect(third[0]?.dimensionKey).toContain(songHong.id);
    });

    it('reminds of MISA at the companies with entries, not at the one that merges (QT-13.7 c)', async () => {
      const { minhAn, songHong } = books.partners;
      await save(paymentLines(books), false);
      const other = await registerAt(app, await createCompany(app), [CompanyRole.ACCOUNTANT]);

      const { decision, second } = await merge(songHong, minhAn, asActor(other));

      expect(decision?.misaCompanies.map(({ id }) => id)).toEqual([books.company.id]);
      // QT-11.1 b: who holds no role at a company is only told that something is open elsewhere.
      expect(second.balances).toEqual([{ company: null, hasBalance: null, ...HIDDEN }]);
    });

    it('either posts the draft first or moves it, whatever runs beside the other', async () => {
      const { minhAn, songHong } = books.partners;
      const draft = await save(paymentLines(books), false);
      const id = await suggestMerge(minhAn.id, songHong.id);

      const [posting, merging] = await Promise.all([
        api.post(draft.id, draft.version),
        confirmMerge(id, songHong, minhAn),
      ]);

      expect(merging.status).toBe(200);
      const { decision } = partnerMergeSuggestionSchema.parse(merging.data);
      const { status } = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: draft.id },
      });
      const [partnerId] = await partnersOf(draft.id);
      if (posting.status === 200) {
        expect([decision?.movedVoucherCount, status, partnerId]).toEqual([
          0,
          EJournalEntryStatus.Posted,
          minhAn.id,
        ]);
      } else {
        expect([decision?.movedVoucherCount, status, partnerId]).toEqual([
          1,
          EJournalEntryStatus.Draft,
          songHong.id,
        ]);
      }
    });
  });

  describe('what is open at each company (QT-11.1)', () => {
    const balancesOf = async (partnerId: string, by = as()) => {
      const reply = await app.api.get(`/partners/${partnerId}/balances`, by);
      expect(reply.status).toBe(200);
      return partnerCompanyBalanceSchema.array().parse(reply.data);
    };

    /** An account kept by partner, "Theo dõi đối tượng công nợ" on. */
    const addPartnerAccount = (code: string): Promise<Account> =>
      app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: 1,
          type: 'ASSET',
          balanceNature: 'BOTH',
          tracksPartner: true,
        },
      });

    it('shows the figures to an accountant there, the name to another role, neither to a stranger', async () => {
      const { minhAn, songHong } = books.partners;
      await save(consultingLines(books), true);
      const { id, code, name } = books.company;
      const manager = await registerAt(app, books.company, [CompanyRole.MANAGER]);
      const stranger = await registerAt(app, await createCompany(app), [CompanyRole.ACCOUNTANT]);

      await expect(balancesOf(songHong.id)).resolves.toEqual([
        {
          company: { id, code, name },
          hasBalance: true,
          receivable: 0,
          payable: 33_000_000,
          unpostedVoucherCount: 0,
        },
      ]);
      await expect(balancesOf(songHong.id, asActor(manager))).resolves.toEqual([
        { company: { id, code, name }, hasBalance: true, ...HIDDEN },
      ]);
      await expect(balancesOf(songHong.id, asActor(stranger))).resolves.toEqual([
        { company: null, hasBalance: null, ...HIDDEN },
      ]);
      await expect(balancesOf(minhAn.id)).resolves.toEqual([]);
      expect((await app.api.get(`/partners/${randomUUID()}/balances`, as())).status).toBe(404);
    });

    it('adds up each side over every account kept by partner, never one against the other', async () => {
      const { songHong: partner } = books.partners;
      const [receivable, otherPayable] = [
        await addPartnerAccount('131'),
        await addPartnerAccount('3388'),
      ];
      const ofPartner = { partnerId: partner.id };
      await save(
        [
          lineOf(receivable, { debit: 42_000_000 }, ofPartner),
          lineOf(books.accounts.payable, { credit: 44_000_000 }, ofPartner),
          lineOf(otherPayable, { credit: 10_000_000 }, ofPartner),
          lineOf(books.accounts.expense, { debit: 12_000_000 }),
        ],
        true,
      );
      // The same account on both sides is one balance: 42 less 12 on 131.
      await save(
        [
          lineOf(books.accounts.expense, { debit: 12_000_000 }),
          lineOf(receivable, { credit: 12_000_000 }, ofPartner),
        ],
        true,
      );

      await expect(balancesOf(partner.id)).resolves.toMatchObject([
        { hasBalance: true, receivable: 30_000_000, payable: 54_000_000 },
      ]);
    });

    it('counts an advance on the side it is open: the credit of 131 is payable', async () => {
      const { minhAn: customer } = books.partners;
      const receivable = await addPartnerAccount('131');
      await save(
        [
          lineOf(books.accounts.expense, { debit: 5_000_000 }),
          lineOf(receivable, { credit: 5_000_000 }, { partnerId: customer.id }),
        ],
        true,
      );

      await expect(balancesOf(customer.id)).resolves.toMatchObject([
        { hasBalance: true, receivable: 0, payable: 5_000_000 },
      ]);
    });

    it('adds up the periods: what a later one settles is not open any more', async () => {
      const { minhAn: customer } = books.partners;
      const receivable = await addPartnerAccount('131');
      const ofCustomer = { partnerId: customer.id };
      await save(
        [
          lineOf(receivable, { debit: 42_000_000 }, ofCustomer),
          lineOf(books.accounts.expense, { credit: 42_000_000 }),
        ],
        true,
      );
      await expect(balancesOf(customer.id)).resolves.toMatchObject([{ receivable: 42_000_000 }]);

      await save(
        [
          lineOf(books.accounts.expense, { debit: 42_000_000 }),
          lineOf(receivable, { credit: 42_000_000 }, ofCustomer),
        ],
        true,
        '2027-02-05',
      );

      await expect(balancesOf(customer.id)).resolves.toEqual([]);
    });

    it('leaves out an account that is not kept by partner any more', async () => {
      const { minhAn: customer } = books.partners;
      const receivable = await addPartnerAccount('131');
      await save(
        [
          lineOf(receivable, { debit: 42_000_000 }, { partnerId: customer.id }),
          lineOf(books.accounts.expense, { credit: 42_000_000 }),
        ],
        true,
      );
      await expect(balancesOf(customer.id)).resolves.toMatchObject([{ receivable: 42_000_000 }]);

      await app.prisma.account.update({
        where: { id: receivable.id },
        data: { tracksPartner: false },
      });

      await expect(balancesOf(customer.id)).resolves.toEqual([]);
    });

    it('tells drafts alone from a balance to a role without the figures (UC 4.8 1a)', async () => {
      const { minhAn } = books.partners;
      await save(paymentLines(books), false);
      const manager = await registerAt(app, books.company, [CompanyRole.MANAGER]);
      const stranger = await registerAt(app, await createCompany(app), [CompanyRole.ACCOUNTANT]);
      const { id, code, name } = books.company;

      await expect(balancesOf(minhAn.id)).resolves.toEqual([
        {
          company: { id, code, name },
          hasBalance: false,
          receivable: 0,
          payable: 0,
          unpostedVoucherCount: 1,
        },
      ]);
      await expect(balancesOf(minhAn.id, asActor(manager))).resolves.toEqual([
        { company: { id, code, name }, hasBalance: false, ...HIDDEN },
      ]);
      await expect(balancesOf(minhAn.id, asActor(stranger))).resolves.toEqual([
        { company: null, hasBalance: null, ...HIDDEN },
      ]);
    });
  });

  describe('the identity of a partner in the books (QT-26 a to c)', () => {
    const WRONG_TAX_CODE = '0102468136';
    const TAX_CODE = '0102468135';
    const REASON = 'Sửa mã số thuế nhập sai';
    const REASON_MISSING = [{ field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] }];

    const reasonErrors = (reply: IReply) => {
      expect(reply.status).toBe(400);
      return fieldsRejectedSchema.parse(reply.body).fieldErrors;
    };

    const isInBooks = async (partner: { id: string }): Promise<boolean> => {
      const reply = await app.api.get(`/partners/${partner.id}/usage`, as());
      expect(reply.status).toBe(200);
      return partnerUsageSchema.parse(reply.data).hasPostedEntry;
    };

    /** What the log says of the edits of a partner, in order. */
    const editsOf = ({ id }: { id: string }) =>
      app.prisma.auditLog.findMany({
        where: {
          objectType: EAuditObjectType.Partner,
          objectId: id,
          action: EAuditAction.Update,
        },
        orderBy: { seq: 'asc' },
        select: { before: true, after: true },
      });

    it('asks why the tax code, the kind or the foreign flag changes, and logs it (nghiệm thu 4.2 dòng 7)', async () => {
      const { songHong } = books.partners;
      expect((await patchPartner(songHong.id, { taxCode: WRONG_TAX_CODE })).status).toBe(200);
      const posted = await save(consultingLines(books), true);
      const entry = (await api.read(posted.id)).data;

      const refused = [
        await patchPartner(songHong.id, { taxCode: TAX_CODE }),
        await patchPartner(songHong.id, { taxCode: TAX_CODE, reason: '   ' }),
        await patchPartner(songHong.id, { taxCode: TAX_CODE, reason: null }),
        await patchPartner(songHong.id, { kind: EPartnerKind.Individual }),
        await patchPartner(songHong.id, { isForeign: true }),
        await patchPartner(songHong.id, { isForeign: true, taxCode: null }),
      ];

      expect(refused.map(reasonErrors)).toEqual(refused.map(() => REASON_MISSING));
      const read = await app.api.get(`/partners/${songHong.id}`, as());
      expect(partnerSchema.parse(read.data)).toMatchObject({
        taxCode: WRONG_TAX_CODE,
        kind: EPartnerKind.Organization,
        isForeign: false,
      });

      const saved = await patchPartner(songHong.id, { taxCode: TAX_CODE, reason: ` ${REASON} ` });

      expect(saved.status).toBe(200);
      expect(savedPartnerSchema.parse(saved.data).taxCode).toBe(TAX_CODE);
      const [, ...edits] = await editsOf(songHong);
      expect(edits).toEqual([
        { before: { taxCode: WRONG_TAX_CODE }, after: { taxCode: TAX_CODE, reason: REASON } },
      ]);
      // "Mã số thuế: 0102468136 thành 0102468135": the history shows the values, not the reason.
      const history = await app.api.get(`/partners/${songHong.id}/history`, as());
      expect(partnerHistoryPageSchema.parse(history.body).data[0]?.changes).toEqual([
        { field: EPartnerHistoryField.TaxCode, before: WRONG_TAX_CODE, after: TAX_CODE },
      ]);
      // The entry made before stays as it was.
      expect((await api.read(posted.id)).data).toEqual(entry);
    });

    it('asks nothing to add a missing tax code, to change another field, or of a save sent again', async () => {
      const { songHong } = books.partners;
      await save(consultingLines(books), true);

      const added = await patchPartner(songHong.id, { taxCode: WRONG_TAX_CODE });
      const moved = await patchPartner(songHong.id, {
        address: '12 Tràng Tiền, Hà Nội',
        taxCode: WRONG_TAX_CODE,
        kind: EPartnerKind.Organization,
        isForeign: false,
        reason: 'Không cần lý do',
      });
      const corrected = await patchPartner(songHong.id, { taxCode: TAX_CODE, reason: REASON });
      const sentAgain = await patchPartner(songHong.id, { taxCode: TAX_CODE });

      expect([added, moved, corrected, sentAgain].map(({ status }) => status)).toEqual(
        Array(4).fill(200),
      );
      // A reason nothing asked for is not kept.
      await expect(editsOf(songHong)).resolves.toEqual([
        { before: { taxCode: null }, after: { taxCode: WRONG_TAX_CODE } },
        { before: { address: null }, after: { address: '12 Tràng Tiền, Hà Nội' } },
        { before: { taxCode: WRONG_TAX_CODE }, after: { taxCode: TAX_CODE, reason: REASON } },
      ]);
    });

    it("logs why a person's tax code changes, with neither number in full (QT-34 a)", async () => {
      const { songHong } = books.partners;
      const citizenId = '001085012345';
      const person = { kind: EPartnerKind.Individual, taxCode: WRONG_TAX_CODE };
      expect((await patchPartner(songHong.id, person)).status).toBe(200);
      await save(consultingLines(books), true);

      const refused = await patchPartner(songHong.id, { taxCode: citizenId });
      const saved = await patchPartner(songHong.id, { taxCode: citizenId, reason: REASON });

      expect(reasonErrors(refused)).toEqual(REASON_MISSING);
      expect(saved.status).toBe(200);
      const edit = (await editsOf(songHong)).at(-1);
      expect(edit?.after).toMatchObject({ reason: REASON });
      const history = await app.api.get(`/partners/${songHong.id}/history`, as());
      expect(partnerHistoryPageSchema.parse(history.body).data[0]?.changes).toEqual([
        { field: EPartnerHistoryField.TaxCode, before: '******8136', after: '********2345' },
      ]);
      for (const number of [WRONG_TAX_CODE, citizenId]) {
        expect(JSON.stringify(edit)).not.toContain(number);
      }
    });

    it('counts what is posted only, and what a partner merged into it left in the books', async () => {
      const { minhAn, songHong } = books.partners;
      await expect(isInBooks(songHong)).resolves.toBe(false);
      await save(consultingLines(books), false);
      await expect(isInBooks(songHong)).resolves.toBe(false);
      expect((await patchPartner(songHong.id, { isForeign: true })).status).toBe(200);
      await save(paymentLines(books), true);

      await merge(songHong, minhAn);

      await expect(isInBooks(songHong)).resolves.toBe(true);
      expect(reasonErrors(await patchPartner(songHong.id, { isForeign: false }))).toEqual(
        REASON_MISSING,
      );
    });

    it('takes a reason of 1.000 characters, not of 1.001 (QT-38)', async () => {
      const { songHong } = books.partners;
      await save(consultingLines(books), true);
      // Three bytes each: the limit counts characters.
      const longest = 'ệ'.repeat(PARTNER_UPDATE_REASON_MAX_LENGTH);

      const refused = await patchPartner(songHong.id, { isForeign: true, reason: `${longest}ệ` });
      const saved = await patchPartner(songHong.id, { isForeign: true, reason: longest });

      expect(reasonErrors(refused)).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      ]);
      expect(saved.status).toBe(200);
      await expect(editsOf(songHong)).resolves.toEqual([
        { before: { isForeign: false }, after: { isForeign: true, reason: longest } },
      ]);
    });

    describe('its name (UC 4.2 S3b)', () => {
      const OLD_NAME = 'Công ty Sông Hồng';
      const NEW_NAME = 'Công ty CP Xây lắp Miền Bắc';
      const RENAME_REASON = 'Đổi tên theo giấy chứng nhận đăng ký doanh nghiệp mới';

      const rename = async (id: string, name: string) => {
        const saved = await patchPartner(id, { name, reason: RENAME_REASON });
        expect(saved.status).toBe(200);
        return savedPartnerSchema.parse(saved.data);
      };

      /** "Tên gọi khác" of the page of the partner: the name and its "Nguồn sinh", newest first. */
      const aliasesOf = async (id: string): Promise<[string, EPartnerAliasSource][]> => {
        const reply = await app.api.get(`/partners/${id}/aliases`, as());
        expect(reply.status).toBe(200);
        return partnerAliasSchema
          .array()
          .parse(reply.data)
          .map(({ name, source }) => [name, source]);
      };

      const removeAlias = (id: string, name: string): Promise<IReply> =>
        app.api.post(`/partners/${id}/aliases/remove`, { ...as(), body: { name } });

      it('asks why it changes, and keeps the old name among the aliases for good (QT-26 b, c)', async () => {
        const { songHong } = books.partners;
        await save(consultingLines(books), true);

        const refused = [
          await patchPartner(songHong.id, { name: NEW_NAME }),
          await patchPartner(songHong.id, { name: NEW_NAME, reason: '   ' }),
        ];

        expect(refused.map(reasonErrors)).toEqual([REASON_MISSING, REASON_MISSING]);
        await expect(aliasesOf(songHong.id)).resolves.toEqual([]);

        const saved = await rename(songHong.id, NEW_NAME);

        expect(saved).toMatchObject({ name: NEW_NAME, aliases: [OLD_NAME] });
        await expect(aliasesOf(songHong.id)).resolves.toEqual([
          [OLD_NAME, EPartnerAliasSource.Renamed],
        ]);
        await expect(editsOf(songHong)).resolves.toEqual([
          { before: { name: OLD_NAME }, after: { name: NEW_NAME, reason: RENAME_REASON } },
        ]);
        const history = await app.api.get(`/partners/${songHong.id}/history`, as());
        expect(partnerHistoryPageSchema.parse(history.body).data).toMatchObject([
          {
            act: EPartnerHistoryAct.Create,
            subject: EPartnerHistorySubject.Alias,
            subjectName: OLD_NAME,
          },
          {
            act: EPartnerHistoryAct.Update,
            subject: EPartnerHistorySubject.Partner,
            changes: [{ field: EPartnerHistoryField.Name, before: OLD_NAME, after: NEW_NAME }],
          },
        ]);

        // The old name still finds the partner, and nobody takes it off.
        const found = await app.api.get(`/partners?q=${encodeURIComponent(OLD_NAME)}`, as());
        expect(partnerListItemSchema.array().parse(found.data)).toMatchObject([
          { id: songHong.id, name: NEW_NAME },
        ]);
        const kept = await removeAlias(songHong.id, OLD_NAME);
        expect([kept.status, kept.code]).toEqual([409, EApiErrorCode.PartnerAliasKept]);
      });

      it('asks nothing and keeps nothing of a partner no entry in the books names', async () => {
        const { songHong } = books.partners;
        await save(consultingLines(books), false);

        const saved = await patchPartner(songHong.id, { name: NEW_NAME });

        expect(saved.status).toBe(200);
        expect(savedPartnerSchema.parse(saved.data)).toMatchObject({ name: NEW_NAME, aliases: [] });
      });

      it('asks why the case of a name changes, but keeps no alias the partner is named by', async () => {
        const { songHong } = books.partners;
        await save(consultingLines(books), true);
        const inCapitals = OLD_NAME.toUpperCase();

        const refused = await patchPartner(songHong.id, { name: inCapitals });
        const saved = await rename(songHong.id, inCapitals);

        expect(reasonErrors(refused)).toEqual(REASON_MISSING);
        expect(saved).toMatchObject({ name: inCapitals, aliases: [] });
      });

      it('keeps each old name once, one "Dùng đối tác này" kept before included', async () => {
        const { songHong } = books.partners;
        await save(consultingLines(books), true);
        const typed = 'Sông Hồng Group';
        const added = await app.api.post(`/partners/${songHong.id}/aliases`, {
          ...as(),
          body: { name: typed },
        });
        expect(added.status).toBe(200);
        await expect(aliasesOf(songHong.id)).resolves.toEqual([[typed, EPartnerAliasSource.Used]]);

        await rename(songHong.id, typed);
        await rename(songHong.id, NEW_NAME);
        await rename(songHong.id, OLD_NAME);
        await rename(songHong.id, NEW_NAME);

        const aliases = await aliasesOf(songHong.id);
        expect(aliases.toSorted()).toEqual(
          [NEW_NAME, OLD_NAME, typed].map((name) => [name, EPartnerAliasSource.Renamed]).toSorted(),
        );
        expect((await removeAlias(songHong.id, typed)).code).toBe(EApiErrorCode.PartnerAliasKept);
      });
    });

    it('answers whether the books name it to who may edit, of a partner that is there', async () => {
      const viewer = await registerAt(app, books.company, [CompanyRole.MANAGER]);
      const usageAs = (id: string, by = as()) => app.api.get(`/partners/${id}/usage`, by);

      const refused = await usageAs(books.partners.songHong.id, asActor(viewer));
      const unknown = await usageAs(randomUUID());

      expect([refused.status, refused.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect([unknown.status, unknown.code]).toEqual([404, EApiErrorCode.NotFound]);
    });
  });

  describe('the roles something is still open under (QT-26 e)', () => {
    const { Balance, Advance, Open, Elsewhere } = EPartnerRoleHold;
    const { Customer, Supplier } = EPartnerRole;
    let receivable: Account;
    /** DT00150, a customer and a supplier. */
    let partner: Partner;

    const addReceivable = (code: string, over: Partial<Account> = {}): Promise<Account> =>
      app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: 1,
          type: 'ASSET',
          balanceNature: 'BOTH',
          tracksPartner: true,
          dueDateSource: 'PAYMENT_TERM_RECEIVABLE',
          ...over,
        },
      });

    /** Another company with January 2027 on the accounts of the books, and its accountant. */
    const openBooksOf = async (name: string) => {
      const company = await createCompany(app, { name: `Công ty CP ${name}`, shortName: name });
      const days = { startDate: toDateColumn('2027-01-01') };
      const year = await app.prisma.fiscalYear.create({
        data: {
          companyId: company.id,
          year: 2027,
          ...days,
          endDate: toDateColumn('2027-12-31'),
        },
      });
      await app.prisma.accountingPeriod.create({
        data: {
          companyId: company.id,
          fiscalYearId: year.id,
          number: 1,
          ...days,
          endDate: toDateColumn('2027-01-31'),
        },
      });
      const accountant = await registerClerk(app, company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Create,
        Post,
      ]);
      await app.prisma.company.update({
        where: { id: company.id },
        data: { chiefAccountantId: accountant.userId },
      });
      return { company, api: journalApi(app.api, accountant) };
    };

    /** Nợ 131 / Có 6427. */
    const sellTo = ({ id: partnerId }: Partner, amount: number, on = receivable) => [
      lineOf(on, { debit: amount }, { partnerId }),
      lineOf(books.accounts.expense, { credit: amount }),
    ];
    /** Nợ 6427 / Có 131. */
    const collectFrom = ({ id: partnerId }: Partner, amount: number, on = receivable) => [
      lineOf(books.accounts.expense, { debit: amount }),
      lineOf(on, { credit: amount }, { partnerId }),
    ];

    const drop = (role: EPartnerRole, { id }: Partner = partner): Promise<IReply> =>
      patchPartner(id, role === Customer ? { isCustomer: false } : { isSupplier: false });

    /** What a refusal says is open. */
    const holdsOf = (reply: IReply): IPartnerRoleHold[] => {
      expect(reply.status).toBe(409);
      return partnerRoleInUseSchema.parse(reply.body).details;
    };

    const rolesOf = ({ id }: Partner) =>
      app.prisma.partner.findUniqueOrThrow({
        where: { id },
        select: { isCustomer: true, isSupplier: true },
      });

    beforeEach(async () => {
      receivable = await addReceivable('131');
      await app.prisma.account.update({
        where: { id: books.accounts.payable.id },
        data: { dueDateSource: 'PAYMENT_TERM_PAYABLE' },
      });
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { shortName: 'Hoàn Long' },
      });
      partner = await app.prisma.partner.update({
        where: { id: books.partners.songHong.id },
        data: { isCustomer: true },
      });
    });

    it('keeps "Khách hàng" while a customer owes at any company, and says which (nghiệm thu 4.2 dòng 9)', async () => {
      const mindra = await openBooksOf('Mindra');
      await grantRole(app, clerk.userId, mindra.company.id, CompanyRole.CHIEF_ACCOUNTANT);
      await save(sellTo(partner, 12_000_000), true, undefined, mindra.api);

      const refused = await drop(Customer);

      expect(holdsOf(refused)).toEqual([
        { code: Balance, role: Customer, companyName: 'Mindra', amount: 12_000_000 },
      ]);
      await expect(rolesOf(partner)).resolves.toEqual({ isCustomer: true, isSupplier: true });
      // Nothing is open on 331: that role goes, and comes back.
      expect((await drop(Supplier)).status).toBe(200);
      const swapped = await patchPartner(partner.id, { isCustomer: false, isSupplier: true });
      expect(holdsOf(swapped)).toHaveLength(1);

      await save(collectFrom(partner, 12_000_000), true, undefined, mindra.api);

      expect((await patchPartner(partner.id, { isCustomer: false, isSupplier: true })).status).toBe(
        200,
      );
      await expect(rolesOf(partner)).resolves.toEqual({ isCustomer: false, isSupplier: true });
    });

    it('says of each company what the role held there may know (QT-11.1 b)', async () => {
      const mindra = await openBooksOf('Mindra');
      const songDa = await openBooksOf('Sông Đà');
      const hongThai = await openBooksOf('Hồng Thái');
      await grantRole(app, clerk.userId, songDa.company.id, CompanyRole.MANAGER);
      await save(collectFrom(partner, 5_000_000), true);
      for (const { api: there } of [mindra, songDa, hongThai]) {
        await save(sellTo(partner, 12_000_000), true, undefined, there);
      }

      expect(holdsOf(await drop(Customer))).toEqual([
        { code: Advance, role: Customer, companyName: 'Hoàn Long', amount: 5_000_000 },
        { code: Open, role: Customer, companyName: 'Sông Đà', amount: null },
        { code: Elsewhere, role: Customer, companyName: null, amount: null },
      ]);
    });

    it('keeps "Nhà cung cấp" the same way: owed to the supplier, then only paid in advance', async () => {
      await save(consultingLines(books), true);
      expect(holdsOf(await drop(Supplier))).toEqual([
        { code: Balance, role: Supplier, companyName: 'Hoàn Long', amount: 33_000_000 },
      ]);

      const payAll = [
        lineOf(books.accounts.payable, { debit: 38_000_000 }, { partnerId: partner.id }),
        lineOf(books.accounts.expense, { credit: 38_000_000 }),
      ];
      await save(payAll, true);

      expect(holdsOf(await drop(Supplier))).toEqual([
        { code: Advance, role: Supplier, companyName: 'Hoàn Long', amount: 5_000_000 },
      ]);
      expect((await drop(Customer)).status).toBe(200);
    });

    it('counts a draft on the accounts of the role, without a figure', async () => {
      const draft = await save(
        [
          lineOf(books.accounts.payable, { debit: 4_000_000 }, { partnerId: partner.id }),
          lineOf(books.accounts.expense, { credit: 4_000_000 }),
        ],
        false,
      );

      expect(holdsOf(await drop(Supplier))).toEqual([
        { code: Open, role: Supplier, companyName: 'Hoàn Long', amount: null },
      ]);
      // It names the partner on 331 only: "Khách hàng" goes, and comes back.
      expect((await drop(Customer)).status).toBe(200);
      expect((await patchPartner(partner.id, { isCustomer: true })).status).toBe(200);
      expect((await api.remove(draft.id, draft.version)).status).toBe(204);
      expect((await drop(Supplier)).status).toBe(200);
    });

    it('adds up each side over the accounts of the role, and looks at no other account', async () => {
      const detail = await addReceivable('1311');
      // Kept by partner, but not an account "Khách hàng" is picked for.
      const other = await addReceivable('1388', { dueDateSource: null });
      await save(sellTo(partner, 7_000_000, other), true);
      expect((await drop(Customer)).status).toBe(200);
      expect((await patchPartner(partner.id, { isCustomer: true })).status).toBe(200);

      await save(sellTo(partner, 12_000_000), true);
      await save(sellTo(partner, 3_000_000, detail), true);
      expect(holdsOf(await drop(Customer))).toMatchObject([{ amount: 15_000_000 }]);

      // 131 stands on the credit side now: what 1311 still holds is not set off against it.
      await save(collectFrom(partner, 20_000_000), true, '2027-02-05');
      expect(holdsOf(await drop(Customer))).toMatchObject([{ code: Balance, amount: 3_000_000 }]);
    });

    it('counts what a partner merged into it left, also when the merge ends beside the edit', async () => {
      const { minhAn } = books.partners;
      await save(sellTo(minhAn, 9_000_000), true);
      const suggestionId = await suggestMerge(minhAn.id, partner.id);

      // The merge has written both partners and waits to close its suggestion. The edit, which read
      // the books before that, found nothing open and waits for the partner: it has to look again.
      const [merging, dropping] = await runInOrder(
        app,
        (tx) =>
          tx.$queryRaw`
            SELECT "id" FROM "partner_merge_suggestions" WHERE "id" = ${suggestionId} FOR UPDATE`,
        () => confirmMerge(suggestionId, partner, minhAn),
        () => drop(Customer),
      );

      expect(merging.status).toBe(200);
      expect(holdsOf(dropping)).toEqual([
        { code: Balance, role: Customer, companyName: 'Hoàn Long', amount: 9_000_000 },
      ]);
      await expect(rolesOf(partner)).resolves.toEqual({ isCustomer: true, isSupplier: true });
    });
  });

  describe('the account a company stops using for a partner (UC 4.7 3d)', () => {
    const { Customer, Supplier } = EPartnerRole;

    const saveSetting = (partner: { id: string }, body: object): Promise<IReply> =>
      app.api.put(`/partners/${partner.id}/company-settings/${books.company.id}`, {
        ...as(),
        body,
      });

    /** What the question names, each with the account it asks to move to. */
    const leftOf = (reply: IReply): [EPartnerRole, string, string][] => {
      expect(reply.status).toBe(409);
      const { details } = partnerOldBalanceLeftSchema.parse(reply.body);
      return details.map(({ code, from, to }) => [code, from, to]);
    };

    const savedSettings = () => app.prisma.partnerCompanySetting.count();

    it('is asked about while there is a balance on it, and left once told to', async () => {
      const { songHong } = books.partners;
      await save(consultingLines(books), true);

      const asked = await saveSetting(songHong, { payableAccountCode: '3311' });

      expect(leftOf(asked)).toEqual([[Supplier, '331', '3311']]);
      expect(await savedSettings()).toBe(0);
      const accepted = await saveSetting(songHong, {
        payableAccountCode: '3311',
        acknowledgeOldBalances: true,
      });
      expect(accepted.status).toBe(200);
      expect(await savedSettings()).toBe(1);
      // Back to 331, where the balance is: nothing is left on 3311.
      expect((await saveSetting(songHong, {})).status).toBe(200);
    });

    it('is left without a word when nothing is on it, or the account stays', async () => {
      const { minhAn, songHong } = books.partners;
      await save(consultingLines(books), true);
      await save(paymentLines(books), false);

      // The balance is on 331, the receivable side is another matter.
      expect((await saveSetting(songHong, { receivableAccountCode: '1311' })).status).toBe(200);
      expect(
        (await saveSetting(songHong, { payableAccountCode: '331', payableCreditDays: 45 })).status,
      ).toBe(200);
      // A draft is in no balance.
      expect((await saveSetting(minhAn, { payableAccountCode: '3311' })).status).toBe(200);
    });

    it('counts what a partner merged into it left, and names both sides at once', async () => {
      const { minhAn, songHong } = books.partners;
      const receivable = await addAccount(app, '131', {
        balanceNature: 'BOTH',
        tracksPartner: true,
      });
      await save(consultingLines(books), true);
      await save(
        [
          lineOf(receivable, { debit: 9_000_000 }, { partnerId: songHong.id }),
          lineOf(books.accounts.expense, { credit: 9_000_000 }),
        ],
        true,
      );
      await merge(minhAn, songHong);

      const asked = await saveSetting(minhAn, {
        receivableAccountCode: '1311',
        payableAccountCode: '3311',
      });

      expect(leftOf(asked)).toEqual([
        [Customer, '131', '1311'],
        [Supplier, '331', '3311'],
      ]);
    });
  });

  describe('the bank accounts of a partner in the books (QT-27.3)', () => {
    it('tells every CEO of an account added and of another default one, and says so in its answer', async () => {
      const { minhAn, songHong } = books.partners;
      await save(consultingLines(books), true);
      const director = await addHolder(app, await createCompany(app), CompanyRole.CEO);
      const add = async (
        partnerId: string,
        accountNo: string,
      ): Promise<ISavedPartnerBankAccount> => {
        const reply = await app.api.post(`/partners/${partnerId}/bank-accounts`, {
          ...as(),
          body: { bankId: catalogues.bankId, accountNo, accountHolder: 'SONG HONG' },
        });
        expect(reply.status).toBe(201);
        return savedPartnerBankAccountSchema.parse(reply.data);
      };
      const change = async (id: string, body: object): Promise<ISavedPartnerBankAccount> => {
        const path = `/partners/${songHong.id}/bank-accounts/${id}`;
        const reply = await app.api.patch(path, { ...as(), body });
        expect(reply.status).toBe(200);
        return savedPartnerBankAccountSchema.parse(reply.data);
      };

      // No entry in the books names this one.
      const elsewhere = await add(minhAn.id, '0011009990001');
      const first = await add(songHong.id, '0011004567890');
      const second = await add(songHong.id, '0011004564999');
      const answers = [
        elsewhere,
        first,
        second,
        await change(second.id, { isDefault: true }),
        // The same press sent again: the same answer, and nobody is told twice.
        await change(second.id, { isDefault: true }),
        await change(second.id, { accountHolder: 'CONG TY SONG HONG' }),
      ];

      expect(answers.map(({ hasPostedEntry }) => hasPostedEntry)).toEqual([
        false,
        true,
        true,
        true,
        true,
        true,
      ]);
      const texts = (await readNotices(app, director)).map((text) =>
        text.replace(/ ?Người thực hiện: .*$/, ''),
      );
      expect(texts).toEqual([
        'Thêm tài khoản VCB, số cuối 7890 cho DT00150 (Công ty Sông Hồng). ' +
          'Tài khoản mặc định của DT00150 (Công ty Sông Hồng) đổi thành VCB, số cuối 7890.',
        'Thêm tài khoản VCB, số cuối 4999 cho DT00150 (Công ty Sông Hồng).',
        'Tài khoản mặc định của DT00150 (Công ty Sông Hồng) đổi thành VCB, số cuối 4999.',
      ]);
    });

    it('tells them of the account used again that becomes the default, and of no other one used again (QT-07 e, QT-27.3)', async () => {
      const { songHong } = books.partners;
      await save(consultingLines(books), true);
      const change = async (id: string, body: object): Promise<void> => {
        const path = `/partners/${songHong.id}/bank-accounts/${id}`;
        expect((await app.api.patch(path, { ...as(), body })).status).toBe(200);
      };
      const ids: string[] = [];
      for (const accountNo of ['0011004567890', '0011004564999']) {
        const reply = await app.api.post(`/partners/${songHong.id}/bank-accounts`, {
          ...as(),
          body: { bankId: catalogues.bankId, accountNo, accountHolder: 'SONG HONG' },
        });
        ids.push(savedPartnerBankAccountSchema.parse(reply.data).id);
      }
      const [first, second] = ids;
      if (first === undefined || second === undefined) {
        throw new Error('The two accounts were not added');
      }
      await change(second, { isActive: false });
      await change(first, { isActive: false });
      const director = await addHolder(app, await createCompany(app), CompanyRole.CEO);

      await change(second, { isActive: true });
      await change(first, { isActive: true });

      const texts = (await readNotices(app, director)).map((text) =>
        text.replace(/ ?Người thực hiện: .*$/, ''),
      );
      expect(texts).toEqual([
        'Tài khoản mặc định của DT00150 (Công ty Sông Hồng) đổi thành VCB, số cuối 4999.',
      ]);
    });
  });
});
