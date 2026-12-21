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
  EJournalIssueSeverity,
  IApiErrorDetail,
  IJournalIssue,
  IJournalPostResult,
  IReverseJournalEntryInput,
  IReversedJournalEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { AMEND_TARGET_SELECT, JournalAmendCheckService } from './journal-amend-check.service';
import {
  IAmendFacts,
  composeReversalDescription,
  findBlankFields,
  findReverseBlockers,
  findReversalDateIssues,
} from './journal-amend.rules';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { journalEntryErrors } from './journal-entry.errors';
import { JournalNumberingService } from './journal-numbering.service';
import { JournalPostingService } from './journal-posting.service';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

const isJournalIssue = (detail: IApiErrorDetail): detail is IJournalIssue => 'severity' in detail;

/** What the reversal copies of its original (data-design 5.3). */
const ORIGINAL_SELECT = {
  ...AMEND_TARGET_SELECT,
  companyId: true,
  version: true,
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
      partner: { select: { mergedIntoId: true } },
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

interface IReversalActor {
  companyId: string;
  actorId: string;
  at: Date;
}

/** The number the reversal is saved with (M-19). */
interface IReversalNumber {
  source: EDocumentNumberSource;
  documentNumber: string | null;
}

/**
 * "Ghi đảo" (QT-21, QT-23, data-design 5.3): the reversal saved as a draft in one transaction, then
 * posted in another as "Lưu và ghi sổ" posts (D-15). A posting refused leaves the draft, and the
 * original keeps its status until the draft is posted or deleted (QT-21 g).
 */
@Injectable()
export class JournalReversalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly amendCheck: JournalAmendCheckService,
    private readonly catalog: LedgerCatalogService,
    private readonly numbering: JournalNumberingService,
    private readonly writer: JournalDraftWriterService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly posting: JournalPostingService,
    private readonly reads: JournalEntryReadService,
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
    // QT-21 a, j and chốt 6a D10: a basis and at least one file of it.
    const blank = [
      ...findBlankFields({ reversalBasis: input.reversalBasis }),
      ...(input.basisFileIds.length === 0 ? ['basisFileIds'] : []),
    ];
    if (blank.length > 0) {
      throw fieldsRejected(blank.map((field) => fieldError(field, EApiErrorCode.FieldRequired)));
    }
    if (new Set(input.basisFileIds).size !== input.basisFileIds.length) {
      throw journalEntryErrors.rejected('basisFileIds: a file is sent twice');
    }
    const replay = await this.findReplay(companyId, user.id, idempotencyKey, id);
    if (replay !== null) {
      return this.answer(user, replay, null);
    }
    const actor: IReversalActor = { companyId, actorId: user.id, at: new Date() };
    let created: { id: string; isReplay: boolean };
    try {
      created = await this.ledger.run(companyId, { audit }, (tx) =>
        this.createLocked(tx, actor, id, input, idempotencyKey),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // The same key at once: answer what the first request made. Else another reversal won.
      const again = await this.findReplay(companyId, user.id, idempotencyKey, id);
      if (again !== null) return this.answer(user, again, null);
      const existing = await this.prisma.journalEntry.findFirst({
        where: { companyId, reversesEntryId: id },
        select: { id: true },
      });
      if (existing === null) throw error;
      throw journalEntryErrors.reversalExists(existing.id);
    }
    if (created.isReplay) {
      return this.answer(user, created.id, null);
    }
    return this.answer(user, created.id, await this.post(actor, created.id, audit));
  }

  /** Transaction 1 of 5.3, under the lock of the books and of the original row. */
  private async createLocked(
    tx: TTx,
    actor: IReversalActor,
    originalId: string,
    input: IReverseJournalEntryInput,
    idempotencyKey: string | null,
  ): Promise<{ result: { id: string; isReplay: boolean }; auditEntries: IAuditEntry[] }> {
    const { companyId } = actor;
    await this.ledger.lockEntries(tx, companyId, [originalId]);
    const original = await tx.journalEntry.findFirst({
      where: { id: originalId, companyId },
      select: ORIGINAL_SELECT,
    });
    if (original === null) {
      throw journalEntryErrors.notFound();
    }
    // QT-21 g: one reversal per original, a draft one included; the link to it goes back.
    const existing = await tx.journalEntry.findFirst({
      where: { companyId, reversesEntryId: originalId },
      select: { id: true, createdById: true, idempotencyKey: true },
    });
    if (existing !== null) {
      // The same key sent twice at once: the second waited here for the first one's reversal.
      const isReplay =
        idempotencyKey !== null &&
        existing.idempotencyKey === idempotencyKey &&
        existing.createdById === actor.actorId;
      if (isReplay) {
        return { result: { id: existing.id, isReplay }, auditEntries: [] };
      }
      throw journalEntryErrors.reversalExists(existing.id);
    }
    if (original.version !== input.version) {
      throw journalEntryErrors.stale();
    }
    const [period] = await this.catalog.lockPeriods(tx, companyId, [original.periodId]);
    const facts = await this.amendCheck.readFacts(tx, companyId, original, period ?? null);
    const blockers = findReverseBlockers(facts);
    if (blockers.length > 0) {
      throw journalEntryErrors.amendBlocked(blockers);
    }
    const target = await this.lockTargetPeriod(tx, companyId, input.postingDate, facts);
    const number = await this.pickNumber(tx, companyId, original, input);
    const created = await tx.journalEntry.create({
      data: {
        companyId,
        status: EJournalEntryStatus.Draft,
        kind: EJournalEntryKind.Reversal,
        // A reversal is made by the user even of a payroll entry: the CHECK of `origin` ties
        // PAYROLL_IMPORT to an import, and the reversal belongs to none (data-design 5.3).
        origin: EJournalEntryOrigin.Manual,
        reversesEntryId: original.id,
        reversalBasis: input.reversalBasis.trim(),
        postingDate: toDateColumn(input.postingDate),
        fiscalYearId: target.fiscalYear.id,
        periodId: target.id,
        // QT-21: the document of a reversal is dated the day it is posted (CHECK).
        documentDate: toDateColumn(input.postingDate),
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
      select: { id: true },
    });
    // 5.3: each line on the other side, under the same number; everything else as it was. What is
    // written after a merge names the partner kept (FIN-03 UC 4.9 step 2).
    await tx.journalEntryLine.createMany({
      data: original.lines.map(({ partner, ...line }) => ({
        ...line,
        partnerId: partner?.mergedIntoId ?? line.partnerId,
        debit: line.credit,
        credit: line.debit,
        journalEntryId: created.id,
        companyId,
        postingDate: toDateColumn(input.postingDate),
      })),
    });
    const files = input.basisFileIds.map((storedFileId) => ({
      storedFileId,
      purpose: EJournalAttachmentPurpose.ReversalBasis,
      fileCategory: null,
      note: null,
    }));
    await this.writer.takeOwnFiles(tx, companyId, files, actor);
    const attached = await Promise.all(
      files.map((file) =>
        tx.journalEntryAttachment.create({
          data: {
            ...file,
            journalEntryId: created.id,
            attachedById: actor.actorId,
            attachedAt: actor.at,
          },
          select: { id: true, storedFileId: true },
        }),
      ),
    );
    // Shown on the draft as they will be posted: the cash lines of the original, turned around.
    await this.cashFlow.copyReversed(tx, companyId, {
      originalId: original.id,
      reversalId: created.id,
    });
    return {
      result: { id: created.id, isReplay: false },
      auditEntries: [
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.JournalEntry,
          module: EAuditModule.Fin13,
          objectId: created.id,
          companyId,
          before: null,
          after: {
            kind: EJournalEntryKind.Reversal,
            reversesEntryId: original.id,
            postingDate: input.postingDate,
            documentNumberSource: number.source,
            documentNumber: number.documentNumber,
            reversalBasis: input.reversalBasis.trim(),
          },
        },
        ...attached.map((row): IAuditEntry => ({
          action: EAuditAction.Create,
          objectType: EAuditObjectType.JournalEntryAttachment,
          module: EAuditModule.Fin13,
          objectId: row.id,
          companyId,
          after: {
            journalEntryId: created.id,
            storedFileId: row.storedFileId,
            purpose: EJournalAttachmentPurpose.ReversalBasis,
          },
        })),
      ],
    };
  }

  /**
   * QT-24.1 (chốt 6a A9): the posting date falls in an open period of the year the reversal goes
   * to, held FOR SHARE until the draft is saved. Refused at the field `postingDate`.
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
    const issues = findReversalDateIssues(checked, postingDate, facts.reversalYear);
    if (issues.length > 0 || checked.period === null) {
      throw journalEntryErrors.invalid(issues);
    }
    return checked.period;
  }

  /**
   * M-19: the system numbers the document when a rule of the type of the original is in force on
   * the date; with none, the number the user typed, refused like one typed in a draft.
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
    const typed = input.documentNumber?.trim() ?? '';
    const number: IReversalNumber =
      lookup.rule === null
        ? { source: EDocumentNumberSource.Manual, documentNumber: typed }
        : { source: EDocumentNumberSource.System, documentNumber: null };
    if (number.source === EDocumentNumberSource.Manual && typed === '') {
      throw fieldsRejected([fieldError('documentNumber', EApiErrorCode.FieldRequired)]);
    }
    const issues = await this.numbering.findDocumentNumberIssues(tx, companyId, {
      entryId: null,
      origin: EJournalEntryOrigin.Manual,
      source: number.source,
      documentTypeId,
      documentDate: input.postingDate,
      documentNumber: number.documentNumber,
      lookup,
      posting: true,
    });
    if (issues.length > 0) {
      throw journalEntryErrors.invalid(
        issues.map((issue) => ({ ...issue, severity: EJournalIssueSeverity.Error })),
      );
    }
    return number;
  }

  /** Transaction 2 of 5.3: a refusal leaves the draft and goes in `postResult`. */
  private async post(
    actor: IReversalActor,
    reversalId: string,
    audit: IAuditContext,
  ): Promise<IJournalPostResult> {
    const saved = await this.prisma.journalEntry.findFirst({
      where: { id: reversalId, companyId: actor.companyId },
      select: { version: true },
    });
    if (saved === null) {
      throw journalEntryErrors.notFound();
    }
    try {
      await this.posting.post(
        actor.companyId,
        { id: reversalId, version: saved.version },
        audit,
        actor.actorId,
      );
      return { posted: true, code: null, issues: [] };
    } catch (error) {
      if (!(error instanceof AppException)) throw error;
      return {
        posted: false,
        code: error.code,
        issues: (error.details ?? []).filter(isJournalIssue),
      };
    }
  }

  /**
   * The same key sent again: the reversal the first request made, as it is now. A key the caller
   * used for another request is refused.
   */
  private async findReplay(
    companyId: string,
    createdById: string,
    idempotencyKey: string | null,
    originalId: string,
  ): Promise<string | null> {
    if (idempotencyKey === null) {
      return null;
    }
    const row = await this.prisma.journalEntry.findFirst({
      where: { companyId, createdById, idempotencyKey },
      select: { id: true, reversesEntryId: true },
    });
    if (row === null) {
      return null;
    }
    if (row.reversesEntryId !== originalId) {
      throw journalEntryErrors.rejected('Idempotency-Key: already used for another request');
    }
    return row.id;
  }

  /** A replay says what happened to the reversal since: posted, or still a draft. */
  private async answer(
    user: IAuthUser,
    reversalId: string,
    postResult: IJournalPostResult | null,
  ): Promise<IReversedJournalEntry> {
    const entry = await this.reads.readView(user, reversalId);
    return {
      entry,
      postResult: postResult ?? {
        posted: entry.status !== EJournalEntryStatus.Draft,
        code: null,
        issues: [],
      },
    };
  }
}
