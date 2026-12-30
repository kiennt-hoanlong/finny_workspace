import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EDocumentNumberSource,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueSeverity,
  EManualEntryControl,
  EMissingAttachmentReason,
  IJournalIssue,
  IJournalNotice,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { fromDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { EntryImportLinesService } from './entry-import-lines.service';
import { keepMarksOfBoxes } from './entry-import-mark.rules';
import { findMissingAttachmentReasons } from './journal-attachment.rules';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { findDeductible } from './journal-deductible.rules';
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
import { composeCycle } from './journal-numbering.rules';
import { IPostingNumbering, JournalNumberingService } from './journal-numbering.service';
import { composePostAudit } from './journal-posting-audit';
import {
  composeAttachmentNotices,
  composeNumberNotices,
  composeRepeatedNumberNotices,
} from './journal-posting-notice.rules';
import { JournalRestatementService } from './journal-restatement.service';
import { JournalReversalNoticeService } from './journal-reversal-notice.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { isAttachmentRequired } from './ledger-catalog.rules';
import {
  ILineReferences,
  IPostingAccount,
  IPostingPeriod,
  LedgerCatalogService,
} from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';
import { composePaidIssue } from './payroll-import-paid.rules';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import { maskDraftIssues } from './payroll-import-posting.rules';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** Who posts, and when: one moment for every column the posting writes. */
export interface IPostingActor {
  companyId: string;
  actorId: string;
  at: Date;
}

/** A draft to post, at the version its page read. */
export interface IDraftToPost {
  id: string;
  version: number;
  /** It says of someone's pay what whoever posts it may not see (`hidesPay`, QT-59 d). */
  isPayHidden: boolean;
}

/** What the catalogues said of the entry under the locks of step 3. */
interface IPostingFacts {
  period: IPostingPeriod;
  accounts: Map<string, IPostingAccount>;
  references: ILineReferences;
  numbering: IPostingNumbering;
}

/** The original of a reversal, read by the caller under the lock of its row. */
export interface IReversedOriginal {
  id: string;
  version: number;
  entryNumber: string | null;
}

/** What a posting leaves for the end of its transaction, and tells its author. */
export interface IPostingOutcome {
  notices: IJournalNotice[];
  auditEntries: IAuditEntry[];
  noticeIds: string[];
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

const partnerIdsOf = ({ lines }: Pick<TSavedEntry, 'lines'>): string[] =>
  uniqueIds(lines.map(({ partnerId }) => partnerId));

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
    private readonly suggestionStats: PostingSuggestionStatsService,
    private readonly reversalNotice: JournalReversalNoticeService,
    private readonly postingNames: EmployeePostingNameService,
    private readonly restatement: JournalRestatementService,
    private readonly importLines: EntryImportLinesService,
    private readonly payments: PayrollImportPaidService,
  ) {}

  /** The posting itself: route 2.1, and the second transaction of "Lưu và ghi sổ" (5.3). */
  async post(
    companyId: string,
    ask: IDraftToPost,
    audit: IAuditContext,
    actorId: string,
  ): Promise<IJournalNotice[]> {
    return this.ledger.run(companyId, { audit }, async (tx) => {
      const actor: IPostingActor = { companyId, actorId, at: new Date() };
      const { notices, auditEntries, noticeIds } = await this.postLocked(tx, actor, ask, null);
      return { result: notices, auditEntries, noticeIds };
    });
  }

  /**
   * QT-21: posts the reversal the caller has just written in the same transaction, and marks its
   * original as reversed. The caller holds the row of the original, and checked the date.
   */
  async postReversal(
    tx: TTx,
    actor: IPostingActor,
    reversal: { id: string; version: number },
    original: IReversedOriginal,
  ): Promise<IPostingOutcome> {
    // Reversing takes the right to post, which only the accountants hold: they see pay.
    return this.postLocked(tx, actor, { ...reversal, isPayHidden: false }, original);
  }

  /** `original`: the one a reversal turns around; `null` for any other entry. */
  private async postLocked(
    tx: TTx,
    actor: IPostingActor,
    { isPayHidden, ...ask }: IDraftToPost,
    original: IReversedOriginal | null,
  ): Promise<IPostingOutcome> {
    // Step 1: the entry row FOR UPDATE before any of its lines is read.
    const entry = await this.lockDraft(tx, actor.companyId, ask);
    if (entry.payrollImportId !== null) {
      // `PayrollImportPostingService` posts it: it numbers the document, and its import follows.
      throw journalEntryErrors.inPayrollImport();
    }
    if (original === null && entry.kind === EJournalEntryKind.Reversal) {
      throw journalEntryErrors.reversalDraft();
    }
    // Step 2: refused at once, nothing gathered.
    await this.assertCompanyCanPost(tx, actor.companyId);
    const facts = await this.lockCatalogues(tx, actor.companyId, entry);
    // Step 4: every issue at once.
    const issues = sortJournalIssues([
      ...(await this.findIssues(tx, actor.companyId, entry, facts, original !== null)),
      ...(await this.findPaidIssues(tx, entry)),
    ]);
    if (issues.length > 0) {
      throw journalEntryErrors.postBlocked(
        maskDraftIssues(issues, { canSeePayroll: !isPayHidden }),
      );
    }
    const numbers = await this.giveNumbers(tx, actor, entry, facts.numbering);
    // UC 4.17, 5d: an entry of a catch-up file gets the due dates left out of it.
    const dueDates = await this.importLines.findDueDates(tx, actor.companyId, [entry]);
    await this.importLines.writeDueDates(tx, dueDates);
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
        currencyCode: entry.currencyCode,
        templateId: entry.templateId,
        isReversal: false,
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
            posterId: actor.actorId,
            at: actor.at,
          });
    const missingReasons = await this.findMissingAttachment(tx, entry, facts);
    return {
      notices: [
        ...numbers.notices,
        ...composeAttachmentNotices(missingReasons, entry, facts.accounts),
      ],
      auditEntries: [
        composePostAudit(entry, {
          companyId: actor.companyId,
          actorId: actor.actorId,
          entryNumber: numbers.entryNumber,
          documentNumber: numbers.documentNumber,
          isDocumentNumberTyped: entry.documentNumberSource === EDocumentNumberSource.Manual,
          isAttachmentMissing: missingReasons.length > 0,
          accounts: facts.accounts,
        }),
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
    original: IReversedOriginal,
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

  /** The draft as the caller read it, its row held FOR UPDATE, or why it is no longer. */
  async lockDraft(
    tx: TTx,
    companyId: string,
    ask: { id: string; version: number },
  ): Promise<TSavedEntry> {
    await this.ledger.lockEntries(tx, companyId, [ask.id]);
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
      uniqueIds(entry.lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    const cashSourceIds = uniqueIds(entry.lines.map(({ fundSourceId }) => fundSourceId));
    await this.catalog.lockCashSources(tx, companyId, cashSourceIds);
    const numbering = await this.numbering.lockNumbering(tx, companyId, {
      postingDate: fromDateColumn(entry.postingDate),
      documentTypeId: entry.documentTypeId,
      documentDate: entry.documentDate === null ? null : fromDateColumn(entry.documentDate),
    });
    const references = await this.catalog.readLineReferences(tx, companyId, {
      partnerIds: partnerIdsOf(entry),
      employeeIds: uniqueIds(entry.lines.map(({ employeeId }) => employeeId)),
      departmentIds: uniqueIds(entry.lines.map(({ departmentId }) => departmentId)),
      expenseItemIds: uniqueIds(entry.lines.map(({ expenseItemId }) => expenseItemId)),
      projectIds: uniqueIds(entry.lines.map(({ projectId }) => projectId)),
      projectSubItemIds: uniqueIds(entry.lines.map(({ projectItemId }) => projectItemId)),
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
    isReversal: boolean,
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
      inputMode: entry.inputMode,
    };
    const entryIssues = findPostingIssues({
      entry: { ...header, lines: entry.lines.map(toLineInput) },
      origin: entry.origin,
      isReversal,
      period: { period: facts.period, issue: null },
      firstPeriodStart:
        company.firstPeriodStart === null ? null : fromDateColumn(company.firstPeriodStart),
      accounts: facts.accounts,
      references: facts.references,
      voucherType,
      isCurrencyActive: await this.catalog.isCurrencyActive(tx, entry.currencyCode),
      saved: toSavedReferences(entry),
    });
    const restatementIssues = await this.restatement.findIssues(
      tx,
      companyId,
      entry,
      facts.accounts,
    );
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
            partnerIds: partnerIdsOf(entry),
            lookup: document,
            posting: true,
          });
    const markIssues = await this.importLines.findMarkIssues(tx, [entry]);
    return sortJournalIssues(
      keepMarksOfBoxes(
        mergeDocumentInfoIssues([
          ...entryIssues,
          ...restatementIssues.map((issue) => ({
            ...issue,
            severity: EJournalIssueSeverity.Error,
          })),
          ...numberIssues,
          ...(markIssues.get(entry.id) ?? []),
        ]),
      ),
    );
  }

  /**
   * UC 4.16, 2i, for "Lập lại bút toán đúng": asked when it is saved, and here again. Of two saved
   * before that was asked, neither is posted while the other is there. Nothing is held for it: this
   * draft itself keeps anyone from paying the month once more.
   */
  private async findPaidIssues(
    tx: TTx,
    { id, companyId, copyKind }: TSavedEntry,
  ): Promise<IJournalIssue[]> {
    const paid =
      copyKind === EJournalEntryCopyKind.Redo
        ? await this.payments.findOther(tx, companyId, id, { exceptId: id })
        : null;
    return paid === null ? [] : [composePaidIssue(paid)];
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
      notices.push(...composeNumberNotices(entry.expectedDocumentNumber, issued.number));
    } else {
      const number = { documentTypeId, cycleKey: documentCycleKey, documentNumber };
      const { repeats } = await this.numbering.findNumberUse(tx, actor.companyId, {
        ...number,
        entryId: entry.id,
        origin: entry.origin,
        documentDate: day,
        partnerIds: partnerIdsOf(entry),
      });
      notices.push(...composeRepeatedNumberNotices(repeats, number));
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

  /**
   * QT-05, QT-13, FIN-01 QT-21 l: the code of the partner, whether the cost is deductible and the
   * name of the employee, at posting.
   */
  private async keepPostingValues(
    tx: TTx,
    entry: TSavedEntry,
    references: ILineReferences,
  ): Promise<void> {
    const nameChanges = await this.postingNames.findLastChanges(
      tx,
      entry.lines.map(({ employeeId }) => employeeId),
    );
    for (const line of entry.lines) {
      const nameLogSeq = line.employeeId === null ? undefined : nameChanges.get(line.employeeId);
      const partner = line.partnerId === null ? undefined : references.partners.get(line.partnerId);
      const item =
        line.expenseItemId === null ? undefined : references.expenseItems.get(line.expenseItemId);
      if (partner === undefined && item === undefined && nameLogSeq === undefined) continue;
      await tx.journalEntryLine.update({
        where: { id: line.id },
        data: {
          partnerCodeAtPosting: partner?.code ?? null,
          deductibleAtPosting: findDeductible(line, references),
          employeeNameLogSeq: nameLogSeq ?? null,
        },
      });
    }
  }

  /** UC 4.4 steps 7a to 7c, on the rows read under the locks. */
  private async findMissingAttachment(
    tx: TTx,
    entry: TSavedEntry,
    facts: IPostingFacts,
  ): Promise<EMissingAttachmentReason[]> {
    const [attachedFileCount, rules] = await Promise.all([
      tx.journalEntryAttachment.count({
        where: { journalEntryId: entry.id, detachedAt: null },
      }),
      entry.documentTypeId === null
        ? Promise.resolve(null)
        : this.catalog.findVoucherType(tx, entry.companyId, entry.documentTypeId),
    ]);
    return findMissingAttachmentReasons({
      origin: entry.origin,
      isFileAskedByDocumentType: isAttachmentRequired(
        rules?.attachmentRules ?? [],
        entry.documentDate === null ? null : fromDateColumn(entry.documentDate),
      ),
      lines: entry.lines.map((line) => ({
        manualEntryControl:
          facts.accounts.get(line.accountId)?.manualControl ?? EManualEntryControl.Free,
        rateType: line.rateType,
      })),
      attachedFileCount,
    });
  }
}
