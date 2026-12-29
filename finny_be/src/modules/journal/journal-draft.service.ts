import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalAttachmentPurpose,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
  IApiErrorDetail,
  ICreateJournalEntryInput,
  IJournalEntryInput,
  IJournalIssue,
  IJournalNotice,
  IJournalPostResult,
  ISavedJournalEntry,
  IUpdateJournalEntryInput,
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
import { IJournalAccess, JournalAccessService, seesPayroll } from './journal-access.service';
import { findBlankFields } from './journal-amend.rules';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import {
  composeEntrySnapshot,
  SAVED_ENTRY_SELECT,
  toEntryInput,
  toSavedBookRates,
  toSavedReferences,
  TSavedEntry,
} from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { IReversalOriginal } from './journal-issue.entry.rules';
import { JournalPostingService } from './journal-posting.service';

type TTx = Prisma.TransactionClient;

/** Who asks, where, and what they may do there. */
export interface IDraftRequest {
  user: IAuthUser;
  audit: IAuditContext;
  /** The route, for the log of a refusal. */
  path: string;
}

const isJournalIssue = (detail: IApiErrorDetail): detail is IJournalIssue => 'severity' in detail;

/** A saved draft and the version the posting that follows has to name. */
interface ISavedDraft {
  id: string;
  version: number;
  warnings: IJournalIssue[];
}

const SAVED_DRAFT_SELECT = {
  ...SAVED_ENTRY_SELECT,
  attachments: {
    where: { detachedAt: null },
    select: { id: true, storedFileId: true, purpose: true, fileCategory: true, note: true },
  },
} satisfies Prisma.JournalEntrySelect;

/**
 * QT-21 a, j: a reversal keeps a basis and at least one file of it, as route 3.4 asks when it is
 * made. A basis left out of the body stays as saved.
 */
const assertReversalBasis = ({
  reversalBasis,
  attachments,
}: Pick<IUpdateJournalEntryInput, 'reversalBasis' | 'attachments'>): void => {
  const hasFile = attachments.some(
    ({ purpose }) => purpose === EJournalAttachmentPurpose.ReversalBasis,
  );
  const blank = [
    ...(reversalBasis === undefined ? [] : findBlankFields({ reversalBasis })),
    ...(hasFile ? [] : ['attachments']),
  ];
  if (blank.length > 0) {
    throw fieldsRejected(blank.map((field) => fieldError(field, EApiErrorCode.FieldRequired)));
  }
};

/**
 * Routes 1.1, 1.2 and 1.3: a draft made, changed, deleted (UC 4.2, data-design 5.1). "Lưu và ghi
 * sổ" saves, then posts in a second transaction (5.3): a posting refused leaves the draft saved.
 */
@Injectable()
export class JournalDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly save: JournalDraftSaveService,
    private readonly read: JournalEntryReadService,
    private readonly posting: JournalPostingService,
  ) {}

  async create(
    request: IDraftRequest,
    input: ICreateJournalEntryInput,
    idempotencyKey: string | null,
  ): Promise<ISavedJournalEntry> {
    const { user, audit } = request;
    const companyId = workingCompanyOf(user);
    const access = await this.readAccess(request, companyId, input.post === true);
    if (idempotencyKey !== null) {
      const replay = await this.findCreated(companyId, user.id, idempotencyKey);
      if (replay !== null) {
        return this.answerReplay(companyId, replay, access);
      }
    }
    const actor: IDraftActor = { companyId, actorId: user.id, at: new Date() };
    let saved: ISavedDraft;
    try {
      saved = await this.save.inTransaction(audit, (tx) =>
        this.createInside(tx, actor, input, idempotencyKey),
      );
    } catch (error) {
      // Two requests with the same key at once: the second one answers what the first made.
      const replay =
        idempotencyKey !== null && isUniqueViolation(error)
          ? await this.findCreated(companyId, user.id, idempotencyKey)
          : null;
      if (replay === null) throw error;
      return this.answerReplay(companyId, replay, access);
    }
    return this.answerSaved(request, companyId, access, saved, input.post === true);
  }

  async update(
    request: IDraftRequest,
    id: string,
    input: IUpdateJournalEntryInput,
  ): Promise<ISavedJournalEntry> {
    const { user, audit } = request;
    const companyId = workingCompanyOf(user);
    const access = await this.readAccess(request, companyId, input.post === true);
    const actor: IDraftActor = { companyId, actorId: user.id, at: new Date() };
    const saved = await this.save.inTransaction(audit, (tx) =>
      this.updateInside(tx, actor, id, input),
    );
    return this.answerSaved(request, companyId, access, saved, input.post === true);
  }

  /**
   * QT-20: only a draft without a number, not of a payroll import, at the version read. The
   * `deleteMany` decides; the read before it only gives the audit log what was deleted.
   */
  async remove(request: IDraftRequest, id: string, version: number): Promise<void> {
    const { user, audit } = request;
    const companyId = workingCompanyOf(user);
    const actor: IDraftActor = { companyId, actorId: user.id, at: new Date() };
    await this.save.inTransaction(audit, async (tx) => {
      const before = await tx.journalEntry.findFirst({
        where: { id, companyId },
        select: SAVED_DRAFT_SELECT,
      });
      const deleted = await tx.journalEntry.deleteMany({
        where: {
          id,
          companyId,
          version,
          status: EJournalEntryStatus.Draft,
          entryNumber: null,
          payrollImportId: null,
        },
      });
      if (deleted.count === 0 || before === null) {
        throw await this.explainRefusal(tx, companyId, id, true);
      }
      const entryInput = toEntryInput(before);
      return {
        result: undefined,
        auditEntries: [
          this.save.composeAuditEntry(EAuditAction.Delete, actor, id, {
            before: composeEntrySnapshot(entryInput, before.totalAmount.toNumber()),
            after: null,
          }),
          // Data-design section 6: one DELETE per file link, with the trace of the draft.
          ...before.attachments.map((attachment): IAuditEntry => ({
            action: EAuditAction.Delete,
            objectType: EAuditObjectType.JournalEntryAttachment,
            module: EAuditModule.Fin13,
            objectId: attachment.id,
            companyId,
            before: { journalEntryId: id, storedFileId: attachment.storedFileId },
            after: null,
          })),
        ],
      };
    });
  }

  /** The cells of the caller; "Lưu và ghi sổ" needs Ghi sổ too, checked before anything is saved. */
  private async readAccess(
    request: IDraftRequest,
    companyId: string,
    wantsPost: boolean,
  ): Promise<IJournalAccess> {
    const access = await this.access.read(request.user.id, companyId);
    if (wantsPost) {
      await this.access.assertAnyCell(
        access,
        [EPermissionAction.Post],
        request.audit,
        request.path,
      );
    }
    return access;
  }

  private async createInside(
    tx: TTx,
    actor: IDraftActor,
    input: ICreateJournalEntryInput,
    idempotencyKey: string | null,
  ) {
    await this.assertCopySource(tx, actor.companyId, input);
    const prepared = await this.save.prepare(tx, actor.companyId, input, {
      entryId: null,
      origin: EJournalEntryOrigin.Manual,
      reversalOf: null,
      lockPeriodIds: [],
      attachedFileCount: input.attachments.length,
    });
    const columns = this.save.composeEntryColumns(prepared);
    const created = await tx.journalEntry.create({
      data: {
        ...columns,
        postingDate: toDateColumn(columns.postingDate),
        documentDate: columns.documentDate === null ? null : toDateColumn(columns.documentDate),
        companyId: actor.companyId,
        status: EJournalEntryStatus.Draft,
        kind: EJournalEntryKind.Normal,
        origin: EJournalEntryOrigin.Manual,
        copiedFromEntryId: input.copiedFromEntryId ?? null,
        copyKind: input.copyKind ?? null,
        idempotencyKey,
        createdById: actor.actorId,
        updatedById: actor.actorId,
      },
      select: { id: true, version: true },
    });
    const target = { id: created.id, companyId: actor.companyId, postingDate: columns.postingDate };
    const fileEntries = await this.save.writeContent(
      tx,
      actor,
      target,
      {
        prepared,
        attachments: input.attachments,
        cashFlowOverrides: input.cashFlowOverrides,
      },
      { lineIds: [], attachments: [] },
    );
    const copy =
      input.copiedFromEntryId === undefined
        ? {}
        : { copiedFromEntryId: input.copiedFromEntryId, copyKind: input.copyKind ?? null };
    return {
      result: {
        id: created.id,
        version: created.version,
        warnings: this.save.warningsOf(prepared),
      },
      auditEntries: [
        this.save.composeAuditEntry(EAuditAction.Create, actor, created.id, {
          before: null,
          after: { ...this.save.snapshotOf(prepared), ...copy },
        }),
        ...fileEntries,
      ],
    };
  }

  private async updateInside(
    tx: TTx,
    actor: IDraftActor,
    id: string,
    input: IUpdateJournalEntryInput,
  ) {
    // 5.1 step 3: the first statement checks the version and locks the row in one go.
    const claimed = await tx.journalEntry.updateMany({
      where: {
        id,
        companyId: actor.companyId,
        version: input.version,
        status: EJournalEntryStatus.Draft,
      },
      data: { version: { increment: 1 }, updatedById: actor.actorId },
    });
    if (claimed.count === 0) {
      throw await this.explainRefusal(tx, actor.companyId, id, false);
    }
    const saved = await tx.journalEntry.findUniqueOrThrow({
      where: { id },
      select: SAVED_DRAFT_SELECT,
    });
    if (saved.kind === EJournalEntryKind.Reversal) {
      assertReversalBasis(input);
    }
    const effective = this.composeEffectiveInput(saved, input);
    const prepared = await this.save.prepare(tx, actor.companyId, effective, {
      entryId: id,
      origin: saved.origin,
      reversalOf: await this.findReversalOriginal(tx, actor.companyId, saved),
      savedLines: toSavedReferences(saved),
      savedBookRates: toSavedBookRates(saved),
      lockPeriodIds: [saved.periodId],
      attachedFileCount: effective.attachments.length,
    });
    const columns = this.save.composeEntryColumns(prepared);
    await tx.journalEntry.update({
      where: { id },
      data: {
        ...columns,
        postingDate: toDateColumn(columns.postingDate),
        documentDate: columns.documentDate === null ? null : toDateColumn(columns.documentDate),
        ...(saved.kind === EJournalEntryKind.Reversal && input.reversalBasis !== undefined
          ? { reversalBasis: input.reversalBasis.trim() }
          : {}),
      },
    });
    const target = { id, companyId: actor.companyId, postingDate: columns.postingDate };
    const fileEntries = await this.save.writeContent(
      tx,
      actor,
      target,
      {
        prepared,
        attachments: effective.attachments,
        cashFlowOverrides: effective.cashFlowOverrides,
      },
      { lineIds: saved.lines.map((line) => line.id), attachments: saved.attachments },
    );
    const savedInput = toEntryInput(saved);
    return {
      result: { id, version: input.version + 1, warnings: this.save.warningsOf(prepared) },
      auditEntries: [
        this.save.composeAuditEntry(EAuditAction.Update, actor, id, {
          before: composeEntrySnapshot(savedInput, saved.totalAmount.toNumber()),
          after: this.save.snapshotOf(prepared),
        }),
        ...fileEntries,
      ],
    };
  }

  /**
   * Data-design 5.1, last paragraph: a draft of a payroll import keeps its date and its document
   * type; a reversal changes only its date, its basis and its files, the rest is kept as saved. Its
   * document date goes with its posting date (QT-21, the CHECK of `journal_entries`).
   */
  private composeEffectiveInput(
    saved: TSavedEntry,
    input: IUpdateJournalEntryInput,
  ): IJournalEntryInput {
    if (saved.payrollImportId !== null) {
      const savedInput = toEntryInput(saved);
      if (
        input.postingDate !== savedInput.postingDate ||
        input.documentTypeId !== savedInput.documentTypeId
      ) {
        throw journalEntryErrors.inPayrollImport();
      }
    }
    if (saved.kind !== EJournalEntryKind.Reversal) {
      return input;
    }
    return {
      ...toEntryInput(saved),
      postingDate: input.postingDate,
      documentDate: input.postingDate,
      attachments: input.attachments,
    };
  }

  private async findReversalOriginal(
    tx: TTx,
    companyId: string,
    saved: TSavedEntry,
  ): Promise<IReversalOriginal | null> {
    if (saved.reversesEntryId === null) {
      return null;
    }
    return tx.journalEntry.findFirst({
      where: { id: saved.reversesEntryId, companyId },
      select: { status: true, entryNumber: true },
    });
  }

  /** QT-77: a copy names an entry of the same company, and says which kind of copy it is. */
  private async assertCopySource(
    tx: TTx,
    companyId: string,
    input: ICreateJournalEntryInput,
  ): Promise<void> {
    const { copiedFromEntryId, copyKind } = input;
    if (copiedFromEntryId === undefined && copyKind === undefined) {
      return;
    }
    const found =
      copiedFromEntryId === undefined || copyKind === undefined
        ? 0
        : await tx.journalEntry.count({ where: { id: copiedFromEntryId, companyId } });
    if (found === 0) {
      throw journalEntryErrors.rejected(
        'copiedFromEntryId, copyKind: both name an entry of the working company',
      );
    }
  }

  /**
   * Why the conditional write touched no row: read once more to say which refusal it is. A draft
   * of a payroll import is refused as such only where its import keeps it (`payrollBlocks`).
   */
  private async explainRefusal(
    tx: TTx,
    companyId: string,
    id: string,
    payrollBlocks: boolean,
  ): Promise<AppException> {
    const row = await tx.journalEntry.findFirst({
      where: { id, companyId },
      select: { status: true, entryNumber: true, payrollImportId: true },
    });
    if (row === null) {
      return journalEntryErrors.notFound();
    }
    if (row.status !== EJournalEntryStatus.Draft) {
      return journalEntryErrors.notDraft(row.status, row.entryNumber);
    }
    if (payrollBlocks && row.payrollImportId !== null) {
      return journalEntryErrors.inPayrollImport();
    }
    return journalEntryErrors.stale();
  }

  private async findCreated(
    companyId: string,
    createdById: string,
    idempotencyKey: string,
  ): Promise<string | null> {
    const row = await this.prisma.journalEntry.findFirst({
      where: { companyId, createdById, idempotencyKey },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  /** The same key sent again: the entry the first request made, as it is now. */
  private async answerReplay(
    companyId: string,
    id: string,
    access: IJournalAccess,
  ): Promise<ISavedJournalEntry> {
    const entry = await this.read.findView(this.prisma, companyId, id, {
      canSeePayroll: seesPayroll(access),
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return { entry, issues: [], notices: [], postResult: null };
  }

  /** 5.3: the second transaction, when asked; its refusal goes in `postResult`. */
  private async answerSaved(
    request: IDraftRequest,
    companyId: string,
    access: IJournalAccess,
    saved: ISavedDraft,
    wantsPost: boolean,
  ): Promise<ISavedJournalEntry> {
    let postResult: IJournalPostResult | null = null;
    let notices: IJournalNotice[] = [];
    if (wantsPost) {
      try {
        notices = await this.posting.post(
          companyId,
          { id: saved.id, version: saved.version },
          request.audit,
          request.user.id,
        );
        postResult = { posted: true, code: null, issues: [] };
      } catch (error) {
        if (!(error instanceof AppException)) throw error;
        postResult = {
          posted: false,
          code: error.code,
          issues: (error.details ?? []).filter(isJournalIssue),
        };
      }
    }
    const entry = await this.read.findView(this.prisma, companyId, saved.id, {
      canSeePayroll: seesPayroll(access),
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return {
      entry,
      issues: postResult?.posted === true ? [] : saved.warnings,
      notices,
      postResult,
    };
  }
}
