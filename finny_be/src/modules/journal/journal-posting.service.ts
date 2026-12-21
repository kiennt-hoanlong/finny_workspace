import {
  ACCOUNTING_CURRENCY,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EDocumentNumberSource,
  EJournalBlockerCode,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EManualEntryControl,
  EMissingAttachmentReason,
  IJournalIssue,
  IJournalNotice,
  IPostedJournalEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { fromDateColumn } from '../../database/date-column';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { JournalAmendCheckService } from './journal-amend-check.service';
import { findMissingAttachmentReasons } from './journal-attachment.rules';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { CHECKSUM_VERSION, computeEntryChecksum } from './journal-entry-checksum.rules';
import { findEntryRateIssues, mergeDocumentInfoIssues } from './journal-entry-draft.rules';
import { JournalEntryReadService } from './journal-entry-read.service';
import { SAVED_ENTRY_SELECT, toIssueLine, TSavedEntry } from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { IReversalOriginal } from './journal-issue.entry.rules';
import { findPostingIssues, sortJournalIssues } from './journal-issue.rules';
import { composeCycle } from './journal-numbering.rules';
import { IPostingNumbering, JournalNumberingService } from './journal-numbering.service';
import { JournalReversalNoticeService } from './journal-reversal-notice.service';
import { LedgerBalanceService } from './ledger-balance.service';
import {
  ILineReferences,
  IPostingAccount,
  IPostingPeriod,
  LedgerCatalogService,
} from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';

type TTx = Prisma.TransactionClient;

/** Who posts, and when: one moment for every column the posting writes. */
interface IPostingActor {
  companyId: string;
  actorId: string;
  at: Date;
}

/** What the catalogues said of the entry under the locks of step 3. */
interface IPostingFacts {
  period: IPostingPeriod;
  accounts: Map<string, IPostingAccount>;
  references: ILineReferences;
  numbering: IPostingNumbering;
}

/** The original of a reversal, read under the lock of its row (data-design 5.2 steps 4 and 11). */
interface ILockedOriginal extends IReversalOriginal {
  id: string;
  version: number;
  /** The fiscal year a reversal of it goes to (QT-24.1); `null` when the company has none today. */
  reversalYearId: string | null;
  reversalYear: number;
}

/** The numbers step 5 and 6 give. */
interface IPostingNumbers {
  entryNumber: string;
  entryNumberSeq: number;
  documentNumber: string;
  documentSequenceId: string | null;
  documentCycleKey: string;
  notices: IJournalNotice[];
}

const unique = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id): id is string => id !== null)),
];

/**
 * Posting a saved draft (UC 4.4, data-design 5.2), always inside `LedgerWriteService.run`: the lock
 * of the books first, then the entry row, then the period, the accounts, the fund sources and the
 * numbering rules (D-01). Every check runs on rows read under those locks; numbers are given only
 * once every check passed, so a refused posting gives none back (D-04).
 */
@Injectable()
export class JournalPostingService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly catalog: LedgerCatalogService,
    private readonly numbering: JournalNumberingService,
    private readonly balances: LedgerBalanceService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly read: JournalEntryReadService,
    private readonly amendCheck: JournalAmendCheckService,
    private readonly suggestionStats: PostingSuggestionStatsService,
    private readonly reversalNotice: JournalReversalNoticeService,
  ) {}

  /** Route 2.1: posts a saved draft, then answers it as its author now reads it. */
  async postEntry(
    user: IAuthUser,
    ask: { id: string; version: number },
    audit: IAuditContext,
  ): Promise<IPostedJournalEntry> {
    const notices = await this.post(workingCompanyOf(user), ask, audit, user.id);
    return { entry: await this.read.readView(user, ask.id), notices };
  }

  /** The posting itself: route 2.1, and the second transaction of "Lưu và ghi sổ" (5.3). */
  async post(
    companyId: string,
    ask: { id: string; version: number },
    audit: IAuditContext,
    actorId: string,
  ): Promise<IJournalNotice[]> {
    return this.ledger.run(companyId, { audit }, async (tx) => {
      const actor: IPostingActor = { companyId, actorId, at: new Date() };
      const { notices, auditEntries, noticeIds } = await this.postLocked(tx, actor, ask);
      return { result: notices, auditEntries, noticeIds };
    });
  }

  private async postLocked(
    tx: TTx,
    actor: IPostingActor,
    ask: { id: string; version: number },
  ): Promise<{ notices: IJournalNotice[]; auditEntries: IAuditEntry[]; noticeIds: string[] }> {
    // Step 1: the entry row FOR UPDATE before any of its lines is read.
    await this.ledger.lockEntries(tx, actor.companyId, [ask.id]);
    const entry = await this.readLockedEntry(tx, actor.companyId, ask);
    // A reversal: its original row too, since step 11 changes it. Every write of the books waits
    // on the lock of the books first, so taking it after the reversal's own row deadlocks nobody.
    const original = await this.lockOriginal(tx, actor.companyId, entry);
    // Step 2: refused at once, nothing gathered.
    await this.assertCompanyCanPost(tx, actor.companyId);
    const facts = await this.lockCatalogues(tx, actor.companyId, entry);
    // Step 4: every issue at once.
    const issues = await this.findIssues(tx, actor.companyId, entry, facts, original);
    if (issues.length > 0) {
      throw journalEntryErrors.postBlocked(issues);
    }
    const numbers = await this.giveNumbers(tx, actor, entry, facts.numbering);
    // Step 7: what the line pointed to when it was posted, kept for good.
    await this.keepPostingValues(tx, entry, facts.references);
    const lines = await tx.journalEntryLine.findMany({
      where: { journalEntryId: entry.id },
      orderBy: { lineNo: 'asc' },
      select: SAVED_ENTRY_SELECT.lines.select,
    });
    const checksum = computeEntryChecksum(
      {
        ...entry,
        entryNumber: numbers.entryNumber,
        entryNumberSeq: numbers.entryNumberSeq,
        documentNumber: numbers.documentNumber,
        documentSequenceId: numbers.documentSequenceId,
        documentCycleKey: numbers.documentCycleKey,
        postedById: actor.actorId,
        postedAt: actor.at,
      },
      lines,
    );
    // Steps 7 and 12 in one UPDATE: the CHECKs of the table want a posted entry with its numbers.
    const moved = await tx.journalEntry.updateMany({
      where: { id: entry.id, status: EJournalEntryStatus.Draft, version: entry.version },
      data: {
        status: EJournalEntryStatus.Posted,
        entryNumber: numbers.entryNumber,
        entryNumberSeq: numbers.entryNumberSeq,
        documentNumber: numbers.documentNumber,
        documentSequenceId: numbers.documentSequenceId,
        documentCycleKey: numbers.documentCycleKey,
        expectedDocumentNumber: null,
        postedById: actor.actorId,
        postedAt: actor.at,
        updatedById: actor.actorId,
        checksum,
        checksumVersion: CHECKSUM_VERSION,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The locked draft ${entry.id} could not be posted`);
    }
    // Step 8.
    await this.balances.applyEntries(tx, {
      companyId: actor.companyId,
      entryIds: [entry.id],
      accounts: facts.accounts,
      sign: 1,
      at: actor.at,
    });
    // Step 9: built again from the mapping in force, keeping the indicators chosen on the draft; a
    // reversal copies the cash lines of its original, turned around (QT-78 f).
    if (original === null) {
      await this.cashFlow.rebuild(tx, actor.companyId, entry.id, {
        templateId: entry.templateId,
        choices: [],
        keepSavedChoices: true,
        actorId: actor.actorId,
        at: actor.at,
      });
    } else {
      await this.cashFlow.copyReversed(tx, actor.companyId, {
        originalId: original.id,
        reversalId: entry.id,
      });
    }
    // Step 10: what route 1.7 suggests from (QT-43 b). A reversal itself never counts (the service
    // skips it); it takes its original's pairs away.
    await this.suggestionStats.apply(tx, {
      companyId: actor.companyId,
      entryId: original === null ? entry.id : original.id,
      sign: original === null ? 1 : -1,
      at: actor.at,
    });
    const reversed = original === null ? [] : [await this.markReversed(tx, actor, entry, original)];
    // Step 13: sent once all of this is saved.
    const noticeIds =
      original === null || original.entryNumber === null
        ? []
        : await this.reversalNotice.record(tx, {
            companyId: actor.companyId,
            originalNumber: original.entryNumber,
            reversalNumber: numbers.entryNumber,
            postingDate: entry.postingDate,
            authorId: entry.createdById,
            posterId: actor.actorId,
            at: actor.at,
          });
    const missing = await this.findMissingAttachment(tx, entry, facts);
    return {
      notices: [...numbers.notices, ...missing.notices],
      auditEntries: [
        this.composeAuditEntry(actor, entry, numbers, facts, missing.reasons),
        ...reversed,
      ],
      noticeIds,
    };
  }

  /**
   * Step 11 (QT-21 b, c): the original goes to REVERSED with who changed it last, nothing else of it
   * touched. The condition on its status refuses a race the lock should already have kept out.
   */
  private async markReversed(
    tx: TTx,
    actor: IPostingActor,
    entry: TSavedEntry,
    original: ILockedOriginal,
  ): Promise<IAuditEntry> {
    const moved = await tx.journalEntry.updateMany({
      where: { id: original.id, companyId: actor.companyId, status: EJournalEntryStatus.Posted },
      data: {
        status: EJournalEntryStatus.Reversed,
        updatedById: actor.actorId,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The original ${original.id} of reversal ${entry.id} is no longer posted`);
    }
    return {
      action: EAuditAction.Reverse,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: original.id,
      companyId: actor.companyId,
      before: { status: EJournalEntryStatus.Posted, version: original.version },
      after: { status: EJournalEntryStatus.Reversed, reversalEntryId: entry.id },
    };
  }

  /**
   * The original of a reversal, its row held FOR UPDATE, and the fiscal year a reversal of it goes
   * to (QT-24.1): its own while its financial statements are not issued, else the year of today
   * (M-11). `null` for any other entry.
   */
  private async lockOriginal(
    tx: TTx,
    companyId: string,
    entry: TSavedEntry,
  ): Promise<ILockedOriginal | null> {
    if (entry.kind !== EJournalEntryKind.Reversal || entry.reversesEntryId === null) {
      return null;
    }
    await this.ledger.lockEntries(tx, companyId, [entry.reversesEntryId]);
    const row = await tx.journalEntry.findFirst({
      where: { id: entry.reversesEntryId, companyId },
      select: {
        id: true,
        status: true,
        entryNumber: true,
        version: true,
        fiscalYear: { select: { id: true, year: true, fsIssuedOn: true } },
      },
    });
    if (row === null) {
      throw new Error(`The original of reversal ${entry.id} is not of its company`);
    }
    const { fiscalYear } = row;
    const target = await this.amendCheck.findReversalYear(tx, companyId, {
      id: fiscalYear.id,
      year: fiscalYear.year,
      statementsIssuedOn:
        fiscalYear.fsIssuedOn === null ? null : fromDateColumn(fiscalYear.fsIssuedOn),
    });
    return {
      id: row.id,
      status: row.status,
      entryNumber: row.entryNumber,
      version: row.version,
      reversalYearId: target.id,
      reversalYear: target.year,
    };
  }

  private async readLockedEntry(
    tx: TTx,
    companyId: string,
    ask: { id: string; version: number },
  ): Promise<TSavedEntry> {
    const entry = await tx.journalEntry.findFirst({
      where: { id: ask.id, companyId },
      select: SAVED_ENTRY_SELECT,
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    if (entry.status !== EJournalEntryStatus.Draft) {
      throw journalEntryErrors.notDraft(entry.status, entry.entryNumber);
    }
    if (entry.version !== ask.version) {
      throw journalEntryErrors.stale();
    }
    if (entry.payrollImportId !== null) {
      throw journalEntryErrors.inPayrollImport();
    }
    return entry;
  }

  /**
   * Step 2 (G2): an inactive company, or one without its chief accountant (QT-65). An amendment
   * asks it too (data-design 5.4 step 3).
   */
  async assertCompanyCanPost(tx: TTx, companyId: string): Promise<void> {
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { status: true, chiefAccountantId: true },
    });
    if (company.status !== ECompanyStatus.Active) {
      throw journalEntryErrors.companyInactive();
    }
    const holdsRole =
      company.chiefAccountantId !== null &&
      (await tx.userCompanyRole.count({
        where: {
          companyId,
          userId: company.chiefAccountantId,
          role: ECompanyRole.ChiefAccountant,
        },
      })) > 0;
    if (!holdsRole) {
      throw journalEntryErrors.chiefAccountantMissing();
    }
  }

  /** Step 3, in the order of D-01: period, accounts, fund sources, numbering rules. */
  private async lockCatalogues(
    tx: TTx,
    companyId: string,
    entry: TSavedEntry,
  ): Promise<IPostingFacts> {
    const [period] = await this.catalog.lockPeriods(tx, companyId, [entry.periodId]);
    if (period === undefined) {
      throw new Error(`The period of entry ${entry.id} is not of its company`);
    }
    if (!period.isOpen) {
      throw journalEntryErrors.periodLocked(period.startDate.slice(0, 7));
    }
    const accounts = await this.catalog.readAccounts(
      tx,
      companyId,
      unique(entry.lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    const cashSourceIds = unique(entry.lines.map(({ fundSourceId }) => fundSourceId));
    await this.catalog.lockCashSources(tx, companyId, cashSourceIds);
    const numbering = await this.numbering.lockNumbering(tx, companyId, {
      postingDate: fromDateColumn(entry.postingDate),
      documentTypeId: entry.documentTypeId,
      documentDate: entry.documentDate === null ? null : fromDateColumn(entry.documentDate),
    });
    const references = await this.catalog.readLineReferences(tx, companyId, {
      partnerIds: unique(entry.lines.map(({ partnerId }) => partnerId)),
      employeeIds: unique(entry.lines.map(({ employeeId }) => employeeId)),
      departmentIds: unique(entry.lines.map(({ departmentId }) => departmentId)),
      expenseItemIds: unique(entry.lines.map(({ expenseItemId }) => expenseItemId)),
      projectIds: unique(entry.lines.map(({ projectId }) => projectId)),
      projectSubItemIds: unique(entry.lines.map(({ projectItemId }) => projectItemId)),
      cashSourceIds,
    });
    return { period, accounts, references, numbering };
  }

  /** Step 4: the checks of UC 4.4 steps 3 to 6 and the blocking ones of 5.1, all ERROR. */
  private async findIssues(
    tx: TTx,
    companyId: string,
    entry: TSavedEntry,
    facts: IPostingFacts,
    original: ILockedOriginal | null,
  ): Promise<IJournalIssue[]> {
    const postingDate = fromDateColumn(entry.postingDate);
    const documentDate = entry.documentDate === null ? null : fromDateColumn(entry.documentDate);
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    const voucherType =
      entry.documentTypeId === null
        ? null
        : await this.catalog.findVoucherType(tx, companyId, entry.documentTypeId);
    const header = {
      postingDate,
      documentDate,
      documentTypeId: entry.documentTypeId,
      documentNumberSource: entry.documentNumberSource,
      documentNumber: entry.documentNumber,
      currencyCode: entry.currencyCode,
      exchangeRate: entry.exchangeRate.toFixed(6),
      inputMode: entry.inputMode,
    };
    const entryIssues = findPostingIssues({
      entry: { ...header, lines: entry.lines.map(toIssueLine) },
      origin: entry.origin,
      reversalOf: original,
      period: { period: facts.period, issue: null },
      firstPeriodStart:
        company.firstPeriodStart === null ? null : fromDateColumn(company.firstPeriodStart),
      accounts: facts.accounts,
      references: facts.references,
      voucherType,
    });
    const { document } = facts.numbering;
    const numberIssues =
      entry.documentTypeId === null || documentDate === null || document === null
        ? []
        : await this.numbering.findDocumentNumberIssues(tx, companyId, {
            entryId: entry.id,
            origin: entry.origin,
            source: entry.documentNumberSource,
            documentTypeId: entry.documentTypeId,
            documentDate,
            documentNumber: entry.documentNumber,
            lookup: document,
            posting: true,
          });
    return sortJournalIssues(
      mergeDocumentInfoIssues([
        ...entryIssues,
        ...findEntryRateIssues(header),
        ...numberIssues,
        ...this.findReversalYearIssues(facts.period, original),
      ]),
    );
  }

  /** Step 4 for a reversal: the year its date falls in is the one QT-24.1 sends it to. */
  private findReversalYearIssues(
    period: IPostingPeriod,
    original: ILockedOriginal | null,
  ): IJournalIssue[] {
    if (original === null || period.fiscalYear.id === original.reversalYearId) {
      return [];
    }
    return [
      {
        code: EJournalBlockerCode.PostingDateOtherFiscalYear,
        severity: EJournalIssueSeverity.Error,
        field: 'postingDate',
        params: { fiscalYear: original.reversalYear },
      },
    ];
  }

  /** Steps 5 and 6: the document number (QT-10), then the entry number (D-04). */
  private async giveNumbers(
    tx: TTx,
    actor: IPostingActor,
    entry: TSavedEntry,
    numbering: IPostingNumbering,
  ): Promise<IPostingNumbers> {
    const { documentTypeId, documentDate } = entry;
    const { document } = numbering;
    if (documentTypeId === null || documentDate === null || document === null) {
      throw new Error(`Entry ${entry.id} passed the checks without its document`);
    }
    const day = fromDateColumn(documentDate);
    const notices: IJournalNotice[] = [];
    let documentNumber = entry.documentNumber ?? '';
    let documentSequenceId: string | null = null;
    let documentCycleKey = composeCycle(
      document.rule?.resetCycle ?? null,
      day,
      document.fiscalYear,
    ).key;
    if (entry.documentNumberSource === EDocumentNumberSource.System) {
      const issued = await this.numbering.issueDocumentNumber(tx, actor.companyId, {
        documentTypeId,
        documentDate: day,
        lookup: document,
        at: actor.at,
      });
      documentNumber = issued.number;
      documentSequenceId = issued.sequenceId;
      documentCycleKey = issued.cycleKey;
      const expected = entry.expectedDocumentNumber;
      // UC 4.4 exception 5c: someone took the number the form showed.
      if (expected !== null && expected !== issued.number) {
        notices.push({
          code: EJournalNoticeCode.DocumentNumberReassigned,
          params: { expectedNumber: expected, assignedNumber: issued.number },
        });
      }
    }
    const [issuedEntry] = await this.numbering.issueEntryNumbers(tx, actor.companyId, {
      postingDate: fromDateColumn(entry.postingDate),
      lookup: numbering.entry,
      count: 1,
      at: actor.at,
    });
    if (issuedEntry === undefined) {
      throw new Error('No entry number was given');
    }
    return {
      entryNumber: issuedEntry.number,
      entryNumberSeq: issuedEntry.seq,
      documentNumber,
      documentSequenceId,
      documentCycleKey,
      notices,
    };
  }

  /** QT-05, QT-13: the code of the partner and whether the cost is deductible, at posting. */
  private async keepPostingValues(
    tx: TTx,
    entry: TSavedEntry,
    references: ILineReferences,
  ): Promise<void> {
    for (const line of entry.lines) {
      const partner = line.partnerId === null ? undefined : references.partners.get(line.partnerId);
      const item =
        line.expenseItemId === null ? undefined : references.expenseItems.get(line.expenseItemId);
      if (partner === undefined && item === undefined) continue;
      await tx.journalEntryLine.update({
        where: { id: line.id },
        data: {
          partnerCodeAtPosting: partner?.code ?? null,
          deductibleAtPosting: item?.isDeductible ?? null,
        },
      });
    }
  }

  /** UC 4.4 steps 7a to 7c: the entry is posted all the same, with a notice (QT-11 e). */
  private async findMissingAttachment(
    tx: TTx,
    entry: TSavedEntry,
    facts: IPostingFacts,
  ): Promise<{ notices: IJournalNotice[]; reasons: EMissingAttachmentReason[] }> {
    const [attachedFileCount, rules] = await Promise.all([
      tx.journalEntryAttachment.count({
        where: { journalEntryId: entry.id, detachedAt: null },
      }),
      entry.documentTypeId === null
        ? Promise.resolve(null)
        : this.catalog.findVoucherType(tx, entry.companyId, entry.documentTypeId),
    ]);
    const reasons = findMissingAttachmentReasons({
      origin: entry.origin,
      isFileAskedByDocumentType: rules?.attachmentRequired ?? false,
      lines: entry.lines.map((line) => ({
        manualEntryControl:
          facts.accounts.get(line.accountId)?.manualControl ?? EManualEntryControl.Free,
        rateType: line.rateType,
      })),
      attachedFileCount,
    });
    if (reasons.length === 0) {
      return { notices: [], reasons };
    }
    return {
      reasons,
      notices: [
        {
          code: EJournalNoticeCode.MissingAttachment,
          params: {
            reasons,
            accountCodes: reasons.includes(EMissingAttachmentReason.SensitiveAccount)
              ? this.sensitiveAccountCodes(entry, facts)
              : [],
          },
        },
      ],
    };
  }

  private sensitiveAccountCodes(entry: TSavedEntry, facts: IPostingFacts): string[] {
    const codes = entry.lines.flatMap((line) => {
      const account = facts.accounts.get(line.accountId);
      return account?.manualControl === EManualEntryControl.Sensitive ? [account.code] : [];
    });
    return [...new Set(codes)].sort();
  }

  /** Data-design section 6: the posting with its flags of exception. */
  private composeAuditEntry(
    actor: IPostingActor,
    entry: TSavedEntry,
    numbers: IPostingNumbers,
    facts: IPostingFacts,
    missingAttachmentReasons: readonly EMissingAttachmentReason[],
  ): IAuditEntry {
    const isManualNumber = entry.documentNumberSource === EDocumentNumberSource.Manual;
    return {
      action: EAuditAction.Post,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: entry.id,
      companyId: actor.companyId,
      before: { status: entry.status, version: entry.version },
      after: {
        status: EJournalEntryStatus.Posted,
        entryNumber: numbers.entryNumber,
        documentNumber: numbers.documentNumber,
        kind: entry.kind,
        origin: entry.origin,
        reversesEntryId: entry.reversesEntryId,
        reversalBasis: entry.reversalBasis,
        initiatedBy: actor.actorId,
        missingAttachment: missingAttachmentReasons.length > 0,
        manualDocumentNumber: isManualNumber
          ? { number: numbers.documentNumber, documentTypeId: entry.documentTypeId }
          : null,
        sensitiveAccounts: this.sensitiveAccountCodes(entry, facts),
        // The book rate is not worked out until route 1.8: nothing can be typed over it yet.
        bookRateOverridden: null,
        manualExchangeRate:
          entry.currencyCode === ACCOUNTING_CURRENCY
            ? null
            : { currencyCode: entry.currencyCode, rate: entry.exchangeRate.toFixed(6) },
      },
    };
  }
}
