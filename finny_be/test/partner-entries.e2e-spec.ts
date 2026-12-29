import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPartnerStatus,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
  IPartner,
} from '@finny/shared';
import { Account, CompanyRole } from '@prisma/client';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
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
import { allowPartnerDirectory } from './support/partners';
import { addHolder, readNotices } from './support/reconciliation';
import {
  createPartnerMergeSuggestionResultSchema,
  mentionsSchema,
  partnerCompanyBalanceSchema,
  partnerMergeSuggestionSchema,
  partnerSchema,
} from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

/** The figures of a company where the viewer is no accountant (QT-11.1 b). */
const HIDDEN = { receivable: null, payable: null, unpostedVoucherCount: null };

const mentionsCode = (body: unknown): unknown =>
  typeof body === 'object' && body !== null && 'code' in body ? body.code : undefined;

/**
 * The rules of FIN-03 that ask FIN-13 which entries name a partner: deleting (QT-12 a), merging
 * (QT-13.3 a, QT-13.7 c), what is open at each company (QT-11.1), the identity of a partner in the
 * books (QT-26 a) and its bank accounts (QT-27.3).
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
  ): Promise<IJournalEntry> => {
    const over = postingDate === undefined ? {} : { postingDate };
    const reply = await api.create({ ...entryOf(books, lines, over), post });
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

  describe('the identity of a partner in the books (QT-26 a)', () => {
    const TAX_CODE = '0101234567';
    const OTHER_TAX_CODE = '0101234568';

    it('locks the tax code, the kind and the foreign flag; a missing tax code can be added', async () => {
      const { songHong } = books.partners;
      await save(consultingLines(books), false);
      // A draft is not in the books.
      expect((await patchPartner(songHong.id, { isForeign: true })).status).toBe(200);
      await save(consultingLines(books), true);

      expect((await patchPartner(songHong.id, { taxCode: TAX_CODE })).status).toBe(200);
      const refused = await Promise.all([
        patchPartner(songHong.id, { taxCode: OTHER_TAX_CODE }),
        patchPartner(songHong.id, { taxCode: null }),
        patchPartner(songHong.id, { isForeign: false }),
      ]);
      const renamed = await patchPartner(songHong.id, {
        name: 'Công ty CP Sông Hồng',
        taxCode: TAX_CODE,
        isForeign: true,
      });

      expect(refused.map(({ status, body }) => [status, mentionsCode(body)])).toEqual([
        [409, EApiErrorCode.PartnerIdentityLocked],
        [409, EApiErrorCode.PartnerIdentityLocked],
        [409, EApiErrorCode.PartnerIdentityLocked],
      ]);
      expect(renamed.status).toBe(200);
      const partner: IPartner = partnerSchema.parse(
        (await app.api.get(`/partners/${songHong.id}`, as())).data,
      );
      expect(partner).toMatchObject({
        name: 'Công ty CP Sông Hồng',
        taxCode: TAX_CODE,
        isForeign: true,
        status: EPartnerStatus.Active,
      });
    });
  });

  describe('the bank accounts of a partner in the books (QT-27.3)', () => {
    it('tells every CEO of an account added and of another default one', async () => {
      const { minhAn, songHong } = books.partners;
      await save(consultingLines(books), true);
      const director = await addHolder(app, await createCompany(app), CompanyRole.CEO);
      const add = async (partnerId: string, accountNo: string): Promise<string> => {
        const reply = await app.api.post(`/partners/${partnerId}/bank-accounts`, {
          ...as(),
          body: { bankId: catalogues.bankId, accountNo, accountHolder: 'SONG HONG' },
        });
        expect(reply.status).toBe(201);
        return (reply.data as { id: string }).id;
      };

      // No entry in the books names this one.
      await add(minhAn.id, '0011009990001');
      await add(songHong.id, '0011004567890');
      const second = await add(songHong.id, '0011004564999');
      const defaulted = await app.api.patch(`/partners/${songHong.id}/bank-accounts/${second}`, {
        ...as(),
        body: { isDefault: true },
      });
      const described = await app.api.patch(`/partners/${songHong.id}/bank-accounts/${second}`, {
        ...as(),
        body: { accountHolder: 'CONG TY SONG HONG' },
      });

      expect([defaulted.status, described.status]).toEqual([200, 200]);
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
  });
});
