import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EJournalAttachmentPurpose,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  IReverseJournalEntryInput,
  IReversedJournalEntry,
  JOURNAL_REVERSAL_BASIS_MAX_LENGTH,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  fieldError,
  fieldsRejected,
  findRequiredTextErrors,
} from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { AMEND_TARGET_SELECT, JournalAmendCheckService } from './journal-amend-check.service';
import {
  IAmendFacts,
  composeReversalDescription,
  findReverseBlockers,
  findReversalDateIssues,
} from './journal-amend.rules';
import { JournalCorrectionRepeatService } from './journal-correction-repeat.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { journalEntryErrors } from './journal-entry.errors';
import { IPostingActor, JournalPostingService } from './journal-posting.service';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { ILedgerWriteOutcome, LedgerWriteService } from './ledger-write.service';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';

type TTx = Prisma.TransactionClient;

/** What the reversal copies of its original (data-design 5.3). */
const ORIGINAL_SELECT = {
  ...AMEND_TARGET_SELECT,
  companyId: true,
  version: true,
  updatedById: true,
  entryNumber: true,
  documentTypeId: true,
  description: true,
  currencyCode: true,
  exchangeRate: true,
  templateId: true,
  inputMode: true,
  totalAmount: true,
  lines: {
    orderBy: { lineNo: 'asc' },
    select: {
      lineNo: true,
      pairNo: true,
      accountId: true,
      debit: true,
      credit: true,
      partnerId: true,
      employeeId: true,
      departmentId: true,
      expenseItemId: true,
      projectId: true,
      projectItemId: true,
      fundSourceId: true,
      foreignAmount: true,
      lineExchangeRate: true,
      rateType: true,
      suggestedBookRate: true,
      rateOverrideReason: true,
      description: true,
      contraAccountText: true,
      dueDate: true,
      roundingAdjusted: true,
    },
  },
} satisfies Prisma.JournalEntrySelect;

type TOriginal = Prisma.JournalEntryGetPayload<{ select: typeof ORIGINAL_SELECT }>;

/** The number the reversal is saved with (M-19). */
interface IReversalNumber {
  source: EDocumentNumberSource;
  documentNumber: string | null;
}

/** What route 3.4 asks. */
interface IReversalRequest {
  input: IReverseJournalEntryInput;
  idempotencyKey: string | null;
}

/** A reversal just cancelled, and why. */
interface ICancelledReversal {
  reversalId: string;
  originalId: string;
  reason: string;
}

/** Where the reversal goes: its period, read under its lock, and its document number. */
interface IReversalPlace {
  period: IPostingPeriod;
  number: IReversalNumber;
}

/**
 * The boxes left empty, all at once: the number the user has to type (M-19), the basis, no longer
 * than its box takes, and at least one file of it (QT-21 a, j; UC 4.5 1h, 1i).
 */
const assertFields = (
  { reversalBasis, basisFileIds }: IReverseJournalEntryInput,
  { documentNumber }: IReversalNumber,
): void => {
  const errors = [
    ...(documentNumber === '' ? [fieldError('documentNumber', EApiErrorCode.FieldRequired)] : []),
    ...findRequiredTextErrors('reversalBasis', reversalBasis, JOURNAL_REVERSAL_BASIS_MAX_LENGTH),
    ...(basisFileIds.length === 0 ? [fieldError('basisFileIds', EApiErrorCode.FieldRequired)] : []),
  ];
  if (errors.length > 0) {
    throw fieldsRejected(errors);
  }
};

/**
 * "Ghi đảo" (QT-21, QT-23, UC 4.5): the reversal made, posted, and its original marked as reversed
 * in one transaction. A refusal leaves nothing behind, neither a draft nor a number taken. The
 * original comes back the same way when the reversal is cancelled.
 */
@Injectable()
export class JournalReversalService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly changes: JournalEntryChangesService,
    private readonly repeats: JournalCorrectionRepeatService,
    private readonly amendCheck: JournalAmendCheckService,
    private readonly catalog: LedgerCatalogService,
    private readonly writer: JournalDraftWriterService,
    private readonly posting: JournalPostingService,
    private readonly reads: JournalEntryReadService,
    private readonly suggestionStats: PostingSuggestionStatsService,
  ) {}

  /** Route 3.4 (chốt 6a A8, A9). */
  async reverse(
    user: IAuthUser,
    id: string,
    input: IReverseJournalEntryInput,
    idempotencyKey: string | null,
    audit: IAuditContext,
  ): Promise<IReversedJournalEntry> {
    const companyId = workingCompanyOf(user);
    if (new Set(input.basisFileIds).size !== input.basisFileIds.length) {
      throw journalEntryErrors.rejected('basisFileIds: a file is sent twice');
    }
    const reversalId = await this.ledger.run(companyId, { audit }, (tx) =>
      this.reverseLocked(tx, { companyId, actorId: user.id, at: new Date() }, id, {
        input,
        idempotencyKey,
      }),
    );
    return {
      entry: await this.reads.readView(user, reversalId),
      postResult: { posted: true, code: null, issues: [] },
    };
  }

  /**
   * UC 4.5, step 2 of a cancellation: the original is posted again, alone in the books. Its lines
   * never left the balances, and its period does not count: only the reversal is taken away. Its
   * pairs count for the suggestions again (QT-43 b). The caller holds both rows, and has cancelled
   * the reversal.
   */
  async restoreOriginal(
    tx: TTx,
    { companyId, actorId, at }: IPostingActor,
    { reversalId, originalId, reason }: ICancelledReversal,
  ): Promise<IAuditEntry> {
    const { version } = await tx.journalEntry.findUniqueOrThrow({
      where: { id: originalId },
      select: { version: true },
    });
    const moved = await tx.journalEntry.updateMany({
      where: { id: originalId, companyId, status: EJournalEntryStatus.Reversed },
      data: {
        status: EJournalEntryStatus.Posted,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The original ${originalId} of reversal ${reversalId} is not reversed`);
    }
    await this.suggestionStats.apply(tx, { companyId, entryId: originalId, sign: 1, at });
    return {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: originalId,
      companyId,
      before: { status: EJournalEntryStatus.Reversed, version },
      after: { status: EJournalEntryStatus.Posted, reversalEntryId: reversalId, reason },
    };
  }

  /** Under the lock of the books, then of the original row. Answers the id of the reversal. */
  private async reverseLocked(
    tx: TTx,
    actor: IPostingActor,
    originalId: string,
    request: IReversalRequest,
  ): Promise<ILedgerWriteOutcome<string>> {
    const { companyId } = actor;
    const { input } = request;
    await this.ledger.lockEntries(tx, companyId, [originalId]);
    const original = await tx.journalEntry.findFirst({
      where: { id: originalId, companyId },
      select: ORIGINAL_SELECT,
    });
    if (original === null) {
      throw journalEntryErrors.notFound();
    }
    const madeId =
      (await this.findReplay(tx, actor, originalId, request.idempotencyKey)) ??
      (await this.repeats.findReversal(tx, actor.actorId, original, input));
    if (madeId !== null) {
      return { result: madeId, auditEntries: [] };
    }
    // UC 4.5 4b: what someone did meanwhile comes before every other reason.
    await this.changes.assertUnchanged(tx, original, input.version, actor.actorId);
    const facts = await this.amendCheck.readFacts(tx, companyId, original, null);
    const blockers = findReverseBlockers(facts);
    if (blockers.length > 0) {
      throw journalEntryErrors.amendBlocked(blockers);
    }
    const number = await this.pickNumber(tx, companyId, original, input);
    assertFields(input, number);
    const period = await this.lockTargetPeriod(tx, companyId, input.postingDate, facts);
    const written = await this.write(tx, actor, original, { period, number }, request);
    const posted = await this.posting.postReversal(tx, actor, written.reversal, original);
    return {
      result: written.reversal.id,
      auditEntries: [...written.auditEntries, ...posted.auditEntries],
      noticeIds: posted.noticeIds,
    };
  }

  /** The reversal with its lines and the files of its basis, not posted yet. */
  private async write(
    tx: TTx,
    actor: IPostingActor,
    original: TOriginal,
    { period, number }: IReversalPlace,
    { input, idempotencyKey }: IReversalRequest,
  ): Promise<{ reversal: { id: string; version: number }; auditEntries: IAuditEntry[] }> {
    const { companyId } = actor;
    const postingDate = toDateColumn(input.postingDate);
    const reversalBasis = input.reversalBasis.trim();
    const reversal = await tx.journalEntry.create({
      data: {
        companyId,
        status: EJournalEntryStatus.Draft,
        kind: EJournalEntryKind.Reversal,
        // A reversal is made by the user even of a payroll entry: the CHECK of `origin` ties
        // PAYROLL_IMPORT to an import, and the reversal belongs to none (data-design 5.3).
        origin: EJournalEntryOrigin.Manual,
        reversesEntryId: original.id,
        reversalBasis,
        postingDate,
        fiscalYearId: period.fiscalYear.id,
        periodId: period.id,
        // QT-21: the document of a reversal is dated the day it is posted (CHECK).
        documentDate: postingDate,
        documentTypeId: original.documentTypeId,
        documentNumberSource: number.source,
        documentNumber: number.documentNumber,
        expectedDocumentNumber: null,
        description: composeReversalDescription(original.entryNumber, original.description),
        currencyCode: original.currencyCode,
        exchangeRate: original.exchangeRate,
        templateId: original.templateId,
        inputMode: original.inputMode,
        totalAmount: original.totalAmount,
        idempotencyKey,
        createdById: actor.actorId,
        updatedById: actor.actorId,
      },
      select: { id: true, version: true },
    });
    // 5.3: each line on the other side, under the same number; everything else as it was. A partner
    // merged since stays the one named: a period locked at the merge is still read by its own code
    // (QT-37), and there the two entries come to 0 only under the same one.
    await tx.journalEntryLine.createMany({
      data: original.lines.map((line) => ({
        ...line,
        debit: line.credit,
        credit: line.debit,
        journalEntryId: reversal.id,
        companyId,
        postingDate,
      })),
    });
    const auditEntry: IAuditEntry = {
      action: EAuditAction.Create,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: reversal.id,
      companyId,
      before: null,
      after: {
        kind: EJournalEntryKind.Reversal,
        reversesEntryId: original.id,
        postingDate: input.postingDate,
        documentNumberSource: number.source,
        documentNumber: number.documentNumber,
        reversalBasis,
      },
    };
    const fileEntries = await this.attachBasis(tx, actor, reversal.id, input.basisFileIds);
    return { reversal, auditEntries: [auditEntry, ...fileEntries] };
  }

  /** The files of the basis, uploaded by the caller and attached to nothing yet. */
  private async attachBasis(
    tx: TTx,
    actor: IPostingActor,
    reversalId: string,
    basisFileIds: readonly string[],
  ): Promise<IAuditEntry[]> {
    const files = basisFileIds.map((storedFileId) => ({
      storedFileId,
      purpose: EJournalAttachmentPurpose.ReversalBasis,
      fileCategory: null,
      note: null,
    }));
    await this.writer.takeOwnFiles(tx, actor.companyId, files, actor);
    const attached = await Promise.all(
      files.map((file) =>
        tx.journalEntryAttachment.create({
          data: {
            ...file,
            journalEntryId: reversalId,
            attachedById: actor.actorId,
            attachedAt: actor.at,
          },
          select: { id: true, storedFileId: true },
        }),
      ),
    );
    return attached.map((row): IAuditEntry => ({
      action: EAuditAction.Create,
      objectType: EAuditObjectType.JournalEntryAttachment,
      module: EAuditModule.Fin13,
      objectId: row.id,
      companyId: actor.companyId,
      after: {
        journalEntryId: reversalId,
        storedFileId: row.storedFileId,
        purpose: EJournalAttachmentPurpose.ReversalBasis,
      },
    }));
  }

  /**
   * QT-24.1 (chốt 6a A9): the period of the posting date, held FOR SHARE until the reversal is
   * posted. A date the reversal cannot take is refused at the field `postingDate`.
   */
  private async lockTargetPeriod(
    tx: TTx,
    companyId: string,
    postingDate: string,
    facts: IAmendFacts,
  ): Promise<IPostingPeriod> {
    const lookup = await this.catalog.findPeriodByDate(tx, companyId, postingDate);
    const [locked] =
      lookup.period === null
        ? []
        : await this.catalog.lockPeriods(tx, companyId, [lookup.period.id]);
    const checked = locked === undefined ? lookup : { period: locked, issue: null };
    const issues = findReversalDateIssues(checked, postingDate, facts);
    if (issues.length > 0 || checked.period === null) {
      throw journalEntryErrors.invalid(issues);
    }
    return checked.period;
  }

  /**
   * M-19: the system numbers the document when a rule of the type of the original is in force on
   * the date; with none, the number the user typed, '' for none. The posting checks it as any other.
   */
  private async pickNumber(
    tx: TTx,
    companyId: string,
    original: TOriginal,
    input: IReverseJournalEntryInput,
  ): Promise<IReversalNumber> {
    const { documentTypeId } = original;
    if (documentTypeId === null) {
      throw new Error(`The posted entry ${original.id} has no document type`);
    }
    const [lookup] = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      [{ voucherTypeId: documentTypeId, date: input.postingDate }],
      { lock: false },
    );
    if (lookup === undefined) {
      throw new Error(`No numbering lookup for the type ${documentTypeId}`);
    }
    if (lookup.rule !== null) {
      return { source: EDocumentNumberSource.System, documentNumber: null };
    }
    return {
      source: EDocumentNumberSource.Manual,
      documentNumber: input.documentNumber?.trim() ?? '',
    };
  }

  /**
   * The same key sent again, at once or later: the reversal the first request made, unless it was
   * cancelled since; the entry is then told as changed. A key the caller used for another request
   * is refused.
   */
  private async findReplay(
    tx: TTx,
    { companyId, actorId }: IPostingActor,
    originalId: string,
    idempotencyKey: string | null,
  ): Promise<string | null> {
    if (idempotencyKey === null) {
      return null;
    }
    const row = await tx.journalEntry.findFirst({
      where: { companyId, createdById: actorId, idempotencyKey },
      select: { id: true, reversesEntryId: true, status: true },
    });
    if (row !== null && row.reversesEntryId !== originalId) {
      throw journalEntryErrors.rejected('Idempotency-Key: already used for another request');
    }
    return row === null || row.status === EJournalEntryStatus.Cancelled ? null : row.id;
  }
}
