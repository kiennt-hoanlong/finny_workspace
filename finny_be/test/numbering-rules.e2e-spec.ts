import {
  EDocumentNumberSource,
  EApiErrorCode,
  EAuditModule,
  EAuditObjectType,
  ENumberingChoiceStatus,
  ENumberingRowFilter,
  ENumberResetCycle,
  EPermissionAction,
  INumberingRuleInput,
} from '@finny/shared';
import { CompanyRole, FiscalYear } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { allow, createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { mentionsSchema } from './support/schemas';

const { Fin02 } = EAuditModule;
const { View, Update, Delete } = EPermissionAction;

const ruleViewSchema = z.strictObject({
  id: z.string().nullable(),
  prefix: z.string(),
  pattern: z.string(),
  seqLength: z.number(),
  resetCycle: z.enum(ENumberResetCycle),
  startNumber: z.number(),
  effectiveFrom: z.string().nullable(),
  effectiveTo: z.string().nullable(),
  choiceStatus: z.enum(ENumberingChoiceStatus),
  isLocked: z.boolean(),
  sampleNumber: z.string(),
});

const rowSchema = z.strictObject({
  voucherType: z.strictObject({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  rules: z.array(ruleViewSchema),
  lastIssuedNumber: z.string().nullable(),
  lastIssued: z.number().nullable(),
});

const screenSchema = z.strictObject({
  rows: z.array(rowSchema),
  suggestedTypeCount: z.number(),
});

type TRow = z.infer<typeof rowSchema>;

/**
 * FIN-02 UC 4.17 against the real database: the rules a company sets, the numbers FIN-13 gives by
 * them, the lock of a rule (a suggestion included) and the writes that race a posting (E28, E29).
 * The days chosen are after 21/12/2026, the day the story was written.
 */
describe('Numbering rules (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  /** Holds View, Update and Delete of FIN-02 at the company of the books. */
  let chief: ICompanyActor;

  const asChief = () => ({ token: chief.accessToken, companyId: chief.companyId });

  const screen = async (filter?: ENumberingRowFilter) => {
    const reply = await app.api.get(
      `/numbering-rules${filter === undefined ? '' : `?filter=${filter}`}`,
      asChief(),
    );
    expect(reply.status).toBe(200);
    return screenSchema.parse(reply.data);
  };

  const rowOf = async (voucherTypeId: string | null): Promise<TRow | undefined> =>
    (await screen()).rows.find((row) => (row.voucherType?.id ?? null) === voucherTypeId);

  const ruleInput = (over: Partial<INumberingRuleInput> = {}): INumberingRuleInput => ({
    voucherTypeId: books.voucherType.id,
    prefix: 'PKT',
    pattern: '{PREFIX}-{YYYY}-{SEQ}',
    seqLength: 5,
    resetCycle: ENumberResetCycle.Yearly,
    startNumber: 1,
    effectiveFrom: '2027-01-01',
    ...over,
  });

  const setup = (body: INumberingRuleInput): Promise<IReply> =>
    app.api.put('/numbering-rules/setup', { ...asChief(), body });

  const changeFromDate = (body: INumberingRuleInput): Promise<IReply> =>
    app.api.post('/numbering-rules/change-from-date', { ...asChief(), body });

  const checkChangeFromDate = (body: INumberingRuleInput): Promise<IReply> =>
    app.api.post('/numbering-rules/change-from-date?checkOnly=true', { ...asChief(), body });

  const removeRule = (id: string): Promise<IReply> =>
    app.api.delete(`/numbering-rules/${id}`, asChief());

  /** Posts an entry of the voucher type of the books, dated `day`; answers its two numbers. */
  const post = async (day: string) => {
    const reply = await journalApi(app.api, books.accountant).create({
      ...entryOf(books, consultingLines(books), { postingDate: day, documentDate: day }),
      post: true,
    });
    expect(reply.status).toBe(201);
    const { entry } = savedJournalEntrySchema.parse(reply.data);
    return { documentNumber: entry.documentNumber, entryNumber: entry.entryNumber };
  };

  const openPeriod = (year: FiscalYear, number: number, startDate: string, endDate: string) =>
    app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId: year.id,
        number,
        startDate: toDateColumn(startDate),
        endDate: toDateColumn(endDate),
      },
    });

  /** December 2027, and the fiscal year 2028 with its January. */
  const openTurnOfYear = async (): Promise<void> => {
    await openPeriod(books.year, 12, '2027-12-01', '2027-12-31');
    const next = await app.prisma.fiscalYear.create({
      data: {
        companyId: books.company.id,
        year: 2028,
        startDate: toDateColumn('2028-01-01'),
        endDate: toDateColumn('2028-12-31'),
      },
    });
    await openPeriod(next, 1, '2028-01-01', '2028-01-31');
  };

  const expectRefusal = (reply: IReply, status: number, code: EApiErrorCode) => {
    expect({ status: reply.status, code: reply.code }).toEqual({ status, code });
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allow(app, CompanyRole.MANAGER, [
      [Fin02, View],
      [Fin02, Update],
      [Fin02, Delete],
    ]);
    chief = await registerAt(app, books.company, [CompanyRole.MANAGER]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('the screen (bước 1, 1a)', () => {
    it('H20, H35: shows the suggestion of each type, the entry numbers last, and the types to set up', async () => {
      const before = await screen();
      expect(before.rows.at(-1)?.voucherType).toBeNull();
      expect(before.rows.at(-1)?.rules).toEqual([
        expect.objectContaining({
          id: null,
          prefix: 'BT',
          choiceStatus: ENumberingChoiceStatus.Suggested,
          isLocked: false,
          sampleNumber: 'BT-2027-00001',
        }),
      ]);
      expect((await rowOf(books.voucherType.id))?.rules).toEqual([
        expect.objectContaining({
          id: null,
          sampleNumber: 'PKT-2027-00001',
          isLocked: false,
        }),
      ]);
      expect(before.suggestedTypeCount).toBeGreaterThanOrEqual(1);
      const names = before.rows.flatMap((row) => (row.voucherType ? [row.voucherType.name] : []));
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'vi')));
    });

    const typesOnSuggestion = async () => (await screen()).suggestedTypeCount;

    it('E53, E54: a type leaves the reminder when its suggestion gives a number, the others stay', async () => {
      const before = await typesOnSuggestion();
      expect(before).toBeGreaterThanOrEqual(1);

      await post('2027-01-12');

      expect(await typesOnSuggestion()).toBe(before - 1);
    });

    it('H21, E55: entries caught up keep the reminder, and the types can still be set up', async () => {
      const before = await typesOnSuggestion();
      const year = await app.prisma.fiscalYear.create({
        data: {
          companyId: books.company.id,
          year: 2025,
          startDate: toDateColumn('2025-01-01'),
          endDate: toDateColumn('2025-12-31'),
        },
      });
      await openPeriod(year, 9, '2025-09-01', '2025-09-30');
      const caughtUp = await journalApi(app.api, books.accountant).create({
        ...entryOf(books, consultingLines(books), {
          postingDate: '2025-09-12',
          documentDate: '2025-09-12',
          documentNumberSource: EDocumentNumberSource.Manual,
          documentNumber: 'PKT-GOC-0012',
        }),
        post: true,
      });
      expect(savedJournalEntrySchema.parse(caughtUp.data).entry.entryNumber).toBe('BT-2025-00001');

      expect(await typesOnSuggestion()).toBe(before);

      expect((await setup(ruleInput())).status).toBeLessThan(300);
      expect(await typesOnSuggestion()).toBe(before - 1);
    });

    it('E52: no type left on a suggestion that may still change, nothing to remind of', async () => {
      const others = await app.prisma.voucherType.findMany({
        where: { id: { not: books.voucherType.id }, status: 'ACTIVE' },
        select: { id: true },
      });
      const setOthers = (status: 'ACTIVE' | 'INACTIVE') =>
        app.prisma.voucherType.updateMany({
          where: { id: { in: others.map(({ id }) => id) } },
          data: { status },
        });
      await setOthers('INACTIVE');
      try {
        expect(await typesOnSuggestion()).toBe(1);
        await post('2027-01-12');
        expect(await typesOnSuggestion()).toBe(0);
      } finally {
        await setOthers('ACTIVE');
      }
    });

    it('H27, E23: locks the suggestion that gave a number, which the locked filter then shows', async () => {
      const lockedBefore = await screen(ENumberingRowFilter.Locked);
      expect(lockedBefore.rows.some((row) => row.voucherType?.id === books.voucherType.id)).toBe(
        false,
      );

      expect(await post('2027-01-05')).toEqual({
        documentNumber: 'PKT-2027-00001',
        entryNumber: 'BT-2027-00001',
      });

      expect((await rowOf(books.voucherType.id))?.rules).toEqual([
        expect.objectContaining({
          id: null,
          choiceStatus: ENumberingChoiceStatus.Suggested,
          isLocked: true,
        }),
      ]);
      const locked = await screen(ENumberingRowFilter.Locked);
      expect(locked.rows.map((row) => row.voucherType?.id ?? null)).toEqual([
        books.voucherType.id,
        null,
      ]);
      expect((await screen(ENumberingRowFilter.Custom)).rows).toEqual([]);
      expectRefusal(await setup(ruleInput()), 409, EApiErrorCode.NumberingRuleLocked);
    });

    it('4.10 3e: a company that numbered by the old suggestion keeps it when the type changes', async () => {
      expect((await post('2027-01-05')).documentNumber).toBe('PKT-2027-00001');
      const type = await app.prisma.voucherType.findUniqueOrThrow({
        where: { id: books.voucherType.id },
      });

      const edit = await app.api.patch(`/voucher-types/${type.id}`, {
        ...asChief(),
        body: {
          code: type.code,
          name: type.name,
          defaultPrefix: type.defaultPrefix,
          moduleCode: type.moduleCode,
          tt99FormNo: type.tt99FormNo,
          isCustomForm: type.isCustomForm,
          retention: type.retention,
          isDirectPosting: type.isDirectPosting,
          defaultResetCycle: ENumberResetCycle.Monthly,
          suggestedPattern: '{PREFIX}{YY}{MM}/{SEQ}',
          suggestedSeqLength: 4,
          expectedUpdatedAt: type.updatedAt.toISOString(),
        },
      });
      expect(edit.status).toBe(200);

      expect((await post('2027-01-10')).documentNumber).toBe('PKT-2027-00002');
      expect((await rowOf(books.voucherType.id))?.rules).toEqual([
        expect.objectContaining({
          choiceStatus: ENumberingChoiceStatus.Suggested,
          pattern: '{PREFIX}-{YYYY}-{SEQ}',
          effectiveFrom: '2027-01-01',
          isLocked: true,
        }),
      ]);
    });

    it('4.10 3e under concurrency: the first number and a new suggestion never cross', async () => {
      const type = await app.prisma.voucherType.findUniqueOrThrow({
        where: { id: books.voucherType.id },
      });
      const [posted, edit] = await Promise.all([
        post('2027-01-05'),
        app.api.patch(`/voucher-types/${type.id}`, {
          ...asChief(),
          body: {
            code: type.code,
            name: type.name,
            defaultPrefix: type.defaultPrefix,
            moduleCode: type.moduleCode,
            tt99FormNo: type.tt99FormNo,
            isCustomForm: type.isCustomForm,
            retention: type.retention,
            isDirectPosting: type.isDirectPosting,
            defaultResetCycle: ENumberResetCycle.Monthly,
            suggestedPattern: '{PREFIX}{YY}{MM}/{SEQ}',
            suggestedSeqLength: 4,
            expectedUpdatedAt: type.updatedAt.toISOString(),
          },
        }),
      ]);
      expect(edit.status).toBe(200);

      const next = await post('2027-01-10');
      // Numbered by the old suggestion first: it is kept. Else both follow the new one.
      expect([posted.documentNumber, next.documentNumber]).toEqual(
        posted.documentNumber === 'PKT-2027-00001'
          ? ['PKT-2027-00001', 'PKT-2027-00002']
          : ['PKT2701/0001', 'PKT2701/0002'],
      );
    });
  });

  it('US-02 R57, R58: a rule takes no date that does not exist, nor an empty one', async () => {
    for (const effectiveFrom of [...UNREAL_DAYS, '', null as unknown as string]) {
      const replies = [
        await setup(ruleInput({ effectiveFrom })),
        await changeFromDate(ruleInput({ effectiveFrom })),
        await checkChangeFromDate(ruleInput({ effectiveFrom })),
      ];
      expect([effectiveFrom, ...replies.map(({ status }) => status)]).toEqual([
        effectiveFrom,
        400,
        400,
        400,
      ]);
    }
    expect((await rowOf(books.voucherType.id))?.rules).toEqual([
      expect.objectContaining({ choiceStatus: ENumberingChoiceStatus.Suggested }),
    ]);
  });

  describe('Thiết lập and Xóa', () => {
    it('H21, H26, H28: a rule set up numbers the next document, which locks it', async () => {
      const reply = await setup(
        ruleInput({
          prefix: 'GBN',
          pattern: '{PREFIX}-{SEQ}',
          seqLength: 6,
          resetCycle: ENumberResetCycle.Never,
          startNumber: 346,
        }),
      );
      expect(reply.status).toBe(200);
      const [rule] = rowSchema.parse(reply.data).rules;
      expect(rule).toMatchObject({
        choiceStatus: ENumberingChoiceStatus.Custom,
        isLocked: false,
        effectiveFrom: '2027-01-01',
        sampleNumber: 'GBN-000346',
      });

      expect((await post('2027-01-05')).documentNumber).toBe('GBN-000346');

      const [locked] = (await rowOf(books.voucherType.id))?.rules ?? [];
      expect(locked).toMatchObject({ id: rule?.id, isLocked: true });
      expectRefusal(await removeRule(rule?.id ?? ''), 409, EApiErrorCode.NumberingRuleInUse);
      expectRefusal(await setup(ruleInput()), 409, EApiErrorCode.NumberingRuleLocked);
      const audit = await app.prisma.auditLog.count({
        where: { objectType: EAuditObjectType.NumberingRule, objectId: rule?.id },
      });
      expect(audit).toBe(1);
    });

    it('H34: deleting the only rule gives the type its suggestion back', async () => {
      const set = rowSchema.parse((await setup(ruleInput({ prefix: 'PT' }))).data);
      const id = set.rules[0]?.id ?? '';

      const reply = await removeRule(id);

      expect(reply.status).toBe(200);
      expect(rowSchema.parse(reply.data).rules).toEqual([
        expect.objectContaining({ id: null, choiceStatus: ENumberingChoiceStatus.Suggested }),
      ]);
      expect(await app.prisma.numberingRule.count({ where: { id } })).toBe(0);
    });

    it('E20, R23 to R28, R47: refuses what 5a to 5f and QT-75 refuse, and nothing is saved', async () => {
      const invalid = async (over: Partial<INumberingRuleInput>, mentions: string[]) => {
        const reply = await setup(ruleInput(over));
        expectRefusal(reply, 400, EApiErrorCode.NumberingRuleInvalid);
        expect(mentionsSchema.parse(reply.body).mentions).toEqual(mentions);
      };
      await invalid({ pattern: '{PREFIX}-{YYYY}' }, ['SEQUENCE_MISSING']);
      await invalid({ pattern: '{PREFIX}-{SEQ}' }, ['YEAR_MISSING']);
      await invalid({ pattern: '{PREFIX}{MM}/{SEQ}', resetCycle: ENumberResetCycle.Monthly }, [
        'MONTH_MISSING',
      ]);
      await invalid({ seqLength: 11 }, ['LENGTH_OUT_OF_RANGE']);
      await invalid({ startNumber: 0 }, ['START_BELOW_ONE']);
      await invalid({ prefix: '' }, ['PREFIX_MISSING']);
      await invalid({ pattern: '{PREFIX}-{SEQ}-{SEQ}' }, ['PART_REPEATED', 'SEQUENCE']);
      expectRefusal(
        await setup(ruleInput({ voucherTypeId: null, startNumber: 5 })),
        400,
        EApiErrorCode.NumberingValueFixed,
      );
      expectRefusal(
        await setup(
          ruleInput({
            voucherTypeId: null,
            pattern: '{PREFIX}{YY}{MM}/{SEQ}',
            resetCycle: ENumberResetCycle.Monthly,
          }),
        ),
        400,
        EApiErrorCode.NumberingValueFixed,
      );
      // QT-73 h: the first rule of a row starts on 01/01/2027.
      expectRefusal(
        await setup(ruleInput({ effectiveFrom: '2027-03-01' })),
        400,
        EApiErrorCode.NumberingValueFixed,
      );
      expect((await setup(ruleInput({ seqLength: 3 }))).status).toBe(200);
      expect((await setup(ruleInput({ seqLength: 10 }))).status).toBe(200);
      expect(await app.prisma.numberingRule.count()).toBe(1);
    });

    it('R32: refuses a prefix over 10 characters and a pattern that is not made of the parts', async () => {
      expect((await setup(ruleInput({ prefix: 'ABCDEFGHIJK' }))).status).toBe(400);
      expect((await setup(ruleInput({ pattern: '{PREFIX}#{SEQ}' }))).status).toBe(400);
      expect(await app.prisma.numberingRule.count()).toBe(0);
    });

    it('E19: a sequence past its length goes on with one digit more', async () => {
      await setup(ruleInput({ startNumber: 99_999 }));

      expect((await post('2027-01-05')).documentNumber).toBe('PKT-2027-99999');
      expect((await post('2027-01-06')).documentNumber).toBe('PKT-2027-100000');
    });

    it('H36, R47: the entry numbers take the prefix set up', async () => {
      const reply = await setup(ruleInput({ voucherTypeId: null, prefix: 'SBT' }));
      expect(reply.status).toBe(200);
      expect(rowSchema.parse(reply.data).voucherType).toBeNull();

      expect((await post('2027-01-05')).entryNumber).toBe('SBT-2027-00001');
    });
  });

  describe('Đổi từ ngày', () => {
    const monthly = (): INumberingRuleInput =>
      ruleInput({
        pattern: '{PREFIX}{YY}{MM}/{SEQ}',
        seqLength: 4,
        resetCycle: ENumberResetCycle.Monthly,
        effectiveFrom: '2028-01-01',
      });

    it('H30, H31, H33: a locked yearly rule changes from the next fiscal year; deleting the new one lets the old go on', async () => {
      await openTurnOfYear();
      const old = rowSchema.parse((await setup(ruleInput())).data).rules[0];
      await post('2027-01-05');
      expectRefusal(
        await changeFromDate({ ...monthly(), effectiveFrom: '2028-02-01' }),
        400,
        EApiErrorCode.NumberingNotNextCycle,
      );

      const reply = await changeFromDate(monthly());

      expect(reply.status).toBe(200);
      const { rules } = rowSchema.parse(reply.data);
      expect(
        rules.map(({ effectiveFrom, effectiveTo, isLocked, sampleNumber }) => ({
          effectiveFrom,
          effectiveTo,
          isLocked,
          sampleNumber,
        })),
      ).toEqual([
        {
          effectiveFrom: '2028-01-01',
          effectiveTo: null,
          isLocked: false,
          sampleNumber: 'PKT2801/0001',
        },
        {
          effectiveFrom: '2027-01-01',
          effectiveTo: '2027-12-31',
          isLocked: true,
          sampleNumber: 'PKT-2027-00001',
        },
      ]);

      const deleted = await removeRule(rules[0]?.id ?? '');
      expect(rowSchema.parse(deleted.data).rules).toEqual([
        expect.objectContaining({ id: old?.id, effectiveTo: null }),
      ]);

      await changeFromDate(monthly());
      expect((await post('2027-12-31')).documentNumber).toBe('PKT-2027-00002');
      expect((await post('2028-01-02')).documentNumber).toBe('PKT2801/0001');
    });

    it('R36: refuses a rule that gave no number: Thiết lập edits it', async () => {
      await setup(ruleInput());
      expectRefusal(await changeFromDate(monthly()), 409, EApiErrorCode.NumberingRuleNotLocked);
    });

    it('R41: keeps the start number at 1', async () => {
      await setup(ruleInput());
      await post('2027-01-05');
      expectRefusal(
        await changeFromDate({ ...monthly(), startNumber: 5 }),
        400,
        EApiErrorCode.NumberingValueFixed,
      );
    });

    it('H32: two rules that never restart go on counting, only the look changes', async () => {
      await setup(
        ruleInput({
          pattern: '{PREFIX}-{SEQ}',
          seqLength: 6,
          resetCycle: ENumberResetCycle.Never,
          startNumber: 350,
        }),
      );
      expect((await post('2027-01-05')).documentNumber).toBe('PKT-000350');

      const reply = await changeFromDate(
        ruleInput({
          pattern: '{PREFIX}/{SEQ}',
          seqLength: 6,
          resetCycle: ENumberResetCycle.Never,
          effectiveFrom: '2027-02-01',
        }),
      );

      expect(reply.status).toBe(200);
      expect(rowSchema.parse(reply.data).rules[0]?.sampleNumber).toBe('PKT/000351');
      expect(rowSchema.parse(reply.data)).toMatchObject({
        lastIssuedNumber: 'PKT-000350',
        lastIssued: 350,
      });
      expect((await post('2027-02-02')).documentNumber).toBe('PKT/000351');
    });

    it('R37, R38: checking only refuses as the save does, and answers the row unchanged', async () => {
      await openTurnOfYear();
      await setup(ruleInput());
      await post('2027-01-05');
      expectRefusal(
        await checkChangeFromDate({ ...monthly(), effectiveFrom: '2028-02-01' }),
        400,
        EApiErrorCode.NumberingNotNextCycle,
      );
      expectRefusal(
        await checkChangeFromDate({ ...monthly(), startNumber: 5 }),
        400,
        EApiErrorCode.NumberingValueFixed,
      );

      const reply = await checkChangeFromDate(monthly());

      expect(reply.status).toBe(200);
      const row = rowSchema.parse(reply.data);
      expect(row.rules).toEqual([
        expect.objectContaining({ effectiveFrom: '2027-01-01', effectiveTo: null, isLocked: true }),
      ]);
      expect(row).toMatchObject({ lastIssuedNumber: 'PKT-2027-00001', lastIssued: 1 });
      expect(await app.prisma.numberingRule.count({ where: { companyId: books.company.id } })).toBe(
        1,
      );
      expect(
        await app.prisma.auditLog.count({ where: { objectType: EAuditObjectType.NumberingRule } }),
      ).toBe(1);
    });

    it('R40: checking only refuses a first number given already (3c)', async () => {
      await setup(
        ruleInput({ resetCycle: ENumberResetCycle.Never, pattern: '{PREFIX}-{YYYY}-{SEQ}' }),
      );
      await post('2027-01-05');

      const reply = await checkChangeFromDate(ruleInput({ effectiveFrom: '2027-02-01' }));

      expectRefusal(reply, 400, EApiErrorCode.NumberingNumberIssued);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual(['PKT-2027-00001']);
    });

    it('R40: refuses a first number given already (3c)', async () => {
      await setup(
        ruleInput({ resetCycle: ENumberResetCycle.Never, pattern: '{PREFIX}-{YYYY}-{SEQ}' }),
      );
      expect((await post('2027-01-05')).documentNumber).toBe('PKT-2027-00001');

      const reply = await changeFromDate(ruleInput({ effectiveFrom: '2027-02-01' }));

      expectRefusal(reply, 400, EApiErrorCode.NumberingNumberIssued);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual(['PKT-2027-00001']);
    });

    it('E27: a locked suggestion is written down up to the day before, and numbers that period still', async () => {
      await openTurnOfYear();
      expect((await post('2027-01-05')).documentNumber).toBe('PKT-2027-00001');

      const reply = await changeFromDate(monthly());

      expect(reply.status).toBe(200);
      expect(rowSchema.parse(reply.data).rules).toEqual([
        expect.objectContaining({
          choiceStatus: ENumberingChoiceStatus.Custom,
          effectiveFrom: '2028-01-01',
          isLocked: false,
        }),
        expect.objectContaining({
          choiceStatus: ENumberingChoiceStatus.Suggested,
          effectiveFrom: '2027-01-01',
          effectiveTo: '2027-12-31',
          isLocked: true,
        }),
      ]);
      expect((await post('2027-01-20')).documentNumber).toBe('PKT-2027-00002');
      expect((await post('2028-01-02')).documentNumber).toBe('PKT2801/0001');
    });

    it('H37: the default entry numbers change from the next fiscal year; those given stay', async () => {
      await openTurnOfYear();
      expect((await post('2027-01-05')).entryNumber).toBe('BT-2027-00001');
      const journal = ruleInput({
        voucherTypeId: null,
        prefix: 'SBT',
        effectiveFrom: '2028-01-01',
      });
      expectRefusal(await setup(journal), 409, EApiErrorCode.NumberingRuleLocked);

      const reply = await changeFromDate(journal);

      expect(reply.status).toBe(200);
      expect(rowSchema.parse(reply.data).lastIssuedNumber).toBe('BT-2027-00001');
      expect(
        rowSchema.parse(reply.data).rules.map(({ prefix, isLocked }) => ({ prefix, isLocked })),
      ).toEqual([
        { prefix: 'SBT', isLocked: false },
        { prefix: 'BT', isLocked: true },
      ]);
      expect((await post('2027-01-06')).entryNumber).toBe('BT-2027-00002');
      expect((await post('2028-01-02')).entryNumber).toBe('SBT-2028-00001');
    });
  });

  describe('concurrency', () => {
    it('E29: two Đổi từ ngày to the same day: one is saved, the other answers 5g', async () => {
      await openTurnOfYear();
      await setup(ruleInput());
      await post('2027-01-05');

      const replies = await Promise.all([
        changeFromDate(monthly2028()),
        changeFromDate(monthly2028()),
      ]);

      const outcomes = replies
        .map(({ status, code }) => ({ status, code }))
        .sort((a, b) => a.status - b.status);
      expect(outcomes).toEqual([
        { status: 200, code: undefined },
        { status: 409, code: EApiErrorCode.NumberingEffectiveDateTaken },
      ]);
      expect(
        await app.prisma.numberingRule.count({
          where: { companyId: books.company.id, effectiveFrom: toDateColumn('2028-01-01') },
        }),
      ).toBe(1);
    });

    it('E28: a setup that races the first posting never leaves a rule unlocked after the suggestion numbered', async () => {
      const [setupReply, posted] = await Promise.all([
        setup(
          ruleInput({
            prefix: 'TU',
            pattern: '{PREFIX}-{SEQ}',
            resetCycle: ENumberResetCycle.Never,
            seqLength: 6,
          }),
        ),
        post('2027-01-05'),
      ]);

      if (setupReply.status === 200) {
        expect(posted.documentNumber).toBe('TU-000001');
        const rule = await app.prisma.numberingRule.findFirstOrThrow({
          where: { companyId: books.company.id, voucherTypeId: books.voucherType.id },
        });
        expect(rule.lockedAt).not.toBeNull();
      } else {
        expectRefusal(setupReply, 409, EApiErrorCode.NumberingRuleLocked);
        expect(posted.documentNumber).toBe('PKT-2027-00001');
        expect(await app.prisma.numberingRule.count()).toBe(0);
      }
    });

    const monthly2028 = (): INumberingRuleInput =>
      ruleInput({
        pattern: '{PREFIX}{YY}{MM}/{SEQ}',
        seqLength: 4,
        resetCycle: ENumberResetCycle.Monthly,
        effectiveFrom: '2028-01-01',
      });
  });

  describe('permissions (E16, R45, R46)', () => {
    it('lets a viewer read the screen but not change a rule', async () => {
      await allow(app, CompanyRole.REPORT_VIEWER, [[Fin02, View]]);
      const viewer = await registerAt(app, books.company, [CompanyRole.REPORT_VIEWER]);
      const asViewer = { token: viewer.accessToken, companyId: viewer.companyId };

      expect((await app.api.get('/numbering-rules', asViewer)).status).toBe(200);
      expect(
        (await app.api.put('/numbering-rules/setup', { ...asViewer, body: ruleInput() })).status,
      ).toBe(403);
    });

    it('does not find the rule of another company by its id', async () => {
      const other = await createCompany(app);
      const foreign = await app.prisma.numberingRule.create({
        data: {
          companyId: other.id,
          voucherTypeId: books.voucherType.id,
          pattern: '{PREFIX}-{YYYY}-{SEQ}',
          prefix: 'PKT',
          seqLength: 5,
          resetCycle: 'YEARLY',
          effectiveFrom: toDateColumn('2027-01-01'),
        },
      });

      expect((await removeRule(foreign.id)).status).toBe(404);
      expect(await app.prisma.numberingRule.count({ where: { id: foreign.id } })).toBe(1);
    });
  });
});
