import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EBooksVersion,
  ECompanyRole,
  EMisaEntryLabel,
  EMisaEntryState,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
  IMisaClosingEntry,
  IMisaOpenEntry,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { allow, createCompany } from './support/actors';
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
  openJournalBooks,
  paymentLines,
  registerClerk,
} from './support/journal-books';
import { generalJournalLineSchema } from './support/journal-read-schemas';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { closingOf, misaClosingApi, misaClosingResultSchema } from './support/misa-closings';
import {
  editOf,
  misaEntryDetailSchema,
  misaVersionApi,
  originalApi,
  readOf,
} from './support/misa-version';
import { runInOrder } from './support/overlap';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Post, AmendPosted, Export } = EPermissionAction;
const { Fin02 } = EAuditModule;
const { Edited, LeftOpen, OriginalChanged } = EMisaEntryLabel;
const { Open, Closed } = EMisaEntryState;

const DEPUTY_NAME = 'Lê Thị Phó';

/** FIN-13 UC 4.19 (TASK-1304): "Chốt version MISA" of a period, the step before its export. */
describe('Closing a period in the MISA version (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  /** Two people who may close: the one with the list open, the one who gets there first. */
  let chief: IClerk;
  let deputy: IClerk;
  let january: string;

  const closing = (clerk: IClerk = chief) => misaClosingApi(app, clerk);
  const original = (clerk: IClerk = chief) => originalApi(app, clerk);

  const post = async (
    lines: IJournalEntryLineInput[] = consultingLines(books),
    over: object = {},
  ): Promise<IJournalEntry> => {
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, over),
      post: true,
    });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const readDetail = async (id: string) =>
    misaEntryDetailSchema.parse((await misaVersionApi(app, chief).read(id)).data);

  const edit = async (
    id: string,
    over: Parameters<typeof editOf>[1],
    clerk: IClerk = chief,
  ): Promise<void> => {
    const body = editOf(await readDetail(id), over);
    expect((await misaVersionApi(app, clerk).edit(id, body)).status).toBe(200);
  };

  /** How each entry stands in the version, as its page says. */
  const standingsOf = (entries: readonly IJournalEntry[]) =>
    Promise.all(entries.map(async ({ id }) => (await readDetail(id)).standing));

  const readRows = () =>
    app.prisma.misaVersionEntry.findMany({ orderBy: { journalEntryId: 'asc' } });

  /** A refusal of a closing that wrote nothing. */
  const expectRefused = async (
    entries: IMisaClosingEntry[],
    expected: [number, string],
    clerk: IClerk = chief,
  ): Promise<IReply> => {
    const before = await readRows();
    const reply = await closing(clerk).close({ periodId: january, entries });
    expect([reply.status, reply.code]).toEqual(expected);
    expect(await readRows()).toEqual(before);
    return reply;
  };

  /** The refusal names the entry, the deputy, their role, and when they got there first. */
  const expectChangedByDeputy = async (
    list: readonly IMisaOpenEntry[],
    { entryNumber }: IJournalEntry,
  ): Promise<void> => {
    const reply = await expectRefused(closingOf(list), [409, EApiErrorCode.MisaEntryChanged]);
    const { mentions } = mentionsSchema.parse(reply.body);
    expect(mentions).toEqual([
      entryNumber,
      DEPUTY_NAME,
      ECompanyRole.ChiefAccountant,
      expect.any(String),
    ]);
    expect(Number.isNaN(Date.parse(mentions[3] ?? ''))).toBe(false);
  };

  const auditLines = () =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.MisaVersion },
      select: {
        action: true,
        module: true,
        objectId: true,
        companyId: true,
        actorId: true,
        after: true,
      },
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    january = books.january.id;
    const cells = [View, Create, Update, Post, AmendPosted];
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, cells);
    deputy = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, cells);
    await app.prisma.user.update({ where: { id: deputy.userId }, data: { name: DEPUTY_NAME } });
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin02, View],
      [Fin02, Export],
    ]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('the list of a period', () => {
    it('holds its open entries in the order of the books, with what the version has of them', async () => {
      const late = await post(consultingLines(books), { postingDate: '2027-01-31' });
      const early = await post(paymentLines(books), { description: 'Trả tiền Minh An' });
      await original().cancel((await post()).id);
      await post(consultingLines(books), { postingDate: '2027-02-03' });
      await journalApi(app.api, chief).create(entryOf(books, consultingLines(books)));
      await edit(late.id, { postingDate: '2027-01-05', description: 'Theo MISA' });

      expect(await closing().readOpen(january)).toEqual([
        {
          id: late.id,
          version: 1,
          originalChanges: 0,
          entryNumber: late.entryNumber,
          postingDate: '2027-01-05',
          description: 'Theo MISA',
          totalAmount: 33_000_000,
          standing: { state: Open, labels: [Edited] },
        },
        {
          id: early.id,
          version: 0,
          originalChanges: 0,
          entryNumber: early.entryNumber,
          postingDate: '2027-01-12',
          description: 'Trả tiền Minh An',
          totalAmount: 20_000_000,
          standing: { state: Open, labels: [] },
        },
      ]);
    });

    it('is empty for a period with nothing open (P3-T02-S2)', async () => {
      await post();
      await closing().closePeriod(january);

      expect(await closing().readOpen(january)).toEqual([]);
      expect(await closing().readOpen(books.february.id)).toEqual([]);
      await expectRefused([], [422, EApiErrorCode.MisaClosingNothingToClose]);
    });
  });

  describe('"Chốt version MISA"', () => {
    it('closes 48 of 50 entries in one go and leaves two, in a locked period too (P3-T02-S1)', async () => {
      const entries: IJournalEntry[] = [];
      for (let count = 0; count < 50; count += 1) {
        entries.push(await post());
      }
      await app.prisma.accountingPeriod.update({
        where: { id: january },
        data: { status: 'LOCKED' },
      });
      const left = [entries[7], entries[31]].flatMap((entry) => entry ?? []);
      const leftIds = left.map(({ id }) => id);
      const books48 = await app.prisma.journalEntry.findMany({ orderBy: { id: 'asc' } });
      const startedAt = Date.now();

      expect(await closing().closePeriod(january, leftIds)).toEqual({
        periodId: january,
        closedCount: 48,
        leftOpenCount: 2,
      });

      expect(await standingsOf(left)).toEqual([
        { state: Open, labels: [LeftOpen] },
        { state: Open, labels: [LeftOpen] },
      ]);
      const reply = await app.api.get(
        `/general-journal?periodId=${january}&version=${EBooksVersion.Misa}&misaState=${Closed}`,
        { token: chief.token, companyId: chief.companyId },
      );
      const lines = generalJournalLineSchema.array().parse(reply.data);
      expect(new Set(lines.map(({ entryId }) => entryId)).has(leftIds[0] ?? '')).toBe(false);
      const closed = await app.prisma.misaVersionEntry.findMany({ where: { isClosed: true } });
      expect(closed).toHaveLength(48);
      // Who, and a moment that is the one of the closing in any time zone of the database.
      expect(new Set(closed.map(({ closedById }) => closedById))).toEqual(new Set([chief.userId]));
      closed.forEach(({ closedAt }) => {
        expect(closedAt?.getTime()).toBeGreaterThanOrEqual(startedAt);
        expect(closedAt?.getTime()).toBeLessThanOrEqual(Date.now());
      });
      // The original books do not move, nor does what says when someone last changed an entry.
      expect(await app.prisma.journalEntry.findMany({ orderBy: { id: 'asc' } })).toEqual(books48);
      expect(await auditLines()).toEqual([
        {
          action: EAuditAction.Update,
          module: EAuditModule.Fin13,
          objectId: january,
          companyId: books.company.id,
          actorId: chief.userId,
          after: {
            closedEntries: entries
              .filter(({ id }) => !leftIds.includes(id))
              .map(({ entryNumber }) => entryNumber),
            leftOpenEntries: left.map(({ entryNumber }) => entryNumber),
          },
        },
      ]);
      // The next time only the two are on the list, and nothing says to leave them again.
      expect((await closing().readOpen(january)).map(({ id }) => id)).toEqual(leftIds);
      await closing().closePeriod(january);
      expect(await standingsOf(left)).toEqual([
        { state: Closed, labels: [] },
        { state: Closed, labels: [] },
      ]);
    });

    it('closes an edited entry with its label, until either of its contents changes', async () => {
      const [edited, amended, untouched] = [await post(), await post(), await post()];
      await edit(edited.id, { description: 'Theo MISA' });
      await closing().closePeriod(january);
      expect(await standingsOf([edited, amended, untouched])).toEqual([
        { state: Closed, labels: [Edited] },
        { state: Closed, labels: [] },
        { state: Closed, labels: [] },
      ]);

      await edit(edited.id, { description: 'Theo MISA, lần hai' });
      await original().amend(amended.id, { description: 'Chi phí tư vấn đợt 2' });

      expect(await standingsOf([edited, amended, untouched])).toEqual([
        { state: Open, labels: [Edited] },
        { state: Open, labels: [] },
        { state: Closed, labels: [] },
      ]);
      expect((await closing().readOpen(january)).map(({ id }) => id)).toEqual([
        edited.id,
        amended.id,
      ]);
      // One closed before its original changed may be left open the next time.
      expect(await closing().closePeriod(january, [amended.id])).toMatchObject({
        closedCount: 1,
        leftOpenCount: 1,
      });
      expect(await standingsOf([edited, amended])).toEqual([
        { state: Closed, labels: [Edited] },
        { state: Open, labels: [LeftOpen] },
      ]);
    });

    it('leaves open, without the label, an entry posted after the list was read', async () => {
      await post();
      const list = await closing().readOpen(january);
      const later = await post();

      const reply = await closing().close({ periodId: january, entries: closingOf(list) });

      expect(misaClosingResultSchema.parse(reply.data)).toMatchObject({ closedCount: 1 });
      expect(await standingsOf([later])).toEqual([{ state: Open, labels: [] }]);
    });

    it('3a: refuses a list with every entry left open', async () => {
      const entry = await post();
      const list = await closing().readOpen(january);

      await expectRefused(closingOf(list, [entry.id]), [
        422,
        EApiErrorCode.MisaClosingNothingToClose,
      ]);
      expect(await standingsOf([entry])).toEqual([{ state: Open, labels: [] }]);
      expect(await auditLines()).toEqual([]);
    });

    it('3b: only leaves open an entry whose original changed after it was edited', async () => {
      const [changed, other] = [await post(), await post()];
      await edit(changed.id, { description: 'Theo MISA' });
      await original().amend(changed.id, { description: 'Chi phí tư vấn đợt 2' });
      const list = await closing().readOpen(january);
      expect(list.map(({ standing }) => standing)).toEqual([
        { state: Open, labels: [Edited, OriginalChanged] },
        { state: Open, labels: [] },
      ]);

      const reply = await expectRefused(closingOf(list), [409, EApiErrorCode.MisaEntryNeedsReview]);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual([changed.entryNumber]);

      await closing().closePeriod(january, [changed.id]);
      expect(await standingsOf([changed, other])).toEqual([
        { state: Open, labels: [Edited, LeftOpen, OriginalChanged] },
        { state: Closed, labels: [] },
      ]);
      // Kept over its original (UC 4.20), it still waits for a closing.
      const { status } = await misaVersionApi(app, chief).keep(
        changed.id,
        readOf(await readDetail(changed.id)),
      );
      expect(status).toBe(200);
      expect(await closing().closePeriod(january)).toMatchObject({ closedCount: 1 });
      expect(await standingsOf([changed])).toEqual([{ state: Closed, labels: [Edited] }]);
    });
  });

  describe('4a: an entry of the list changed since it was read', () => {
    it.each([
      [
        'edited in the version',
        (entry: IJournalEntry) => edit(entry.id, { description: 'Theo MISA' }, deputy),
      ],
      [
        'amended in the original books',
        (entry: IJournalEntry) => original(deputy).amend(entry.id, { description: 'Đợt 2' }),
      ],
      ['cancelled', (entry: IJournalEntry) => original(deputy).cancel(entry.id)],
    ])('refuses the whole list for one %s by someone else, and says who', async (_case, change) => {
      const [kept, changed] = [await post(), await post()];
      const list = await closing().readOpen(january);
      await change(changed);

      await expectChangedByDeputy(list, changed);

      expect(await standingsOf([kept])).toEqual([{ state: Open, labels: [] }]);
      // Also when it is to be left open: the label would tell of another content than was read.
      await expectRefused(closingOf(list, [changed.id]), [409, EApiErrorCode.MisaEntryChanged]);
    });

    it('says so when the person who closes changed it themselves, in another tab', async () => {
      const entry = await post();
      const list = await closing().readOpen(january);
      await edit(entry.id, { description: 'Theo MISA' });

      const reply = await expectRefused(closingOf(list), [
        409,
        EApiErrorCode.MisaEntryChangedByYou,
      ]);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual([
        entry.entryNumber,
        expect.any(String),
      ]);
    });

    it('tells an entry someone closed meanwhile from one that changed', async () => {
      await post();
      const list = await closing().readOpen(january);
      await closing(deputy).closePeriod(january);

      await expectRefused(closingOf(list), [409, EApiErrorCode.MisaEntryHandled]);
    });

    it('says so when the person who closes closed it themselves, leaving another one open', async () => {
      const [first, second] = [await post(), await post()];
      const list = await closing().readOpen(january);
      await closing().closePeriod(january, [second.id]);

      const reply = await expectRefused(closingOf(list), [
        409,
        EApiErrorCode.MisaEntryChangedByYou,
      ]);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual([
        first.entryNumber,
        expect.any(String),
      ]);
    });

    it('answers the same closing sent again by the same person as the first time, once done', async () => {
      const [closed, left] = [await post(), await post()];
      const body = {
        periodId: january,
        entries: closingOf(await closing().readOpen(january), [left.id]),
      };
      const first = await closing().close(body);
      const rows = await readRows();

      const again = await closing().close(body);

      expect([again.status, again.data]).toEqual([200, first.data]);
      expect(misaClosingResultSchema.parse(again.data)).toEqual({
        periodId: january,
        closedCount: 1,
        leftOpenCount: 1,
      });
      expect(await readRows()).toEqual(rows);
      expect(await auditLines()).toHaveLength(1);
      expect(await standingsOf([closed, left])).toEqual([
        { state: Closed, labels: [] },
        { state: Open, labels: [LeftOpen] },
      ]);
    });

    it('lets one of two closings sent at once through', async () => {
      const entry = await post();
      const entries = closingOf(await closing().readOpen(january));

      const replies = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT 1 FROM "journal_entries" WHERE "id" = ${entry.id} FOR UPDATE`,
        () => closing().close({ periodId: january, entries }),
        () => closing(deputy).close({ periodId: january, entries }),
      );

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [200, undefined],
        [409, EApiErrorCode.MisaEntryHandled],
      ]);
      expect((await auditLines()).map(({ actorId }) => actorId)).toEqual([chief.userId]);
    });

    it('waits for an edit under way, and does not close what it changed', async () => {
      const entry = await post();
      const list = await closing().readOpen(january);
      const body = editOf(await readDetail(entry.id), { description: 'Theo MISA' });

      const [edited, closed] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT 1 FROM "journal_entries" WHERE "id" = ${entry.id} FOR UPDATE`,
        () => misaVersionApi(app, deputy).edit(entry.id, body),
        () => closing().close({ periodId: january, entries: closingOf(list) }),
      );

      expect(edited.status).toBe(200);
      expect([closed.status, closed.code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
      expect(await standingsOf([entry])).toEqual([{ state: Open, labels: [Edited] }]);
    });
  });

  describe('a body no dialog sends', () => {
    it('is refused: an entry twice, unknown, a draft, or of another period or company', async () => {
      const entry = await post();
      const february = await post(consultingLines(books), { postingDate: '2027-02-03' });
      const draft = savedJournalEntrySchema.parse(
        (await journalApi(app.api, chief).create(entryOf(books, consultingLines(books)))).data,
      ).entry;
      const [first] = closingOf(await closing().readOpen(january));
      const own = { version: 0, originalChanges: 0, isLeftOpen: false };
      const invalid: [number, string] = [400, EApiErrorCode.ValidationFailed];
      if (first === undefined) throw new Error('the list is empty');

      await expectRefused([first, first], invalid);
      await expectRefused([first, { ...own, id: randomUUID() }], invalid);
      await expectRefused([first, { ...own, id: draft.id }], invalid);
      await expectRefused([first, { ...own, id: february.id }], invalid);

      const stranger = await registerClerk(
        app,
        await createCompany(app),
        CompanyRole.CHIEF_ACCOUNTANT,
        [View],
      );
      await expectRefused([first], invalid, stranger);
      expect((await closing(stranger).listOpen(january)).status).toBe(400);
      expect((await closing().listOpen('january')).status).toBe(400);
      expect(await standingsOf([entry])).toEqual([{ state: Open, labels: [] }]);
    });

    it('may be as large as the list of a busy period', async () => {
      // More than the 100 KB other bodies may have: read, then refused for its unknown entries.
      const entries = Array.from({ length: 2_000 }, () => ({
        id: randomUUID(),
        version: 0,
        originalChanges: 0,
        isLeftOpen: false,
      }));

      await expectRefused(entries, [400, EApiErrorCode.ValidationFailed]);
    });
  });

  describe('who may close', () => {
    const tryBoth = async (clerk: IClerk, entries: IMisaClosingEntry[]) => {
      const list = await closing(clerk).listOpen(january);
      const close = await closing(clerk).close({ periodId: january, entries });
      return [
        [list.status, list.code],
        [close.status, close.code],
      ];
    };
    const refused = [403, EApiErrorCode.PermissionDenied];

    it('asks for "Xuất dữ liệu" of FIN-02 and a role that sees pay, and logs the refusal', async () => {
      await post();
      const entries = closingOf(await closing().readOpen(january));
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      await allow(app, CompanyRole.REPORT_VIEWER, [
        [Fin02, View],
        [Fin02, Export],
      ]);

      // The accountant of the books holds the cells of FIN-13 only.
      expect(await tryBoth(books.accountant, entries)).toEqual([refused, refused]);
      expect(await tryBoth(viewer, entries)).toEqual([refused, refused]);
      const refusals = await app.prisma.auditLog.count({
        where: {
          actorId: { in: [books.accountant.userId, viewer.userId] },
          action: EAuditAction.Rejected,
        },
      });
      expect(refusals).toBe(4);

      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin02, View],
        [Fin02, Export],
      ]);
      expect(await closing(books.accountant).closePeriod(january)).toMatchObject({
        closedCount: 1,
      });
    });

    it('closes nothing at a company that is not active', async () => {
      await post();
      const entries = closingOf(await closing().readOpen(january));
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: 'INACTIVE' },
      });

      await expectRefused(entries, [403, EApiErrorCode.CompanyInactive]);
    });
  });
});
