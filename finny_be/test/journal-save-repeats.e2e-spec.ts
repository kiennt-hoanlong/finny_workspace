import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECashFlowClassification,
  EJournalEntryCopyKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalNoticeCode,
  EPermissionAction,
  IJournalEntryInput,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { lockRow } from '../src/database/row-lock';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { readChangeByCaller, readChangeByOther } from './support/journal-changes';
import {
  correctionsApi,
  reversalOf,
  reversedSchema,
  sentBack,
} from './support/journal-corrections';
import {
  journalEntryDetailSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { runInOrder, waitForBlocked } from './support/overlap';
import { holdBooks } from './support/reconciliation';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

/**
 * FIN-13 routes 1.1, 1.2 and 2.1, a save or a posting sent again: its answer never came, or the
 * button was pressed twice (FIN-01 mục 6 dòng 7 and 12; UC 4.2, "Lưu và ghi sổ" step 6). It is
 * written once and answered as the first time; what is not the same is never answered as if it were.
 */
describe('Journal entries: a save sent again (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let api: ReturnType<typeof journalApi>;

  const consulting = (over: Partial<IJournalEntryInput> = {}) =>
    entryOf(books, consultingLines(books), over);
  const payment = (over: Partial<IJournalEntryInput> = {}) =>
    entryOf(books, paymentLines(books), { description: 'Trả tiền Minh An', ...over });

  const readSaved = ({ status, data }: IReply, expected: number) => {
    expect(status).toBe(expected);
    return savedJournalEntrySchema.parse(data);
  };
  const create = async (body: object, key?: string) => readSaved(await api.create(body, key), 201);
  const update = async (id: string, body: object) => readSaved(await api.update(id, body), 200);

  const expectRefused = ({ status, body }: IReply, refusal: object) => {
    expect(status).toBe(409);
    expect(mentionsSchema.parse(body)).toMatchObject(refusal);
  };

  const listEntries = async () => {
    const rows = await app.prisma.journalEntry.findMany({
      where: { companyId: books.company.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, version: true, totalAmount: true },
    });
    return rows.map((row) => ({ ...row, totalAmount: row.totalAmount.toNumber() }));
  };

  /** Two saves of one form that overlap: neither finds what the other makes. */
  const sendAtOnce = (first: object, second: object) => {
    const key = randomUUID();
    return runInOrder(
      app,
      (tx) => lockRow(tx, 'accounts', books.accounts.payable.id),
      () => api.create(first, key),
      () => api.create(second, key),
    );
  };

  const readActions = async (id: string) => {
    const lines = await app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.JournalEntry, objectId: id },
      orderBy: { seq: 'asc' },
      select: { action: true },
    });
    return lines.map(({ action }) => action);
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    api = journalApi(app.api, books.accountant);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('a new entry, under the key of its form', () => {
    it('saves another content over the draft made first, at the version its form knows', async () => {
      const key = randomUUID();
      const { entry: made } = await create(consulting(), key);
      const changed = { ...payment(), replacesVersion: 0 };

      expect((await create(changed, key)).entry).toMatchObject({ id: made.id, version: 1 });
      // Its answer never came either: by now that content is there.
      expect((await create(changed, key)).entry).toMatchObject({ id: made.id, version: 1 });

      expect(await listEntries()).toEqual([{ id: made.id, version: 1, totalAmount: 20_000_000 }]);
      expect(await readActions(made.id)).toEqual([EAuditAction.Create, EAuditAction.Update]);
    });

    it('refuses another content that names no version: it may be the older one, come late', async () => {
      const key = randomUUID();
      const { entry: made } = await create({ ...payment(), replacesVersion: 0 }, key);

      expect(await api.create(consulting(), key)).toMatchObject({
        status: 409,
        code: EApiErrorCode.JournalEntryAlreadyMade,
      });

      expect(await listEntries()).toEqual([{ id: made.id, version: 0, totalAmount: 20_000_000 }]);
    });

    it('takes no version without the key it belongs to', async () => {
      expect(await api.create({ ...payment(), replacesVersion: 0 }, '')).toMatchObject({
        status: 400,
        code: EApiErrorCode.ValidationFailed,
      });
      expect(await listEntries()).toEqual([]);
    });

    it('makes one entry of two contents sent at once, and refuses the other', async () => {
      const replies = await sendAtOnce(consulting(), payment());

      const made = replies.flatMap(({ status, data }) =>
        status === 201 ? [savedJournalEntrySchema.parse(data).entry] : [],
      );
      expect(replies).toContainEqual(
        expect.objectContaining({ status: 409, code: EApiErrorCode.JournalEntryAlreadyMade }),
      );
      expect(await listEntries()).toEqual(
        made.map(({ id, totalAmount }) => ({ id, version: 0, totalAmount })),
      );
      expect(made).toHaveLength(1);
    });

    it('keeps the newer of two sent at once, the one that names a version', async () => {
      const [, newer] = await sendAtOnce(consulting(), { ...payment(), replacesVersion: 0 });

      expect(newer.status).toBe(201);
      expect(await listEntries()).toEqual([expect.objectContaining({ totalAmount: 20_000_000 })]);
    });

    it('needs no right to change drafts for that', async () => {
      const clerk = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [
        View,
        Create,
      ]);
      const own = journalApi(app.api, clerk);
      const key = randomUUID();
      const { entry: made } = readSaved(await own.create(consulting(), key), 201);

      expect((await own.update(made.id, { ...payment(), version: 0 })).status).toBe(403);
      const again = await own.create({ ...payment(), replacesVersion: 0 }, key);

      expect(readSaved(again, 201).entry).toMatchObject({ id: made.id, version: 1 });
    });

    it('keeps what the same person changed in another tab (MSG-CHUNG-03)', async () => {
      const key = randomUUID();
      const { entry: made } = await create(consulting(), key);
      await update(made.id, { ...consulting({ description: 'Ở thẻ khác' }), version: 0 });

      expectRefused(
        await api.create({ ...payment(), replacesVersion: 0 }, key),
        await readChangeByCaller(app, made.id),
      );
      expect(await listEntries()).toEqual([{ id: made.id, version: 1, totalAmount: 33_000_000 }]);
    });

    it('keeps what someone else changed, whatever the form holds (MSG-CHUNG-02)', async () => {
      const key = randomUUID();
      const { entry: made } = await create(consulting(), key);
      const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Update,
      ]);
      await journalApi(app.api, other).update(made.id, { ...payment(), version: 0 });
      const refusal = await readChangeByOther(app, made.id, CompanyRole.CHIEF_ACCOUNTANT);

      const send = (body: object, replacesVersion: number) =>
        api.create({ ...body, replacesVersion }, key);
      expectRefused(await send(consulting(), 0), refusal);
      expectRefused(await send(payment(), 0), refusal);
      // Nor over the version they left it at: this route needs no right to change drafts.
      expectRefused(await send(consulting(), 1), refusal);
      expect(await listEntries()).toEqual([{ id: made.id, version: 1, totalAmount: 20_000_000 }]);
    });

    it('leaves the entry alone once it was posted, then cancelled (MSG-CHUNG-03)', async () => {
      const clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Create,
        Post,
        AmendPosted,
      ]);
      const own = journalApi(app.api, clerk);
      const key = randomUUID();
      const send = (body: object) => own.create({ ...body, replacesVersion: 0 }, key);
      const { entry: made } = readSaved(await own.create(consulting(), key), 201);

      expect((await own.post(made.id, 0)).status).toBe(200);
      const posted = await readChangeByCaller(app, made.id);
      expect(posted.mentions[0]).toBe('BT-2027-00001');
      expectRefused(await send(payment()), posted);
      expectRefused(await send({ ...payment(), post: true }), posted);
      const [before] = await listEntries();

      const { token, companyId } = clerk;
      const cancelled = await app.api.post(`/journal-entries/${made.id}/cancel`, {
        token,
        companyId,
        body: { version: before?.version, reason: 'Trùng chứng từ' },
      });
      expect(cancelled.status).toBe(200);
      const refusal = await readChangeByCaller(app, made.id);
      expectRefused(await send(consulting()), refusal);
      expectRefused(await send({ ...consulting(), post: true }), refusal);
      expect(await listEntries()).toEqual([expect.objectContaining({ totalAmount: 33_000_000 })]);
    });

    it('makes the entry anew once the draft was deleted', async () => {
      const key = randomUUID();
      const { entry: made } = await create(consulting(), key);
      expect((await api.remove(made.id, made.version)).status).toBe(204);

      const { entry } = await create({ ...payment(), replacesVersion: 0 }, key);

      expect(await listEntries()).toEqual([{ id: entry.id, version: 0, totalAmount: 20_000_000 }]);
    });

    it('does the same for a copy, which stays one', async () => {
      const { entry: source } = await create(consulting());
      const copy = { copiedFromEntryId: source.id, copyKind: EJournalEntryCopyKind.Duplicate };
      const key = randomUUID();
      const { entry: made } = await create({ ...consulting(), ...copy }, key);

      expect((await create({ ...consulting(), ...copy }, key)).entry).toEqual(made);
      const { entry } = await create({ ...payment(), ...copy, replacesVersion: 0 }, key);

      expect(entry).toMatchObject({ ...copy, id: made.id, version: 1, totalAmount: 20_000_000 });
    });
  });

  describe('"Lưu và ghi sổ"', () => {
    it('answers the second press as the first, with what the posting told', async () => {
      await create({ ...consulting(), post: true });
      const key = randomUUID();
      const press = (expectedDocumentNumber: string) =>
        create({ ...payment({ expectedDocumentNumber }), post: true }, key);

      const first = await press('PKT-2027-00001');
      // The form asks for the next number again meanwhile: nobody took that one.
      const second = await press('PKT-2027-00003');

      expect(first.notices).toEqual([
        {
          code: EJournalNoticeCode.DocumentNumberReassigned,
          params: { expectedNumber: 'PKT-2027-00001', assignedNumber: 'PKT-2027-00002' },
        },
        expect.objectContaining({ code: EJournalNoticeCode.MissingAttachment }),
      ]);
      expect(second).toEqual(first);
      expect(await readActions(first.entry.id)).toEqual([EAuditAction.Create, EAuditAction.Post]);
    });

    it('posts what the first press only saved', async () => {
      const key = randomUUID();
      const { entry: made } = await create(payment(), key);

      const { entry, postResult } = await create({ ...payment(), post: true }, key);

      expect(postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(entry).toMatchObject({ id: made.id, status: EJournalEntryStatus.Posted });
      expect(await readActions(made.id)).toEqual([EAuditAction.Create, EAuditAction.Post]);
    });

    it('says again why the draft it saved cannot be posted', async () => {
      const key = randomUUID();
      const unpaid = {
        ...entryOf(books, [
          lineOf(books.accounts.expense, { debit: 5_000_000 }),
          lineOf(books.accounts.payable, { credit: 5_000_000 }),
        ]),
        post: true,
      };

      const first = await create(unpaid, key);

      expect(first.issues).toEqual([
        expect.objectContaining({ code: EJournalIssueCode.LinePartyRequired }),
      ]);
      expect(first.postResult).toMatchObject({
        posted: false,
        code: EApiErrorCode.JournalEntryPostBlocked,
      });
      expect(await create(unpaid, key)).toEqual(first);
    });

    it('posts for one tab what another has just saved', async () => {
      const { entry: draft } = await create(consulting());
      const body = { ...payment(), version: draft.version };
      await update(draft.id, body);

      const { entry, postResult } = await update(draft.id, { ...body, post: true });

      expect(postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(entry).toMatchObject({
        status: EJournalEntryStatus.Posted,
        entryNumber: 'BT-2027-00001',
        totalAmount: 20_000_000,
      });
      expect(await readActions(draft.id)).toEqual([
        EAuditAction.Create,
        EAuditAction.Update,
        EAuditAction.Post,
      ]);
    });

    it.each<[string, () => Promise<() => Promise<IReply>>]>([
      [
        'a new entry',
        () => {
          const key = randomUUID();
          return Promise.resolve(() => api.create({ ...payment(), post: true }, key));
        },
      ],
      [
        'a draft',
        async () => {
          const { entry: draft } = await create(consulting());
          return () => api.update(draft.id, { ...payment(), version: draft.version, post: true });
        },
      ],
    ])('posts %s once for two presses at once, and says so to both', async (_what, prepare) => {
      const press = await prepare();
      const letGo = await holdBooks(app, books.company.id);
      const sending = Promise.all([press(), press()]);
      // Both have saved, or found it saved, and wait to post it.
      await waitForBlocked(app, 2);
      await letGo();

      const [first, second] = (await sending).map(({ data }) =>
        savedJournalEntrySchema.parse(data),
      );

      expect(first?.postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(first?.notices).toEqual([
        expect.objectContaining({ code: EJournalNoticeCode.MissingAttachment }),
      ]);
      expect(second).toEqual(first);
      expect(await listEntries()).toHaveLength(1);
      const actions = await readActions(first?.entry.id ?? '');
      expect(actions.filter((action) => action === EAuditAction.Post)).toHaveLength(1);
    });
  });

  describe('"Ghi sổ" on the page of a draft', () => {
    const readPosted = ({ status, data }: IReply) => {
      expect(status).toBe(200);
      return postedJournalEntrySchema.parse(data);
    };

    /** A draft posted by someone who may correct it on the books too. */
    const postOwn = async () => {
      const clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Create,
        Post,
        AmendPosted,
      ]);
      const own = journalApi(app.api, clerk);
      const { entry: draft } = readSaved(await own.create(payment()), 201);
      const { entry } = readPosted(await own.post(draft.id, draft.version));
      return { own, corrections: correctionsApi(app.api, clerk), draft, entry };
    };

    it('answers the second press as the first, with what the posting told', async () => {
      const { entry: draft } = await create(payment({ expectedDocumentNumber: 'PKT-2027-00001' }));
      // Another entry takes that number before it.
      await create({ ...consulting(), post: true });

      const first = readPosted(await api.post(draft.id, draft.version));
      const second = readPosted(await api.post(draft.id, draft.version));

      expect(first.notices).toEqual([
        {
          code: EJournalNoticeCode.DocumentNumberReassigned,
          params: { expectedNumber: 'PKT-2027-00001', assignedNumber: 'PKT-2027-00002' },
        },
        expect.objectContaining({ code: EJournalNoticeCode.MissingAttachment }),
      ]);
      expect(second).toEqual(first);
      expect(await readActions(draft.id)).toEqual([EAuditAction.Create, EAuditAction.Post]);
    });

    it('posts once for two presses at once, and says so to both', async () => {
      const { entry: draft } = await create(payment());
      // The books of a company that wrote nothing yet have no row to hold.
      await create({ ...consulting(), post: true });
      const letGo = await holdBooks(app, books.company.id);
      const sending = Promise.all([
        api.post(draft.id, draft.version),
        api.post(draft.id, draft.version),
      ]);
      await waitForBlocked(app, 2);
      await letGo();

      const [first, second] = (await sending).map(readPosted);

      expect(first?.entry).toMatchObject({ entryNumber: 'BT-2027-00002' });
      expect(second).toEqual(first);
      expect(await readActions(draft.id)).toEqual([EAuditAction.Create, EAuditAction.Post]);
    });

    it('is another press once the entry was cancelled on the books (UC 4.4 8b)', async () => {
      const { own, corrections, draft, entry } = await postOwn();
      const { version } = entry;
      const cancelling = await corrections.cancel(entry.id, { version, reason: 'Trùng chứng từ' });
      expect(cancelling.status).toBe(200);

      const { status, body } = await own.post(draft.id, draft.version);

      expect(status).toBe(409);
      expect(mentionsSchema.parse(body)).toMatchObject({
        code: EApiErrorCode.JournalEntryNotDraft,
        mentions: [EJournalEntryStatus.Cancelled, 'BT-2027-00001'],
      });
    });

    it('is another press once the entry was amended, whichever of the two the page read', async () => {
      const { own, corrections, draft, entry } = await postOwn();
      const read = journalEntryDetailSchema.parse((await own.read(entry.id)).data);
      const amending = await corrections.amend(entry.id, {
        version: entry.version,
        reason: 'Sửa diễn giải',
        entry: sentBack(read, { description: 'Trả tiền Minh An đợt 1' }),
      });
      expect(amending.status).toBe(200);

      const replies = [
        await own.post(entry.id, draft.version),
        await own.post(entry.id, entry.version),
      ];

      for (const { status, body } of replies) {
        expect(status).toBe(409);
        expect(mentionsSchema.parse(body)).toMatchObject({
          code: EApiErrorCode.JournalEntryNotDraft,
          mentions: [EJournalEntryStatus.Posted, 'BT-2027-00001'],
        });
      }
    });

    it('posts nothing over what someone changed since, and says who (MSG-CHUNG-02, 03)', async () => {
      const { entry: draft } = await create(consulting());
      const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Update,
      ]);

      await update(draft.id, { ...payment(), version: 0 });
      expectRefused(await api.post(draft.id, 0), await readChangeByCaller(app, draft.id));

      const saving = journalApi(app.api, other).update(draft.id, { ...consulting(), version: 1 });
      expect((await saving).status).toBe(200);
      expectRefused(
        await api.post(draft.id, 1),
        await readChangeByOther(app, draft.id, CompanyRole.CHIEF_ACCOUNTANT),
      );
      expect(await readActions(draft.id)).not.toContain(EAuditAction.Post);
    });

    it('says who deleted the draft (MSG-CHUNG-10)', async () => {
      const { entry: draft } = await create(consulting());
      const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Delete,
      ]);
      const deleting = await journalApi(app.api, other).remove(draft.id, draft.version);
      expect(deleting.status).toBe(204);
      const { name } = await app.prisma.user.findUniqueOrThrow({ where: { id: other.userId } });

      const { status, body } = await api.post(draft.id, draft.version);

      expect(status).toBe(409);
      const { code, mentions } = mentionsSchema.parse(body);
      expect(code).toBe(EApiErrorCode.JournalEntryRemoved);
      expect(mentions.slice(0, 2)).toEqual([name, CompanyRole.CHIEF_ACCOUNTANT]);
    });
  });

  it('tells of the number that changed again once a reversal of the entry was cancelled', async () => {
    const clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Post,
      AmendPosted,
    ]);
    await create({ ...consulting(), post: true });
    const key = randomUUID();
    const body = { ...payment({ expectedDocumentNumber: 'PKT-2027-00001' }), post: true };
    const press = async () => readSaved(await journalApi(app.api, clerk).create(body, key), 201);
    const { entry, notices } = await press();
    expect(notices).toContainEqual(
      expect.objectContaining({ code: EJournalNoticeCode.DocumentNumberReassigned }),
    );

    const corrections = correctionsApi(app.api, clerk);
    const basis = await storeEvidence(app, books.company.id, clerk.userId);
    const reversing = await corrections.reverse(entry.id, reversalOf(entry, basis.id));
    expect(reversing.status).toBe(201);
    const { id, version } = reversedSchema.parse(reversing.data).entry;
    const cancelling = await corrections.cancel(id, { version, reason: 'Đảo nhầm bút toán' });
    expect(cancelling.status).toBe(200);

    expect((await press()).notices).toEqual(notices);
  });

  it('takes an indicator chosen by hand for a part of the save, but not once it is posted', async () => {
    const { otherPayments } = catalogues;
    const { entry: draft } = await create(payment());
    const chosenOn = (groupNo: number) => ({
      ...payment({
        cashFlowOverrides: [
          { lineNo: 2, groupNo, contraAccountText: '331', indicatorId: otherPayments.id },
        ],
      }),
      version: 0,
    });
    await update(draft.id, chosenOn(1));
    expect((await update(draft.id, chosenOn(1))).entry.version).toBe(1);
    // The number its cash line had on the form, which other lines have since taken away.
    expect((await update(draft.id, chosenOn(3))).entry.version).toBe(1);

    // Another tab, which knows nothing of the choice, would take it away.
    expectRefused(
      await api.update(draft.id, { ...payment(), version: 0 }),
      await readChangeByCaller(app, draft.id),
    );

    const press = () => update(draft.id, { ...payment(), version: 1, post: true });
    const { entry } = await press();
    const [line] = entry.cashFlowLines;
    expect(line?.indicator?.id).toBe(catalogues.supplierPayments.id);
    // "Sửa chỉ tiêu" on the books (UC 4.14) is no part of the save.
    const { token, companyId } = books.accountant;
    const patched = await app.api.patch(`/cash-flow-lines/${line?.id}`, {
      token,
      companyId,
      body: {
        classification: ECashFlowClassification.Classified,
        indicatorId: otherPayments.id,
        version: line?.version,
        reason: null,
      },
    });
    expect(patched.status).toBe(200);
    expect((await press()).postResult).toEqual({ posted: true, code: null, issues: [] });
  });
});
