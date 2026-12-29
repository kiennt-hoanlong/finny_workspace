import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalIssueSeverity,
  ICashFlowOverrideInput,
  IJournalAttachmentInput,
  IJournalEntryInput,
  IJournalIssue,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  isLockTimeout,
  isSerializationFailure,
  isTransactionTimeout,
} from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import {
  IDraftTarget,
  ISavedAttachment,
  JournalDraftWriterService,
} from './journal-draft-writer.service';
import {
  IPreparedEntry,
  IPrepareOptions,
  JournalEntryCheckService,
} from './journal-entry-check.service';
import { NO_ENTRY_RATE } from './journal-entry-draft.rules';
import { composeEntrySnapshot } from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

/** As long as `LedgerWriteService` waits for a lock: a draft waits no longer than a posting. */
const LOCK_TIMEOUT_MS = 5_000;
/** Data-design 5.0: 15 seconds for a write of one entry. */
const DRAFT_TIMEOUT_MS = 15_000;

/** Who saves, and when: one moment for the whole save. */
export interface IDraftActor {
  companyId: string;
  actorId: string;
  at: Date;
}

/** What a save writes after the checks passed. */
export interface IDraftContent {
  prepared: IPreparedEntry;
  attachments: readonly IJournalAttachmentInput[];
  cashFlowOverrides: readonly ICashFlowOverrideInput[];
}

/** What is already saved of the draft, for an update. */
export interface ISavedDraftParts {
  lineIds: readonly string[];
  attachments: readonly ISavedAttachment[];
}

const isError = ({ severity }: IJournalIssue): boolean => severity === EJournalIssueSeverity.Error;

/**
 * The common part of saving a draft (data-design 5.1): its own transaction, never the lock of the
 * books, never a number. The rows it reads to check are held FOR SHARE (periods, accounts) so that
 * FIN-02 cannot lock the period under it; a lock it waits for too long answers `LEDGER_BUSY`.
 */
@Injectable()
export class JournalDraftSaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly check: JournalEntryCheckService,
    private readonly writer: JournalDraftWriterService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly catalog: LedgerCatalogService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * Runs `work` in the transaction of a draft, then writes `auditEntries` last. The drafts of a
   * payroll import are saved and deleted together: they ask for longer.
   */
  async inTransaction<TResult>(
    audit: IAuditContext,
    work: (tx: TTx) => Promise<{ result: TResult; auditEntries: IAuditEntry[] }>,
    { timeoutMs = DRAFT_TIMEOUT_MS }: { timeoutMs?: number } = {},
  ): Promise<TResult> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT set_config('lock_timeout', ${String(LOCK_TIMEOUT_MS)}, true)`;
          const { result, auditEntries } = await work(tx);
          // The deferred checks (balanced lines, line numbers) run now, before the log is locked.
          await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
          await this.auditLog.record(tx, audit, auditEntries);
          return result;
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: timeoutMs,
        },
      );
    } catch (error) {
      if (isLockTimeout(error) || isTransactionTimeout(error) || isSerializationFailure(error)) {
        throw journalEntryErrors.ledgerBusy();
      }
      throw error;
    }
  }

  /**
   * Steps 1 and 2 of 5.1, under the locks of step 3: the entry checked, refused with every ERROR at
   * once (UC 4.2 step 9).
   */
  async prepare(
    tx: TTx,
    companyId: string,
    input: IJournalEntryInput,
    options: IPrepareOptions,
  ): Promise<IPreparedEntry> {
    const prepared = await this.check.prepare(tx, companyId, input, options);
    const errors = prepared.issues.filter(isError);
    if (errors.length > 0) {
      throw journalEntryErrors.invalid(errors);
    }
    return prepared;
  }

  /** The entry in the form it would be saved in, without a lock and whatever is wrong with it. */
  async compose(
    tx: TTx,
    companyId: string,
    input: IJournalEntryInput,
    options: Omit<IPrepareOptions, 'lockPeriodIds'>,
  ): Promise<IPreparedEntry> {
    return this.check.prepare(tx, companyId, input, { ...options, lockPeriodIds: null });
  }

  /** The warnings a saved draft goes back with. */
  warningsOf(prepared: IPreparedEntry): IJournalIssue[] {
    return prepared.issues.filter((issue) => !isError(issue));
  }

  /** The columns of the entry the form decides. */
  composeEntryColumns(prepared: IPreparedEntry) {
    const { header, period } = prepared;
    if (period.period === null) {
      // PERIOD_NOT_FOUND is an ERROR: a draft without a period never gets here.
      throw new Error('A draft without a period passed the checks');
    }
    return {
      postingDate: header.postingDate,
      fiscalYearId: period.period.fiscalYear.id,
      periodId: period.period.id,
      documentDate: header.documentDate,
      documentTypeId: header.documentTypeId,
      documentNumberSource: header.documentNumberSource,
      documentNumber: header.documentNumber,
      expectedDocumentNumber: header.expectedDocumentNumber,
      description: header.description,
      currencyCode: header.currencyCode,
      exchangeRate: NO_ENTRY_RATE,
      templateId: header.templateId,
      inputMode: header.inputMode,
      totalAmount: prepared.totalAmount,
    };
  }

  /**
   * Step 3 after the entry row: lines (D-14), files, then the cash lines built again with the
   * indicators the author chose (QT-79). Answers the audit lines of the files.
   */
  async writeContent(
    tx: TTx,
    actor: IDraftActor,
    target: IDraftTarget,
    content: IDraftContent,
    saved: ISavedDraftParts,
  ): Promise<IAuditEntry[]> {
    await this.writer.writeLines(tx, target, saved.lineIds, content.prepared.lines);
    const fileEntries = await this.writer.writeAttachments(
      tx,
      target,
      saved.attachments,
      content.attachments,
      { actorId: actor.actorId, at: actor.at },
    );
    await this.assertIndicators(tx, content.cashFlowOverrides);
    await this.cashFlow.rebuild(tx, actor.companyId, target.id, {
      currencyCode: content.prepared.header.currencyCode,
      templateId: content.prepared.header.templateId,
      isReversal: false,
      choices: content.cashFlowOverrides,
      keepSavedChoices: false,
      actorId: actor.actorId,
      at: actor.at,
    });
    return fileEntries;
  }

  /** What the audit log keeps of a prepared draft: its columns and its lines as saved. */
  snapshotOf(prepared: IPreparedEntry): Record<string, unknown> {
    return composeEntrySnapshot(
      { ...prepared.header, lines: prepared.lines },
      prepared.totalAmount.toNumber(),
    );
  }

  /** The audit line of the entry (data-design section 6). */
  composeAuditEntry(
    action: EAuditAction,
    actor: IDraftActor,
    entryId: string,
    values: { before: Record<string, unknown> | null; after: Record<string, unknown> | null },
  ): IAuditEntry {
    return {
      action,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: entryId,
      companyId: actor.companyId,
      before: values.before,
      after: values.after,
    };
  }

  /** QT-79: an indicator chosen by hand is a line of B03 that does not add others up. */
  private async assertIndicators(
    tx: TTx,
    overrides: readonly ICashFlowOverrideInput[],
  ): Promise<void> {
    const ids = [...new Set(overrides.map(({ indicatorId }) => indicatorId))];
    const found = await this.catalog.readCashFlowIndicators(tx, ids);
    const wrong = ids.filter((id) => {
      const indicator = found.get(id);
      return indicator === undefined || indicator.isTotal;
    });
    if (wrong.length > 0) {
      throw journalEntryErrors.rejected(
        `cashFlowOverrides: ${wrong.join(', ')} are not lines of B03 a cash line can go under`,
      );
    }
  }
}
