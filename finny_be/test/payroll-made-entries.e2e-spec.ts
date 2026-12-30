import {
  EApiErrorCode,
  EBooksVersion,
  EDepartmentStatus,
  EDocumentNumberSource,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalIssueCode,
  EPermissionAction,
  ICreateJournalEntryInput,
  IJournalEntry,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  entryOf,
  IClerk,
  journalApi,
  lineOf,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { correctionsApi, reversedSchema } from './support/journal-corrections';
import {
  generalJournalLineSchema,
  generalJournalMetaSchema,
  journalEntryCopySchema,
  journalEntryListItemSchema,
} from './support/journal-read-schemas';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { exportLedgerFile } from './support/ledger-files';
import { accountLedgerSchema } from './support/ledger-schemas';
import { editOf, misaEntryDetailSchema, misaVersionApi } from './support/misa-version';
import { payrollBench } from './support/payroll-bench';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  NV012,
  NV015,
  openPayrollBooks,
  payrollApi,
  payrollImportSchema,
} from './support/payroll-imports';

const { View, Create, Update, Post } = EPermissionAction;
const { Duplicate, Redo } = EJournalEntryCopyKind;

const DAYS = 'from=2025-07-01&to=2025-08-31';

/** What the tests make from the payroll entry is in the books on this day, and nothing else is. */
const MADE_ON = '2025-08-31';
/** What stands between the two is there the day before. */
const DAY_BEFORE = '2025-08-30';
const THAT_DAY = `from=${MADE_ON}&to=${MADE_ON}`;

/** The code of the employee: it is in their name too, and in every description typed here. */
const WHOSE_PAY = NV012.code;

/** What the payroll import writes, which names nobody. */
const NAMELESS = 'Lương tháng 07/2025';

const generalJournalSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(generalJournalLineSchema),
  meta: generalJournalMetaSchema,
});

/** The accounts besides 334 that hold what is about the pay of the payroll entry. */
const HELD_BACK_ON = ['141', '1388', '3383'];

/**
 * QT-59 d: what is made from a payroll entry, its reversal, "Lập lại bút toán đúng" and "Nhân bản",
 * says of the employee all that the payroll entry says. Whoever may not see pay reads none of them.
 */
describe('What is made from a payroll entry (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let viewer: IClerk;
  let payrollEntryId: string;

  const get = (path: string, clerk: IClerk) =>
    app.api.get(path, { token: clerk.token, companyId: clerk.companyId });

  const inBothVersions = (path: string): string[] => [
    path,
    `${path}&version=${EBooksVersion.Misa}`,
  ];

  const accountOf = (code: string) => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account;
  };

  const journal = () => journalApi(app.api, books.accountant);
  const corrections = () => correctionsApi(app.api, books.accountant);

  /** NV012, an advance and a loan taken back from their pay: in the books in July. */
  const postPayrollEntry = async (): Promise<string> => {
    const imports = payrollApi(app, books.accountant);
    const reply = await imports.create([
      { ...NV012, advance: 1_000_000, otherDeduction: 200_000, netPay: 18_580_000 },
    ]);
    const { id: payrollImportId, version } = payrollImportSchema.parse(reply.data);
    const { id } = await app.prisma.journalEntry.findFirstOrThrow({ where: { payrollImportId } });
    // Whatever the import writes there, the accountant may type whose pay it is.
    await app.prisma.journalEntry.update({
      where: { id },
      data: { description: `${NAMELESS} ${WHOSE_PAY}` },
    });
    expect((await imports.post(payrollImportId, version)).status).toBe(200);
    return id;
  };

  const versionOf = async (id: string): Promise<number> =>
    (await app.prisma.journalEntry.findUniqueOrThrow({ where: { id } })).version;

  const reverse = async (
    id: string,
    documentNumber = 'PKT-D01',
    postingDate = MADE_ON,
  ): Promise<IJournalEntry> => {
    const basis = await storeEvidence(app, books.company.id, books.accountant.userId);
    const reply = await corrections().reverse(id, {
      version: await versionOf(id),
      postingDate,
      reversalBasis: 'Biên bản số 12',
      basisFileIds: [basis.id],
      documentNumber,
    });
    expect(reply.status).toBe(201);
    return reversedSchema.parse(reply.data).entry;
  };

  /** A copy as its form is saved: the advance alone, and whose pay it is typed again. */
  const formOfCopy = async (
    copiedFromEntryId: string,
    documentNumber: string,
    over: Partial<ICreateJournalEntryInput> = {},
  ): Promise<ICreateJournalEntryInput> => {
    const { id: employeeId } = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: books.company.id, code: WHOSE_PAY },
    });
    const lines = [
      lineOf(accountOf('3341'), { debit: 1_000_000 }, { employeeId }),
      lineOf(accountOf('141'), { credit: 1_000_000 }, { employeeId }),
    ];
    return {
      ...entryOf({ voucherType: catalogues.documentType }, lines, {
        postingDate: MADE_ON,
        documentDate: MADE_ON,
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber,
        description: `Trừ lại tạm ứng của ${WHOSE_PAY}`,
      }),
      copiedFromEntryId,
      copyKind: Duplicate,
      post: true,
      ...over,
    };
  };

  const copy = async (...form: Parameters<typeof formOfCopy>): Promise<IJournalEntry> => {
    const input = await formOfCopy(...form);
    const reply = await journal().create(input);
    expect(reply.status).toBe(201);
    const { entry, postResult } = savedJournalEntrySchema.parse(reply.data);
    expect(postResult?.posted).toBe(input.post === true ? true : undefined);
    return entry;
  };

  /** Each in the books on `MADE_ON`, on its own. */
  const MADE: readonly (readonly [string, () => Promise<IJournalEntry>])[] = [
    ['its reversal', () => reverse(payrollEntryId)],
    [
      'it made again',
      async () => {
        await reverse(payrollEntryId, 'PKT-D01', DAY_BEFORE);
        return copy(payrollEntryId, 'PKT-C01', { copyKind: Redo });
      },
    ],
    ['a duplicate of it', () => copy(payrollEntryId, 'PKT-C01')],
    [
      'a duplicate of a duplicate deleted since',
      async () => {
        const between = await copy(payrollEntryId, 'PKT-C01', { post: false });
        const made = await copy(between.id, 'PKT-C02');
        expect((await journal().remove(between.id, between.version)).status).toBe(204);
        return made;
      },
    ],
    [
      'the reversal of a duplicate',
      async () => {
        const dayBefore = { postingDate: DAY_BEFORE, documentDate: DAY_BEFORE };
        const { id } = await copy(payrollEntryId, 'PKT-C01', dayBefore);
        return reverse(id, 'PKT-D02');
      },
    ],
  ];

  /** Whom each of these answers tells whose pay it is about. */
  const readWhoIsTold = (paths: readonly string[]) =>
    Promise.all(
      paths.map(async (path) => {
        const [toViewer, toAccountant] = [
          await get(path, viewer),
          await get(path, books.accountant),
        ];
        expect([path, toViewer.status, toAccountant.status]).toEqual([path, 200, 200]);
        const names = (body: unknown) => JSON.stringify(body).includes(WHOSE_PAY);
        return { path, viewer: names(toViewer.body), accountant: names(toAccountant.body) };
      }),
    );

  const onlyTheAccountant = (paths: readonly string[]) =>
    paths.map((path) => ({ path, viewer: false, accountant: true }));

  const readPage = async (id: string, clerk: IClerk) =>
    journalEntryDetailSchema.parse((await get(`/journal-entries/${id}`, clerk)).data);

  const listOffBooks = async (query: string, clerk: IClerk) =>
    journalEntryListItemSchema.array().parse((await get(`/journal-entries?${query}`, clerk)).data);

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addPayrollCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openPayrollBooks(app);
    // May write entries, but holds no role that sees pay.
    viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View, Create]);
    payrollEntryId = await postPayrollEntry();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropPayrollCatalogues(app, catalogues);
    await app.close();
  });

  describe.each(MADE)('%s', (_what, make) => {
    it('names the employee to who sees pay alone, on its page and in the books of both versions', async () => {
      const { id } = await make();
      const inTheBooks = [
        ...inBothVersions(`/general-journal?${THAT_DAY}`),
        ...inBothVersions(`/ledger/accounts/${accountOf('141').id}?${THAT_DAY}`),
      ];
      const paths = [
        `/journal-entries/${id}`,
        `/journal-entries/${id}/misa-version`,
        ...inTheBooks,
      ];

      expect(await readWhoIsTold(paths)).toEqual(onlyTheAccountant(paths));
      expect((await readPage(id, viewer)).description).toBe(NAMELESS);
      // The entry is there for them all the same.
      for (const path of inTheBooks) {
        expect(JSON.stringify((await get(path, viewer)).body)).toContain(id);
      }
    });

    it('names the employee to who sees pay alone on paper too: the journal, a ledger, the voucher', async () => {
      const { id } = await make();
      const prints: readonly (readonly [string, object])[] = [
        ['/general-journal/prints', { from: MADE_ON, to: MADE_ON }],
        [`/ledger/accounts/${accountOf('141').id}/prints?${THAT_DAY}`, {}],
        [`/journal-entries/${id}/prints`, {}],
      ];

      for (const [path, body] of prints) {
        const isNamedTo = async ({ token, companyId }: IClerk) => {
          const reply = await app.api.post(path, { token, companyId, body });
          expect([path, reply.status]).toEqual([path, 200]);
          // Something of the entry is on the paper of both.
          expect(JSON.stringify(reply.data)).toContain(id);
          return JSON.stringify(reply.data).includes(WHOSE_PAY);
        };
        expect([path, await isNamedTo(viewer), await isNamedTo(books.accountant)]).toEqual([
          path,
          false,
          true,
        ]);
      }
    });

    it('is not found by the name of the employee', async () => {
      const { id } = await make();
      for (const path of inBothVersions(`/general-journal?${DAYS}&q=${WHOSE_PAY}`)) {
        const findEntries = async (clerk: IClerk) => {
          const lines = generalJournalLineSchema.array().parse((await get(path, clerk)).data);
          return new Set(lines.map(({ entryId }) => entryId));
        };

        expect(await findEntries(viewer)).toEqual(new Set());
        expect(await findEntries(books.accountant)).toContain(id);
      }
    });

    it('names nobody once it is cancelled either, in the list and in what is kept of it', async () => {
      const { id } = await make();
      const reply = await corrections().cancel(id, {
        version: await versionOf(id),
        reason: 'Lập nhầm bút toán',
      });
      expect(reply.status).toBe(200);

      const paths = ['/journal-entries?status=CANCELLED', `/journal-entries/${id}/revisions/1`];
      expect(await readWhoIsTold(paths)).toEqual(onlyTheAccountant(paths));
      expect(await listOffBooks('status=CANCELLED', viewer)).toMatchObject([
        { id, description: NAMELESS, payrollMasked: true },
      ]);
      expect(await listOffBooks(`q=${WHOSE_PAY}`, viewer)).toEqual([]);
      expect(await listOffBooks(`q=${WHOSE_PAY}`, books.accountant)).toMatchObject([
        { id, payrollMasked: false },
      ]);
    });
  });

  it('shows one total for each account and side of its reversal, as on the payroll entry', async () => {
    const { id } = await reverse(payrollEntryId);

    const { lines: hidden } = await readPage(id, viewer);
    expect(hidden.map(({ account }) => account.code)).toEqual(
      expect.arrayContaining(['3341', ...HELD_BACK_ON]),
    );
    for (const { payrollMasked, employee, department, description } of hidden) {
      expect({ payrollMasked, employee, department, description }).toEqual({
        payrollMasked: true,
        employee: null,
        department: null,
        description: null,
      });
    }

    const { lines: seen } = await readPage(id, books.accountant);
    expect(seen.filter(({ payrollMasked }) => payrollMasked)).toEqual([]);
    expect(seen.find(({ account }) => account.code === '141')).toMatchObject({
      debit: 1_000_000,
      employee: { code: WHOSE_PAY },
    });
  });

  /** NV012, whose pay it is, then NV015. */
  const findEmployees = () =>
    app.prisma.employee.findMany({
      where: { companyId: books.company.id, code: { in: [NV012.code, NV015.code] } },
      orderBy: { code: 'asc' },
    });

  it('stays in the ledger whichever employee it is asked for, and the ledger says so', async () => {
    await reverse(payrollEntryId);
    await copy(payrollEntryId, 'PKT-C01');
    const employees = await findEmployees();
    expect(employees).toHaveLength(2);

    for (const path of inBothVersions(`/ledger/accounts/${accountOf('141').id}?${DAYS}`)) {
      for (const { id } of employees) {
        const reply = await get(`${path}&employeeId=${id}`, viewer);
        const { lines, includesHiddenPay } = accountLedgerSchema.parse(reply.data);
        expect(
          lines.map(({ debit, credit, payrollMasked }) => [debit, credit, payrollMasked]),
        ).toEqual([
          [0, 1_000_000, true],
          [1_000_000, 0, true],
          [0, 1_000_000, true],
        ]);
        expect(includesHiddenPay).toBe(true);
      }
    }
  });

  it('stays in the general journal whichever employee it is asked for, which says so', async () => {
    await reverse(payrollEntryId, 'PKT-D01', DAY_BEFORE);
    const { id } = await copy(payrollEntryId, 'PKT-C01');
    const employees = await findEmployees();

    for (const path of inBothVersions(`/general-journal?${THAT_DAY}`)) {
      const read = async (clerk: IClerk, filter = '') =>
        generalJournalSchema.parse((await get(`${path}${filter}`, clerk)).body);
      const [ofPaid, ofOther] = await Promise.all(
        employees.map((employee) => read(viewer, `&employeeId=${employee.id}`)),
      );

      // The two answers are alike: neither tells whose pay it is.
      expect(ofPaid).toEqual(ofOther);
      expect(ofPaid?.data.map(({ entryId, payrollMasked }) => [entryId, payrollMasked])).toEqual([
        [id, true],
        [id, true],
      ]);
      expect(ofPaid?.meta).toMatchObject({
        totalDebit: 1_000_000,
        totalCredit: 1_000_000,
        includesHiddenPay: true,
      });
      expect((await read(viewer)).meta.includesHiddenPay).toBe(false);

      const seen = await Promise.all(
        employees.map((employee) => read(books.accountant, `&employeeId=${employee.id}`)),
      );
      expect(seen.map(({ data, meta }) => [data.length, meta.includesHiddenPay])).toEqual([
        [2, false],
        [0, false],
      ]);
    }
  });

  it('adds up to the same totals for both, and names nobody in the file of a ledger', async () => {
    await reverse(payrollEntryId, 'PKT-D01', DAY_BEFORE);
    await copy(payrollEntryId, 'PKT-C01');

    for (const path of inBothVersions(`/general-journal?${DAYS}`)) {
      const totalsFor = async (clerk: IClerk) => {
        const { meta } = generalJournalSchema.parse((await get(path, clerk)).body);
        return [meta.totalDebit, meta.totalCredit];
      };
      expect(await totalsFor(viewer)).toEqual(await totalsFor(books.accountant));
    }

    for (const code of ['3341', ...HELD_BACK_ON]) {
      for (const path of inBothVersions(`/ledger/accounts/${accountOf(code).id}?${DAYS}`)) {
        const totalsFor = async (clerk: IClerk) => {
          const ledger = accountLedgerSchema.parse((await get(path, clerk)).data);
          return [ledger.totalDebit, ledger.totalCredit, ledger.closingBalance];
        };
        expect([path, await totalsFor(viewer)]).toEqual([path, await totalsFor(books.accountant)]);
      }
    }

    for (const path of inBothVersions(`accounts/${accountOf('141').id}/export?${THAT_DAY}`)) {
      const namesOf = async (clerk: IClerk) =>
        JSON.stringify((await exportLedgerFile(app, path, clerk)).rows).includes(WHOSE_PAY);
      expect([path, await namesOf(viewer), await namesOf(books.accountant)]).toEqual([
        path,
        false,
        true,
      ]);
    }
  });

  it('names nobody once it is changed at the MISA version', async () => {
    const { id } = await copy(payrollEntryId, 'PKT-C01');
    const misa = misaVersionApi(app, books.accountant);
    const read = misaEntryDetailSchema.parse((await misa.read(id)).data);
    const form = editOf(read, { description: `Sửa lại lương của ${WHOSE_PAY}` });
    const lines = form.entry.lines.map((line) => ({ ...line, description: `Của ${WHOSE_PAY}` }));
    const changed = await misa.edit(id, { ...form, entry: { ...form.entry, lines } });
    expect(changed.status).toBe(200);

    const paths = [
      `/journal-entries/${id}/misa-version`,
      `/general-journal?${THAT_DAY}&version=${EBooksVersion.Misa}`,
      `/ledger/accounts/${accountOf('141').id}?${THAT_DAY}&version=${EBooksVersion.Misa}`,
    ];
    expect(await readWhoIsTold(paths)).toEqual(onlyTheAccountant(paths));
    const shown = misaEntryDetailSchema.parse((await misaVersionApi(app, viewer).read(id)).data);
    expect(shown.entry.description).toBe(NAMELESS);
    expect(shown.entry.lines.map(({ description }) => description)).toEqual([null, null]);
  });

  it('teaches the suggestions nothing, which who types the same words would be given', async () => {
    const countTaught = () => app.prisma.postingSuggestionStat.count();
    const { id } = await copy(payrollEntryId, 'PKT-C01');
    expect(await countTaught()).toBe(0);

    const { status } = await corrections().cancel(id, {
      version: await versionOf(id),
      reason: 'Lập nhầm bút toán',
    });
    expect(status).toBe(200);
    expect(await countTaught()).toBe(0);

    // The same entry typed by hand does.
    await copy(payrollEntryId, 'PKT-C02', { copiedFromEntryId: undefined, copyKind: undefined });
    expect(await countTaught()).toBeGreaterThan(0);
  });

  it('names nobody while it is a draft', async () => {
    const { id } = await copy(payrollEntryId, 'PKT-C01', { post: false });

    const paths = ['/journal-entries?status=DRAFT', `/journal-entries/${id}`];
    expect(await readWhoIsTold(paths)).toEqual(onlyTheAccountant(paths));
    expect(await listOffBooks('status=DRAFT', viewer)).toMatchObject([
      { id, description: NAMELESS, payrollMasked: true },
    ]);
    expect(await listOffBooks(`q=${WHOSE_PAY}`, viewer)).toEqual([]);
  });

  describe('a draft with lines hidden from who may not see pay', () => {
    const WITH_PAY: readonly (readonly [string, () => Promise<string>])[] = [
      [
        'of a payroll import',
        async () => {
          const reply = await payrollApi(app, books.accountant).create([NV015]);
          const { id: payrollImportId } = payrollImportSchema.parse(reply.data);
          return (await app.prisma.journalEntry.findFirstOrThrow({ where: { payrollImportId } }))
            .id;
        },
      ],
      [
        'copied from a payroll entry',
        async () => (await copy(payrollEntryId, 'PKT-C01', { post: false })).id,
      ],
      [
        'typed by hand, with a line on 334',
        async () => {
          const byHand = { post: false, copiedFromEntryId: undefined, copyKind: undefined };
          return (await copy(payrollEntryId, 'PKT-C01', byHand)).id;
        },
      ],
    ];

    /** May change drafts, but holds no role that sees pay. */
    const registerEditor = () =>
      registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View, Update]);

    it.each(WITH_PAY)('is not edited by them, and loses nothing: %s', async (_what, make) => {
      const id = await make();
      const editor = await registerEditor();
      const shown = await readPage(id, editor);
      const seen = await readPage(id, books.accountant);
      expect(shown.lines.some(({ payrollMasked }) => payrollMasked)).toBe(true);
      expect(shown.allowedActions).not.toContain(EJournalEntryAction.EditDraft);
      expect(seen.allowedActions).toContain(EJournalEntryAction.EditDraft);

      const { formOf } = payrollBench(app, books);
      const reply = await journalApi(app.api, editor).update(id, formOf(shown));
      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect(await readPage(id, books.accountant)).toEqual(seen);
      expect((await journal().update(id, formOf(seen))).status).toBe(200);
    });

    /** The lines on one account put on another. */
    const move = (
      lines: IJournalEntryLineInput[],
      from: string,
      to: string,
    ): IJournalEntryLineInput[] =>
      lines.map((line) =>
        line.accountId === accountOf(from).id ? { ...line, accountId: accountOf(to).id } : line,
      );

    /** Typed by hand, with nothing on 334. */
    const makeWithoutPay = async (): Promise<string> => {
      const { lines } = await formOfCopy(payrollEntryId, 'PKT-C01');
      const { id } = await copy(payrollEntryId, 'PKT-C01', {
        post: false,
        copiedFromEntryId: undefined,
        copyKind: undefined,
        lines: move(lines, '3341', '1388'),
      });
      return id;
    };

    it('is edited by them once it hides nothing', async () => {
      const id = await makeWithoutPay();
      const editor = await registerEditor();
      const shown = await readPage(id, editor);
      expect(shown.allowedActions).toContain(EJournalEntryAction.EditDraft);
      const form = payrollBench(app, books).formOf(shown);
      expect((await journalApi(app.api, editor).update(id, form)).status).toBe(200);
    });

    it('answers them without the pay they typed, sent once or again, and takes no other save', async () => {
      const id = await makeWithoutPay();
      const editor = await registerEditor();
      const form = payrollBench(app, books).formOf(await readPage(id, editor));
      const lines = move(form.lines, '1388', '3341');
      const save = (version: number) =>
        journalApi(app.api, editor).update(id, { ...form, version, lines });
      const readSaved = async () => {
        const reply = await save(form.version);
        expect(reply.status).toBe(200);
        return savedJournalEntrySchema.parse(reply.data).entry;
      };

      const first = await readSaved();
      expect(first.lines.some(({ payrollMasked }) => payrollMasked)).toBe(true);
      expect(await readSaved()).toEqual(first);
      const refused = await save(first.version);
      expect([refused.status, refused.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    });
  });

  it.each([
    ['copied from it', {}],
    ['typed by hand, with a line on 334', { copiedFromEntryId: undefined, copyKind: undefined }],
  ])('tells what keeps a draft from the books, not what it names: %s', async (_what, over) => {
    const { lines } = await formOfCopy(payrollEntryId, 'PKT-C01');
    const { departmentId } = books;
    const { id, version } = await copy(payrollEntryId, 'PKT-C01', {
      ...over,
      post: false,
      lines: lines.map((line) => ({ ...line, departmentId })),
    });
    const { code } = await app.prisma.department.update({
      where: { id: departmentId },
      data: { status: EDepartmentStatus.Inactive },
    });
    const poster = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View, Post]);

    /** The codes the refusal gives of what the lines name. */
    const askToPost = async (clerk: IClerk) => {
      const reply = await journalApi(app.api, clerk).post(id, version);
      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
      const { details } = issuesRefusalSchema.parse(reply.body);
      const named = details.filter(
        ({ code: of }) => of === EJournalIssueCode.LineReferenceInactive,
      );
      return new Set(named.map(({ params }) => params?.reference));
    };
    expect(await askToPost(poster)).toEqual(new Set([null]));
    expect(await askToPost(books.accountant)).toEqual(new Set([code]));
  });

  describe('copied by who may not see pay', () => {
    const askForCopy = (id: string, clerk: IClerk) =>
      get(`/journal-entries/${id}/copy-template?copyKind=${Duplicate}`, clerk);

    it('fills no form, and is offered on no page', async () => {
      const duplicate = await copy(payrollEntryId, 'PKT-C01');

      for (const id of [payrollEntryId, duplicate.id]) {
        const refused = await askForCopy(id, viewer);
        expect([refused.status, refused.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
        expect(JSON.stringify(refused.body)).not.toContain(WHOSE_PAY);
        expect((await readPage(id, viewer)).allowedActions).not.toContain(
          EJournalEntryAction.Duplicate,
        );

        const filled = await askForCopy(id, books.accountant);
        expect(filled.status).toBe(200);
        expect(journalEntryCopySchema.parse(filled.data).copiedFromEntryId).toBe(id);
        expect((await readPage(id, books.accountant)).allowedActions).toContain(
          EJournalEntryAction.Duplicate,
        );
      }
    });

    it('makes nothing when the form is sent all the same', async () => {
      const duplicate = await copy(payrollEntryId, 'PKT-C01');
      const before = await app.prisma.journalEntry.count();

      for (const id of [payrollEntryId, duplicate.id]) {
        const form = await formOfCopy(id, 'PKT-C09', { post: false });
        const reply = await journalApi(app.api, viewer).create(form);
        expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      }
      expect(await app.prisma.journalEntry.count()).toBe(before);
    });
  });
});
