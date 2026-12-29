import {
  ACCOUNTING_CURRENCY,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalRevisionKind,
  EManualEntryControl,
  IAmendedJournalEntry,
  IAmendJournalEntryInput,
  ICancelJournalEntryInput,
  IJournalEntry,
  IJournalEntryDetail,
  IJournalEntryInput,
  IJournalNotice,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { JournalAmendCashFlowService } from './journal-amend-cash-flow.service';
import { JournalAmendCheckService } from './journal-amend-check.service';
import { findAmendBlockers, findAmendIssues, findAmendLimits } from './journal-amend.rules';
import { JournalAttachmentsService } from './journal-attachments.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { IPreparedEntry, JournalEntryCheckService } from './journal-entry-check.service';
import { CHECKSUM_VERSION, computeEntryChecksum } from './journal-entry-checksum.rules';
import { JournalEntryReadService } from './journal-entry-read.service';
import { SAVED_ENTRY_SELECT } from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { composeCycle } from './journal-numbering.rules';
import { JournalPostingService } from './journal-posting.service';
import { JournalRevisionsService } from './journal-revisions.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { IPostingAccount, IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';
import { PayrollImportStateService } from './payroll-import-state.service';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';
import { requireReason } from './require-reason';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** The entry as a correction reads it under its lock: what the checksum and the revision need. */
const AMEND_ENTRY_SELECT = {
  ...SAVED_ENTRY_SELECT,
  checksum: true,
  fiscalYear: { select: { year: true } },
} satisfies Prisma.JournalEntrySelect;

type TAmendEntry = Prisma.JournalEntryGetPayload<{ select: typeof AMEND_ENTRY_SELECT }>;

interface IAmendActor {
  companyId: string;
  actorId: string;
  at: Date;
}

/**
 * "Sửa" and "Hủy" of a posted entry (UC 4.5, data-design 5.4 and 5.5), each inside
 * `LedgerWriteService.run`: the lock of the books, the entry row, its periods, its accounts and
 * fund sources, then the balances taken away and, for an amendment, added again with the new lines, the revision
 * kept and the log written last.
 */
@Injectable()
export class JournalAmendService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly changes: JournalEntryChangesService,
    private readonly amendCheck: JournalAmendCheckService,
    private readonly check: JournalEntryCheckService,
    private readonly catalog: LedgerCatalogService,
    private readonly posting: JournalPostingService,
    private readonly balances: LedgerBalanceService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly amendCashFlow: JournalAmendCashFlowService,
    private readonly writer: JournalDraftWriterService,
    private readonly attachments: JournalAttachmentsService,
    private readonly revisions: JournalRevisionsService,
    private readonly reads: JournalEntryReadService,
    private readonly suggestionStats: PostingSuggestionStatsService,
    private readonly payrollImports: PayrollImportStateService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  /** Route 3.2 (chốt 6a A5 to A7). */
  async amend(
    user: IAuthUser,
    id: string,
    input: IAmendJournalEntryInput,
    audit: IAuditContext,
  ): Promise<IAmendedJournalEntry> {
    const companyId = workingCompanyOf(user);
    const outcome = await this.ledger.run(companyId, { audit }, async (tx) => {
      const actor: IAmendActor = { companyId, actorId: user.id, at: new Date() };
      return this.amendLocked(tx, actor, id, input);
    });
    return { entry: await this.reads.readDetail(user, id), ...outcome };
  }

  /** Route 3.3 (QT-28): the entry leaves the books with its number, its lines and cash lines. */
  async cancel(
    user: IAuthUser,
    id: string,
    input: ICancelJournalEntryInput,
    audit: IAuditContext,
  ): Promise<IJournalEntryDetail> {
    const companyId = workingCompanyOf(user);
    await this.ledger.run(companyId, { audit }, async (tx) => {
      const actor: IAmendActor = { companyId, actorId: user.id, at: new Date() };
      return { result: null, auditEntries: await this.cancelLocked(tx, actor, id, input) };
    });
    return this.reads.readDetail(user, id);
  }

  private async amendLocked(
    tx: TTx,
    actor: IAmendActor,
    id: string,
    input: IAmendJournalEntryInput,
  ): Promise<{
    result: { revisionNo: number; notices: IJournalNotice[] };
    auditEntries: IAuditEntry[];
  }> {
    const { companyId } = actor;
    // Step 1: the entry row FOR UPDATE, then its version: of two amendments at once, the second
    // waits here and reads the version the first one moved.
    const entry = await this.lockEntry(tx, actor, id, input.version);
    // Steps 2 and 3: the old and the new period FOR SHARE, then QT-25 and QT-63.
    const newPeriod = await this.catalog.findPeriodByDate(tx, companyId, input.entry.postingDate);
    const locked = await this.catalog.lockPeriods(
      tx,
      companyId,
      uniqueIds([entry.periodId, newPeriod.period?.id ?? null]),
    );
    const blockers = await this.findBlockers(tx, entry, input, {
      period: this.pickLocked(locked, entry.periodId),
      newPeriod: newPeriod.period === null ? null : this.pickLocked(locked, newPeriod.period.id),
    });
    if (blockers.length > 0) {
      throw journalEntryErrors.amendBlocked(blockers);
    }
    const reason = requireReason(input.reason);
    await this.posting.assertCompanyCanPost(tx, companyId);
    // The accounts and the fund sources of the old lines and of the new ones, held before the check
    // reads whether they are in use: both change what a source holds (FIN-02 QT-59 g).
    const accounts = await this.lockLineCatalogues(tx, companyId, [
      ...entry.lines,
      ...input.entry.lines,
    ]);
    // Step 4: the amended entry checked as a posting checks it.
    const prepared = await this.prepare(tx, entry, input);
    // Step 6: what is shown and what an accountant chose, before anything changes.
    const before = await this.readSnapshot(tx, companyId, id);
    const chosen = await this.amendCashFlow.readChosenGroups(tx, id);
    // Step 7: the old lines out of the balances.
    await this.balances.applyEntries(tx, {
      companyId,
      entryIds: [id],
      accounts,
      sign: -1,
      at: actor.at,
    });
    // The old lines leave the suggestion statistics before they are overwritten (QT-43 b).
    await this.suggestionStats.apply(tx, { companyId, entryId: id, sign: -1, at: actor.at });
    // Step 8: the header first, since the lines follow its posting date (their foreign key).
    await this.writeContent(tx, actor, entry, prepared);
    const files = await this.attachments.applyAmendedList(tx, id, input.entry.attachments, {
      ...actor,
      reason,
    });
    // Step 9: the new lines in, in the period of the new date.
    await this.balances.applyEntries(tx, {
      companyId,
      entryIds: [id],
      accounts,
      sign: 1,
      at: actor.at,
    });
    await this.suggestionStats.apply(tx, { companyId, entryId: id, sign: 1, at: actor.at });
    // Step 10 (QT-78 g, M-10). An indicator chosen in the form is not taken here: an amendment
    // changes cash lines only through their own route (4.14).
    const plan = await this.amendCashFlow.plan(
      tx,
      companyId,
      { id, templateId: prepared.header.templateId },
      chosen,
    );
    await this.cashFlow.rebuild(tx, companyId, id, {
      templateId: prepared.header.templateId,
      choices: [],
      keepSavedChoices: true,
      actorId: actor.actorId,
      at: actor.at,
      resetGroups: plan.resetGroups,
      untouchedGroups: plan.untouchedGroups,
    });
    // Step 5, once the new form of the entry is written: refused, the transaction undoes it all.
    const amended = await this.readEntry(tx, companyId, id);
    const isSameEntry =
      computeEntryChecksum(amended, amended.lines) === computeEntryChecksum(entry, entry.lines);
    if (isSameEntry && !files.isChanged) {
      throw journalEntryErrors.noChange();
    }
    // Step 11.
    const after = await this.readSnapshot(tx, companyId, id);
    const revisionNo = await this.revisions.record(tx, entry, {
      kind: EJournalRevisionKind.Amend,
      before,
      after,
      actorId: actor.actorId,
      at: actor.at,
      reason,
    });
    // Step 12: posted again by the one who amended it.
    const isExported = await this.isExported(tx, id);
    const checksum = computeEntryChecksum(
      {
        ...amended,
        revisionCount: amended.revisionCount + 1,
        postedById: actor.actorId,
        postedAt: actor.at,
      },
      amended.lines,
    );
    const moved = await tx.journalEntry.updateMany({
      where: { id, companyId, status: EJournalEntryStatus.Posted, version: entry.version },
      data: {
        postedById: actor.actorId,
        postedAt: actor.at,
        updatedById: actor.actorId,
        checksum,
        checksumVersion: CHECKSUM_VERSION,
        revisionCount: { increment: 1 },
        version: { increment: 1 },
        ...(isExported ? { needsMisaReexport: true } : {}),
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The locked entry ${id} could not be amended`);
    }
    // Step 13.
    const auditEntry: IAuditEntry = {
      action: EAuditAction.AmendPosted,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: {
        version: entry.version,
        checksum: entry.checksum,
        postingDate: before.postingDate,
        totalAmount: before.totalAmount,
        postedById: entry.postedById,
      },
      after: {
        reason,
        revisionNo,
        postingDate: after.postingDate,
        totalAmount: after.totalAmount,
        missingAttachment: after.missingAttachmentReasons.length > 0,
        sensitiveAccounts: this.sensitiveAccountCodes(prepared, accounts),
        // The book rate is not worked out until route 1.8: nothing can be typed over it yet.
        bookRateOverridden: null,
        manualExchangeRate:
          after.currencyCode === ACCOUNTING_CURRENCY
            ? null
            : { currencyCode: after.currencyCode, rate: after.exchangeRate },
        needsMisaReexport: isExported,
      },
    };
    return {
      result: { revisionNo, notices: plan.notices },
      auditEntries: [...files.auditEntries, auditEntry],
    };
  }

  private async cancelLocked(
    tx: TTx,
    actor: IAmendActor,
    id: string,
    input: ICancelJournalEntryInput,
  ): Promise<IAuditEntry[]> {
    const { companyId } = actor;
    const { version } = input;
    const entry = await this.lockEntry(tx, actor, id, version);
    const [period] = await this.catalog.lockPeriods(tx, companyId, [entry.periodId]);
    const facts = await this.amendCheck.readFacts(tx, companyId, entry, period ?? null);
    const blockers = findAmendBlockers(facts);
    if (blockers.length > 0) {
      throw journalEntryErrors.amendBlocked(blockers);
    }
    const reason = requireReason(input.reason);
    const before = await this.readSnapshot(tx, companyId, id);
    const accounts = await this.lockLineCatalogues(tx, companyId, entry.lines);
    await this.balances.applyEntries(tx, {
      companyId,
      entryIds: [id],
      accounts,
      sign: -1,
      at: actor.at,
    });
    // A cancelled entry no longer counts for the suggestions (QT-43 b).
    await this.suggestionStats.apply(tx, { companyId, entryId: id, sign: -1, at: actor.at });
    const revisionNo = await this.revisions.record(tx, entry, {
      kind: EJournalRevisionKind.Cancel,
      before,
      after: null,
      actorId: actor.actorId,
      at: actor.at,
      reason,
    });
    const isExported = await this.isExported(tx, id);
    const moved = await tx.journalEntry.updateMany({
      where: { id, companyId, status: EJournalEntryStatus.Posted, version },
      data: {
        status: EJournalEntryStatus.Cancelled,
        cancelledById: actor.actorId,
        cancelledAt: actor.at,
        cancelReason: reason,
        updatedById: actor.actorId,
        version: { increment: 1 },
        ...(isExported ? { needsMisaReexport: true } : {}),
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The locked entry ${id} could not be cancelled`);
    }
    const auditEntry: IAuditEntry = {
      action: EAuditAction.Cancel,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status: EJournalEntryStatus.Posted, version },
      after: {
        status: EJournalEntryStatus.Cancelled,
        reason,
        revisionNo,
        payrollImportId: entry.payrollImportId,
        needsMisaReexport: isExported,
      },
    };
    // Data-design 3.15: the last entry in the books of a payroll import takes the import with it.
    const { payrollImportId } = entry;
    return payrollImportId === null
      ? [auditEntry]
      : [
          auditEntry,
          ...(await this.payrollImports.cancelWhenEmpty(tx, actor, {
            id: payrollImportId,
            reason,
          })),
        ];
  }

  /**
   * The entry row FOR UPDATE, then whether it is still the one the page read (data-design 5.4 step
   * 1; UC 4.5 4b), before anything else that refuses the correction.
   */
  private async lockEntry(
    tx: TTx,
    { companyId, actorId }: IAmendActor,
    id: string,
    version: number,
  ): Promise<TAmendEntry> {
    await this.ledger.lockEntries(tx, companyId, [id]);
    const entry = await this.readEntry(tx, companyId, id);
    await this.changes.assertUnchanged(tx, entry, version, actorId);
    return entry;
  }

  /** The accounts, then the fund sources the lines name, FOR SHARE: the order of every module. */
  private async lockLineCatalogues(
    tx: TTx,
    companyId: string,
    lines: readonly { accountId: string; fundSourceId: string | null }[],
  ): Promise<Map<string, IPostingAccount>> {
    const accounts = await this.catalog.readAccounts(
      tx,
      companyId,
      uniqueIds(lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    await this.catalog.lockCashSources(
      tx,
      companyId,
      uniqueIds(lines.map(({ fundSourceId }) => fundSourceId)),
    );
    return accounts;
  }

  private async readEntry(tx: TTx, companyId: string, id: string): Promise<TAmendEntry> {
    const entry = await tx.journalEntry.findFirst({
      where: { id, companyId },
      select: AMEND_ENTRY_SELECT,
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return entry;
  }

  private pickLocked(periods: readonly IPostingPeriod[], id: string): IPostingPeriod {
    const period = periods.find((row) => row.id === id);
    if (period === undefined) {
      throw new Error(`The period ${id} is not of the company`);
    }
    return period;
  }

  /** Steps 2 and 3: QT-25 on the entry, then the limits of QT-63 on what is asked. */
  private async findBlockers(
    tx: TTx,
    entry: TAmendEntry,
    input: IAmendJournalEntryInput,
    periods: { period: IPostingPeriod; newPeriod: IPostingPeriod | null },
  ) {
    const facts = await this.amendCheck.readFacts(tx, entry.companyId, entry, periods.period);
    const blockers = findAmendBlockers(facts);
    const isCorrectable =
      entry.status === EJournalEntryStatus.Posted && entry.kind === EJournalEntryKind.Normal;
    if (!isCorrectable) {
      return blockers;
    }
    return [
      ...blockers,
      ...findAmendLimits({
        fiscalYear: { id: entry.fiscalYearId, year: entry.fiscalYear.year },
        newPeriod: periods.newPeriod,
        documentCycleKey: entry.documentCycleKey,
        newCycleKey: await this.cycleKeyOf(tx, entry, input.entry.documentDate),
      }),
    ];
  }

  /** QT-63 c: the cycle the new document date falls in, under the rule of the document type. */
  private async cycleKeyOf(
    tx: TTx,
    entry: TAmendEntry,
    documentDate: string | null,
  ): Promise<string | null> {
    if (documentDate === null || entry.documentTypeId === null) {
      return null;
    }
    const [lookup] = await this.catalog.resolveNumberingRules(
      tx,
      entry.companyId,
      [{ voucherTypeId: entry.documentTypeId, date: documentDate }],
      { lock: false },
    );
    if (lookup === undefined) {
      return null;
    }
    return composeCycle(lookup.rule?.resetCycle ?? null, documentDate, lookup.fiscalYear).key;
  }

  /** Step 4: the document type, its numbering and its number stay as posted (QT-63 b). */
  private async prepare(
    tx: TTx,
    entry: TAmendEntry,
    input: IAmendJournalEntryInput,
  ): Promise<IPreparedEntry> {
    const candidate: IJournalEntryInput = {
      ...input.entry,
      documentTypeId: entry.documentTypeId,
      documentNumberSource: entry.documentNumberSource,
      documentNumber: entry.documentNumber,
      expectedDocumentNumber: null,
    };
    const prepared = await this.check.prepare(tx, entry.companyId, candidate, {
      entryId: entry.id,
      origin: entry.origin,
      lockPeriodIds: [entry.periodId],
      attachedFileCount: input.entry.attachments.length,
    });
    const savedPartners = new Map(entry.lines.map((line) => [line.id, line.partnerId]));
    const keptPartnerLineNos = new Set(
      prepared.lines.flatMap(({ id, lineNo, partnerId }) =>
        id !== undefined && savedPartners.get(id) === partnerId ? [lineNo] : [],
      ),
    );
    const issues = findAmendIssues(prepared.issues, keptPartnerLineNos);
    if (issues.length > 0) {
      throw journalEntryErrors.postBlocked(issues);
    }
    return prepared;
  }

  /**
   * Step 8: the header, the lines matched by id (D-14), then what a line pointed to when posted:
   * the code of its partner, whether its cost is deductible and the name of its employee, for a new
   * line or one that changed them (QT-05, QT-13, FIN-01 QT-21 l).
   */
  private async writeContent(
    tx: TTx,
    actor: IAmendActor,
    entry: TAmendEntry,
    prepared: IPreparedEntry,
  ): Promise<void> {
    const { header, period } = prepared;
    if (period.period === null) {
      throw new Error('An amendment without a period passed the checks');
    }
    await tx.journalEntry.update({
      where: { id: entry.id },
      data: {
        postingDate: toDateColumn(header.postingDate),
        periodId: period.period.id,
        documentDate: header.documentDate === null ? null : toDateColumn(header.documentDate),
        description: header.description,
        currencyCode: header.currencyCode,
        exchangeRate: header.exchangeRate,
        templateId: header.templateId,
        inputMode: header.inputMode,
        totalAmount: prepared.totalAmount,
        updatedById: actor.actorId,
      },
    });
    await this.writer.writeLines(
      tx,
      { id: entry.id, companyId: actor.companyId, postingDate: header.postingDate },
      entry.lines.map(({ id }) => id),
      prepared.lines,
    );
    const saved = new Map(entry.lines.map((line) => [line.id, line]));
    const written = await tx.journalEntryLine.findMany({
      where: { journalEntryId: entry.id },
      select: { id: true, lineNo: true },
    });
    const idByNo = new Map(written.map(({ id, lineNo }) => [lineNo, id]));
    const { partners, expenseItems } = prepared.references;
    const nameChanges = await this.postingNames.findLastChanges(
      tx,
      prepared.lines.map(({ employeeId }) => employeeId),
    );
    for (const line of prepared.lines) {
      const old = line.id === undefined ? undefined : saved.get(line.id);
      const lineId = idByNo.get(line.lineNo);
      if (lineId === undefined) continue;
      const isNewPartner = old === undefined || old.partnerId !== line.partnerId;
      const isNewItem = old === undefined || old.expenseItemId !== line.expenseItemId;
      const isNewEmployee = old === undefined || old.employeeId !== line.employeeId;
      if (!isNewPartner && !isNewItem && !isNewEmployee) continue;
      const partner = line.partnerId === null ? undefined : partners.get(line.partnerId);
      const item = line.expenseItemId === null ? undefined : expenseItems.get(line.expenseItemId);
      await tx.journalEntryLine.update({
        where: { id: lineId },
        data: {
          ...(isNewPartner ? { partnerCodeAtPosting: partner?.code ?? null } : {}),
          ...(isNewItem ? { deductibleAtPosting: item?.isDeductible ?? null } : {}),
          ...(isNewEmployee
            ? {
                employeeNameLogSeq:
                  line.employeeId === null ? null : (nameChanges.get(line.employeeId) ?? null),
              }
            : {}),
        },
      });
    }
  }

  /** The entry as a revision keeps it: every pay line shown (QT-59 d is applied when read). */
  private async readSnapshot(tx: TTx, companyId: string, id: string): Promise<IJournalEntry> {
    const view = await this.reads.findView(tx, companyId, id, { canSeePayroll: true });
    if (view === null) {
      throw journalEntryErrors.notFound();
    }
    return view;
  }

  /** "Cần xuất lại" (QT-41): the entry was in an export to MISA. */
  private async isExported(tx: TTx, id: string): Promise<boolean> {
    return (await tx.misaExportEntry.count({ where: { journalEntryId: id } })) > 0;
  }

  private sensitiveAccountCodes(
    prepared: IPreparedEntry,
    accounts: ReadonlyMap<string, IPostingAccount>,
  ): string[] {
    const codes = prepared.lines.flatMap(({ accountId }) => {
      const account = accounts.get(accountId);
      return account?.manualControl === EManualEntryControl.Sensitive ? [account.code] : [];
    });
    return [...new Set(codes)].sort();
  }
}
