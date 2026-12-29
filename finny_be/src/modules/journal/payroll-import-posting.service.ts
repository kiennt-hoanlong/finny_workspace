import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EJournalEntryStatus,
  EPayrollImportStatus,
  IJournalIssue,
  IPostedPayrollImport,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { isCashAccount } from '../cash-flow-mappings/cash-flow-mapping.rules';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { CHECKSUM_VERSION, computeEntryChecksum } from './journal-entry-checksum.rules';
import { mergeDocumentInfoIssues } from './journal-entry-draft.rules';
import {
  SAVED_ENTRY_SELECT,
  toLineInput,
  toSavedReferences,
  TSavedEntry,
} from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { findPostingIssues, sortJournalIssues } from './journal-issue.rules';
import { composeCycle, INumberingCycle, INumberingLookup } from './journal-numbering.rules';
import { JournalNumberingService } from './journal-numbering.service';
import { composePostAudit } from './journal-posting-audit';
import { JournalPostingService } from './journal-posting.service';
import { LedgerBalanceService } from './ledger-balance.service';
import {
  ILineReferences,
  IPostingAccount,
  IPostingPeriod,
  IPostingVoucherType,
  LedgerCatalogService,
} from './ledger-catalog.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import {
  composePayrollDocumentNumbers,
  PAYROLL_DOCUMENT_FORMAT,
} from './payroll-import-entry.rules';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import { IPayrollImportActor, PayrollImportStateService } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** A draft of the import, with the code its numbers go by. */
interface IImportDraft extends TSavedEntry {
  employeeCode: string;
}

/** What the catalogues said of all the drafts under their locks (data-design 5.2 step 3). */
interface IBatchFacts {
  periods: ReadonlyMap<string, IPostingPeriod>;
  firstPeriodStart: string | null;
  accounts: Map<string, IPostingAccount>;
  references: ILineReferences;
  voucherTypes: ReadonlyMap<string, IPostingVoucherType | null>;
  /** The codes of the drafts' currencies that are in use. */
  activeCurrencies: ReadonlySet<string>;
  entryNumbering: INumberingLookup;
  /** By `documentKeyOf`. */
  documentNumbering: ReadonlyMap<string, INumberingLookup>;
}

/** The document number a draft is posted with, and what gave it. */
interface IDocumentNumber {
  number: string;
  sequenceId: string | null;
  cycleKey: string;
}

/** The columns the posting sets apart for each entry. */
interface IPostedValues {
  id: string;
  entryNumber: string;
  entryNumberSeq: number;
  document: IDocumentNumber;
  checksum: string;
}

/** The numbering of a document goes by its type and its date (QT-10). */
const documentKeyOf = ({
  documentTypeId,
  documentDate,
}: Pick<TSavedEntry, 'documentTypeId' | 'documentDate'>): string | null =>
  documentTypeId === null || documentDate === null
    ? null
    : `${documentTypeId}:${fromDateColumn(documentDate)}`;

const isSystemNumbered = ({ documentNumberSource }: IImportDraft): boolean =>
  documentNumberSource === EDocumentNumberSource.System;

/** A number someone typed on the draft is kept. */
const typedNumberOf = (draft: IImportDraft): string | null => {
  const typed = draft.documentNumber?.trim() ?? '';
  return isSystemNumbered(draft) || typed === '' ? null : typed;
};

/**
 * Route 8.6 (UC 4.16 steps 5 to 7, data-design 5.8): every draft of an import posted at once, or
 * none. The checks are those of a single posting (5.2); what is written goes one statement a table
 * whatever the number of entries, since the books of the company wait for all of it.
 */
@Injectable()
export class PayrollImportPostingService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly catalog: LedgerCatalogService,
    private readonly numbering: JournalNumberingService,
    private readonly posting: JournalPostingService,
    private readonly balances: LedgerBalanceService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly reads: PayrollImportReadsService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  async post(
    { user, audit }: IPayrollImportRequest,
    id: string,
    version: number,
  ): Promise<IPostedPayrollImport> {
    const companyId = workingCompanyOf(user);
    const entryNumbers = await this.ledger.run(
      companyId,
      { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      (tx) => this.postLocked(tx, { companyId, actorId: user.id, at: new Date() }, { id, version }),
    );
    return { payrollImport: await this.reads.readView(user, id), entryNumbers };
  }

  private async postLocked(
    tx: TTx,
    actor: IPayrollImportActor,
    ask: { id: string; version: number },
  ) {
    const { companyId, at } = actor;
    const locked = await this.state.lock(tx, companyId, ask.id);
    this.state.assertDraft(locked, ask.version);
    const drafts = await this.lockDrafts(tx, companyId, ask.id);
    await this.posting.assertCompanyCanPost(tx, companyId);
    const facts = await this.lockCatalogues(tx, companyId, drafts);
    const planned = await this.planDocumentNumbers(tx, companyId, drafts, facts);
    const issues = await this.findIssues(tx, companyId, drafts, facts, planned);
    if (issues.length > 0) {
      throw payrollImportErrors.postBlocked(issues);
    }
    const posted = await this.giveNumbers(tx, actor, drafts, facts, planned);
    await this.keepPostingValues(tx, drafts, facts.references);
    await this.markPosted(tx, actor, posted);
    await this.balances.applyEntries(tx, {
      companyId,
      entryIds: posted.map(({ id }) => id),
      accounts: facts.accounts,
      sign: 1,
      at,
    });
    await this.rebuildCashFlow(tx, actor, drafts, facts.accounts);
    const importAudit = await this.markImportPosted(tx, actor, ask, posted);
    return {
      result: this.rangeOf(posted),
      auditEntries: [...this.composeEntryAudits(actor, drafts, posted, facts), importAudit],
    };
  }

  /** By employee code, the order the numbers go in (QT-82 f). */
  private async lockDrafts(
    tx: TTx,
    companyId: string,
    payrollImportId: string,
  ): Promise<IImportDraft[]> {
    const where = { companyId, payrollImportId };
    const order = await tx.journalEntry.findMany({
      where,
      orderBy: { payrollEmployee: { code: 'asc' } },
      select: { id: true, payrollEmployee: { select: { code: true } } },
    });
    await this.ledger.lockEntries(
      tx,
      companyId,
      order.map(({ id }) => id),
    );
    const rows = await tx.journalEntry.findMany({ where, select: SAVED_ENTRY_SELECT });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return order.map(({ id, payrollEmployee }) => {
      const row = byId.get(id);
      if (row === undefined || row.status !== EJournalEntryStatus.Draft) {
        throw new Error(`Entry ${id} of draft import ${payrollImportId} is not a draft`);
      }
      return { ...row, employeeCode: payrollEmployee?.code ?? '' };
    });
  }

  /** In the order of D-01: periods, accounts, fund sources, numbering rules. */
  private async lockCatalogues(
    tx: TTx,
    companyId: string,
    drafts: readonly IImportDraft[],
  ): Promise<IBatchFacts> {
    const periods = await this.catalog.lockPeriods(
      tx,
      companyId,
      uniqueIds(drafts.map(({ periodId }) => periodId)),
    );
    const closed = periods.find(({ isOpen }) => !isOpen);
    if (closed !== undefined) {
      throw journalEntryErrors.periodLocked(closed.startDate.slice(0, 7));
    }
    const lines = drafts.flatMap((draft) => draft.lines);
    const accounts = await this.catalog.readAccounts(
      tx,
      companyId,
      uniqueIds(lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    const cashSourceIds = uniqueIds(lines.map(({ fundSourceId }) => fundSourceId));
    await this.catalog.lockCashSources(tx, companyId, cashSourceIds);
    const numbering = await this.lockNumbering(tx, companyId, drafts);
    const references = await this.catalog.readLineReferences(tx, companyId, {
      partnerIds: uniqueIds(lines.map(({ partnerId }) => partnerId)),
      employeeIds: uniqueIds(lines.map(({ employeeId }) => employeeId)),
      departmentIds: uniqueIds(lines.map(({ departmentId }) => departmentId)),
      expenseItemIds: uniqueIds(lines.map(({ expenseItemId }) => expenseItemId)),
      projectIds: uniqueIds(lines.map(({ projectId }) => projectId)),
      projectSubItemIds: uniqueIds(lines.map(({ projectItemId }) => projectItemId)),
      cashSourceIds,
    });
    const { firstPeriodStart } = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    const voucherTypes = new Map<string, IPostingVoucherType | null>();
    for (const typeId of uniqueIds(drafts.map(({ documentTypeId }) => documentTypeId))) {
      voucherTypes.set(typeId, await this.catalog.findVoucherType(tx, companyId, typeId));
    }
    const activeCurrencies = new Set<string>();
    for (const code of uniqueIds(drafts.map(({ currencyCode }) => currencyCode))) {
      if (await this.catalog.isCurrencyActive(tx, code)) activeCurrencies.add(code);
    }
    return {
      periods: new Map(periods.map((period) => [period.id, period])),
      firstPeriodStart: firstPeriodStart === null ? null : fromDateColumn(firstPeriodStart),
      accounts,
      references,
      voucherTypes,
      activeCurrencies,
      ...numbering,
    };
  }

  private async lockNumbering(
    tx: TTx,
    companyId: string,
    drafts: readonly IImportDraft[],
  ): Promise<Pick<IBatchFacts, 'entryNumbering' | 'documentNumbering'>> {
    const [first] = drafts;
    if (first === undefined) {
      throw new Error('An import to post has no entry');
    }
    const asks = new Map(
      drafts.flatMap(({ documentTypeId, documentDate }) => {
        const key = documentKeyOf({ documentTypeId, documentDate });
        return key === null || documentDate === null
          ? []
          : [[key, { voucherTypeId: documentTypeId, date: fromDateColumn(documentDate) }] as const];
      }),
    );
    // The posting date of a draft of an import never changes: one for all.
    const [entryNumbering, ...documents] = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      [{ voucherTypeId: null, date: fromDateColumn(first.postingDate) }, ...asks.values()],
      { lock: true },
    );
    if (entryNumbering === undefined) {
      throw new Error('The catalogue gave no entry numbering');
    }
    const documentNumbering = new Map<string, INumberingLookup>();
    [...asks.keys()].forEach((key, index) => {
      const lookup = documents[index];
      if (lookup !== undefined) documentNumbering.set(key, lookup);
    });
    return { entryNumbering, documentNumbering };
  }

  /**
   * M-01: consecutive numbers for the documents without one, counted by the cycle of the document
   * date, on from the last number of that look in the books. Worked out before the checks, which
   * want a number, and written only if they pass; the books are held, so nobody takes one between.
   */
  private async planDocumentNumbers(
    tx: TTx,
    companyId: string,
    drafts: readonly IImportDraft[],
    { documentNumbering }: IBatchFacts,
  ): Promise<ReadonlyMap<string, IDocumentNumber>> {
    const planned = new Map<string, IDocumentNumber>();
    const waiting = new Map<string, IWaitingCycle>();
    for (const draft of drafts) {
      const lookup = documentNumbering.get(documentKeyOf(draft) ?? '');
      const { documentTypeId, documentDate } = draft;
      if (lookup === undefined || documentTypeId === null || documentDate === null) continue;
      if (isSystemNumbered(draft)) continue;
      const day = fromDateColumn(documentDate);
      const cycle = composeCycle(lookup.rule?.resetCycle ?? null, day, lookup.fiscalYear);
      const typed = typedNumberOf(draft);
      if (typed !== null) {
        planned.set(draft.id, { number: typed, sequenceId: null, cycleKey: cycle.key });
        continue;
      }
      const key = `${documentTypeId}:${cycle.key}`;
      const group = waiting.get(key) ?? { documentTypeId, cycle, draftIds: [] };
      waiting.set(key, { ...group, draftIds: [...group.draftIds, draft.id] });
    }
    const typedNumbers = new Set([...planned.values()].map(({ number }) => number));
    for (const { documentTypeId, cycle, draftIds } of waiting.values()) {
      const lastSeq = await this.findLastDocumentSeq(tx, companyId, documentTypeId, cycle);
      const numbers = composePayrollDocumentNumbers(draftIds.length, cycle, lastSeq, typedNumbers);
      draftIds.forEach((draftId, index) => {
        const number = numbers[index];
        if (number !== undefined) {
          planned.set(draftId, { number, sequenceId: null, cycleKey: cycle.key });
        }
      });
    }
    return planned;
  }

  /** The last number with the look of Finny's among the documents of the cycle in the books. */
  private async findLastDocumentSeq(
    tx: TTx,
    companyId: string,
    documentTypeId: string,
    cycle: INumberingCycle,
  ): Promise<number> {
    const { prefix, seqLength } = PAYROLL_DOCUMENT_FORMAT;
    const start = `${prefix}-${String(cycle.year).padStart(4, '0')}-`;
    const [last] = await tx.$queryRaw<{ seq: number | null }[]>`
      SELECT MAX(substr("documentNumber", ${start.length + 1}::integer)::integer) AS "seq"
      FROM "journal_entries"
      WHERE "companyId" = ${companyId} AND "documentTypeId" = ${documentTypeId}
        AND "documentCycleKey" = ${cycle.key}
        AND "documentNumber" ~ ${`^${start}[0-9]{${seqLength},8}$`}`;
    return last?.seq ?? 0;
  }

  /** 5a: the checks of a single posting on every draft; any issue stops them all. */
  private async findIssues(
    tx: TTx,
    companyId: string,
    drafts: readonly IImportDraft[],
    facts: IBatchFacts,
    planned: ReadonlyMap<string, IDocumentNumber>,
  ): Promise<IJournalIssue[]> {
    const issues: IJournalIssue[] = [];
    for (const draft of drafts) {
      const documentNumber = planned.get(draft.id)?.number ?? draft.documentNumber;
      const header = {
        postingDate: fromDateColumn(draft.postingDate),
        documentDate: draft.documentDate === null ? null : fromDateColumn(draft.documentDate),
        documentTypeId: draft.documentTypeId,
        documentNumberSource: draft.documentNumberSource,
        documentNumber,
        currencyCode: draft.currencyCode,
        inputMode: draft.inputMode,
      };
      const period = facts.periods.get(draft.periodId);
      if (period === undefined) {
        throw new Error(`The period of entry ${draft.id} is not of its company`);
      }
      const found = sortJournalIssues(
        mergeDocumentInfoIssues([
          ...findPostingIssues({
            entry: { ...header, lines: draft.lines.map(toLineInput) },
            origin: draft.origin,
            isReversal: false,
            period: { period, issue: null },
            firstPeriodStart: facts.firstPeriodStart,
            accounts: facts.accounts,
            references: facts.references,
            voucherType: facts.voucherTypes.get(draft.documentTypeId ?? '') ?? null,
            isCurrencyActive: facts.activeCurrencies.has(draft.currencyCode),
            saved: toSavedReferences(draft),
          }),
          ...(await this.findNumberIssues(tx, companyId, draft, facts)),
        ]),
      );
      issues.push(
        ...found.map((issue) => ({
          ...issue,
          entryId: draft.id,
          params: { ...issue.params, employeeCode: draft.employeeCode },
        })),
      );
    }
    return issues;
  }

  /** Only a number that is not Finny's own needs the database: one typed, or one of a sequence. */
  private async findNumberIssues(
    tx: TTx,
    companyId: string,
    draft: IImportDraft,
    { documentNumbering }: IBatchFacts,
  ): Promise<IJournalIssue[]> {
    const lookup = documentNumbering.get(documentKeyOf(draft) ?? '');
    const { documentTypeId, documentDate } = draft;
    if (lookup === undefined || documentTypeId === null || documentDate === null) return [];
    if (!isSystemNumbered(draft) && typedNumberOf(draft) === null) return [];
    return this.numbering.findDocumentNumberIssues(tx, companyId, {
      entryId: draft.id,
      origin: draft.origin,
      source: draft.documentNumberSource,
      documentTypeId,
      documentDate: fromDateColumn(documentDate),
      documentNumber: draft.documentNumber,
      lookup,
      posting: true,
    });
  }

  /** Steps 5 to 7 of 5.2: the document numbers, one run of entry numbers, then the checksums. */
  private async giveNumbers(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    drafts: readonly IImportDraft[],
    { entryNumbering, documentNumbering, references }: IBatchFacts,
    planned: ReadonlyMap<string, IDocumentNumber>,
  ): Promise<IPostedValues[]> {
    const documents = new Map(planned);
    for (const draft of drafts.filter(isSystemNumbered)) {
      const lookup = documentNumbering.get(documentKeyOf(draft) ?? '');
      const { documentTypeId, documentDate } = draft;
      if (lookup === undefined || documentTypeId === null || documentDate === null) continue;
      documents.set(
        draft.id,
        await this.numbering.issueDocumentNumber(tx, companyId, {
          documentTypeId,
          documentDate: fromDateColumn(documentDate),
          lookup,
          at,
        }),
      );
    }
    const [first] = drafts;
    const entryNumbers =
      first === undefined
        ? []
        : await this.numbering.issueEntryNumbers(tx, companyId, {
            postingDate: fromDateColumn(first.postingDate),
            lookup: entryNumbering,
            count: drafts.length,
            at,
          });
    return drafts.map((draft, index) => {
      const document = documents.get(draft.id);
      const issued = entryNumbers[index];
      if (document === undefined || issued === undefined) {
        throw new Error(`Entry ${draft.id} passed the checks without its numbers`);
      }
      const checksum = computeEntryChecksum(
        {
          ...draft,
          entryNumber: issued.number,
          entryNumberSeq: issued.seq,
          documentNumber: document.number,
          documentSequenceId: document.sequenceId,
          documentCycleKey: document.cycleKey,
          postedById: actorId,
          postedAt: at,
        },
        draft.lines.map((line) => ({ ...line, ...postingValuesOf(line, references) })),
      );
      return {
        id: draft.id,
        entryNumber: issued.number,
        entryNumberSeq: issued.seq,
        document,
        checksum,
      };
    });
  }

  /**
   * QT-05, QT-13, as `postingValuesOf` gave them to the checksums, and the name of each employee
   * (FIN-01 QT-21 l), which the checksums leave out: one statement a partner, an item, and
   * one for every name.
   */
  private async keepPostingValues(
    tx: TTx,
    drafts: readonly IImportDraft[],
    { partners, expenseItems }: ILineReferences,
  ): Promise<void> {
    const journalEntryId = { in: drafts.map(({ id }) => id) };
    for (const [partnerId, { code }] of partners) {
      await tx.journalEntryLine.updateMany({
        where: { journalEntryId, partnerId },
        data: { partnerCodeAtPosting: code },
      });
    }
    for (const [expenseItemId, { isDeductible }] of expenseItems) {
      await tx.journalEntryLine.updateMany({
        where: { journalEntryId, expenseItemId },
        data: { deductibleAtPosting: isDeductible },
      });
    }
    const nameChanges = await this.postingNames.findLastChanges(
      tx,
      drafts.flatMap(({ lines }) => lines.map(({ employeeId }) => employeeId)),
    );
    if (nameChanges.size > 0) {
      await tx.$executeRaw`
        UPDATE "journal_entry_lines" AS l
        SET "employeeNameLogSeq" = c."seq"
        FROM unnest(${[...nameChanges.keys()]}::text[], ${[...nameChanges.values()]}::integer[])
          AS c("employeeId", "seq")
        WHERE l."journalEntryId" = ANY(${drafts.map(({ id }) => id)})
          AND l."employeeId" = c."employeeId"`;
    }
  }

  /** Steps 7 and 12 of 5.2 for every entry, in one UPDATE. */
  private async markPosted(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    posted: readonly IPostedValues[],
  ): Promise<void> {
    const moved = await tx.$executeRaw`
      UPDATE "journal_entries" AS "entry"
      SET "status" = 'POSTED',
        "entryNumber" = "given"."entryNumber",
        "entryNumberSeq" = "given"."entryNumberSeq",
        "documentNumber" = "given"."documentNumber",
        "documentSequenceId" = "given"."documentSequenceId",
        "documentCycleKey" = "given"."documentCycleKey",
        "expectedDocumentNumber" = NULL,
        "checksum" = "given"."checksum",
        "checksumVersion" = ${CHECKSUM_VERSION}::smallint,
        "postedById" = ${actorId},
        "postedAt" = ${at},
        "updatedById" = ${actorId},
        "updatedAt" = ${at},
        "version" = "entry"."version" + 1
      FROM UNNEST(
        ${posted.map(({ id }) => id)}::text[],
        ${posted.map(({ entryNumber }) => entryNumber)}::text[],
        ${posted.map(({ entryNumberSeq }) => entryNumberSeq)}::integer[],
        ${posted.map(({ document }) => document.number)}::text[],
        ${posted.map(({ document }) => document.sequenceId)}::text[],
        ${posted.map(({ document }) => document.cycleKey)}::text[],
        ${posted.map(({ checksum }) => checksum)}::text[]
      ) AS "given" ("id", "entryNumber", "entryNumberSeq", "documentNumber",
        "documentSequenceId", "documentCycleKey", "checksum")
      WHERE "entry"."id" = "given"."id" AND "entry"."companyId" = ${companyId}
        AND "entry"."status" = 'DRAFT'`;
    if (moved !== posted.length) {
      throw new Error(`Only ${moved} of ${posted.length} locked drafts could be posted`);
    }
  }

  /** Step 9 of 5.2. The lines of an import touch no cash; a draft edited by hand may. */
  private async rebuildCashFlow(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    drafts: readonly IImportDraft[],
    accounts: ReadonlyMap<string, IPostingAccount>,
  ): Promise<void> {
    const withCash = drafts.filter(({ lines }) =>
      lines.some(({ accountId }) => isCashAccount(accounts.get(accountId)?.code ?? '')),
    );
    for (const { id, currencyCode, templateId } of withCash) {
      await this.cashFlow.rebuild(tx, companyId, id, {
        currencyCode,
        templateId,
        isReversal: false,
        choices: [],
        keepSavedChoices: true,
        actorId,
        at,
      });
    }
  }

  private async markImportPosted(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { id, version }: { id: string; version: number },
    posted: readonly IPostedValues[],
  ): Promise<IAuditEntry> {
    const moved = await tx.payrollImport.updateMany({
      where: { id, companyId, status: EPayrollImportStatus.Draft, version },
      data: {
        status: EPayrollImportStatus.Posted,
        postedById: actorId,
        postedAt: at,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The locked import ${id} could not be posted`);
    }
    return {
      action: EAuditAction.Post,
      objectType: EAuditObjectType.PayrollImport,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status: EPayrollImportStatus.Draft, version },
      after: {
        status: EPayrollImportStatus.Posted,
        entryCount: posted.length,
        entryNumbers: this.rangeOf(posted),
      },
    };
  }

  private rangeOf(posted: readonly IPostedValues[]): IPostedPayrollImport['entryNumbers'] {
    const [first] = posted;
    const last = posted.at(-1);
    if (first === undefined || last === undefined) {
      throw new Error('An import to post has no entry');
    }
    return { first: first.entryNumber, last: last.entryNumber };
  }

  /** Data-design section 6: a line per entry, as a single posting leaves. */
  private composeEntryAudits(
    { companyId, actorId }: IPayrollImportActor,
    drafts: readonly IImportDraft[],
    posted: readonly IPostedValues[],
    { accounts }: IBatchFacts,
  ): IAuditEntry[] {
    return drafts.flatMap((draft, index) => {
      const values = posted[index];
      if (values === undefined) return [];
      return [
        composePostAudit(draft, {
          companyId,
          actorId,
          entryNumber: values.entryNumber,
          documentNumber: values.document.number,
          isDocumentNumberTyped: typedNumberOf(draft) !== null,
          // The file of the import stands for a file of the entry (QT-82 i).
          isAttachmentMissing: false,
          accounts,
        }),
      ];
    });
  }
}

/** The drafts that wait for a number of one document type and cycle. */
interface IWaitingCycle {
  documentTypeId: string;
  cycle: INumberingCycle;
  draftIds: string[];
}

/** What a line pointed to when it was posted: the code of its partner, whether its cost counts. */
const postingValuesOf = (
  { partnerId, expenseItemId }: Pick<TSavedEntry['lines'][number], 'partnerId' | 'expenseItemId'>,
  { partners, expenseItems }: ILineReferences,
) => ({
  partnerCodeAtPosting: (partnerId === null ? undefined : partners.get(partnerId))?.code ?? null,
  deductibleAtPosting:
    (expenseItemId === null ? undefined : expenseItems.get(expenseItemId))?.isDeductible ?? null,
});
