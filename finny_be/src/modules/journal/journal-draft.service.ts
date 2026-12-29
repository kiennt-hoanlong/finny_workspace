import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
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
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IJournalAccess, JournalAccessService, seesPayroll } from './journal-access.service';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { isSameDraft } from './journal-entry-repeat.rules';
import {
  composeEntrySnapshot,
  SAVED_ENTRY_SELECT,
  toEntryInput,
  toSavedBookRates,
  toSavedReferences,
  TSavedEntry,
} from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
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
  /** "Lưu và ghi sổ" sent again once it has posted the entry: nothing is left to post. */
  isPosted?: boolean;
}

const POSTED: IJournalPostResult = { posted: true, code: null, issues: [] };

const SAVED_DRAFT_SELECT = {
  ...SAVED_ENTRY_SELECT,
  attachments: {
    where: { detachedAt: null },
    select: { id: true, storedFileId: true, purpose: true, fileCategory: true, note: true },
  },
} satisfies Prisma.JournalEntrySelect;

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
    private readonly changes: JournalEntryChangesService,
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
   * `deleteMany` decides; the read before it only gives the audit log what was deleted. Asked again
   * by whoever deleted it, it is done (FIN-01 mục 6 dòng 7).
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
        const removal = await this.changes.findRemoval(tx, id, companyId);
        if (removal?.actorId === actor.actorId) {
          return { result: undefined, auditEntries: [] };
        }
        throw await this.explainRefusal(tx, actor, id, true);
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
  ): Promise<{ result: ISavedDraft; auditEntries: IAuditEntry[] }> {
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
      const repeated = await this.findRepeated(tx, actor, id, input);
      if (repeated !== null) {
        return { result: repeated, auditEntries: [] };
      }
      throw await this.explainRefusal(tx, actor, id, false);
    }
    const saved = await tx.journalEntry.findUniqueOrThrow({
      where: { id },
      select: SAVED_DRAFT_SELECT,
    });
    if (saved.kind === EJournalEntryKind.Reversal) {
      throw journalEntryErrors.reversalDraft();
    }
    this.assertImportKept(saved, input);
    const prepared = await this.save.prepare(tx, actor.companyId, input, {
      entryId: id,
      origin: saved.origin,
      saved: toSavedReferences(saved),
      savedBookRates: toSavedBookRates(saved),
      lockPeriodIds: [saved.periodId],
      attachedFileCount: input.attachments.length,
    });
    const columns = this.save.composeEntryColumns(prepared);
    await tx.journalEntry.update({
      where: { id },
      data: {
        ...columns,
        postingDate: toDateColumn(columns.postingDate),
        documentDate: columns.documentDate === null ? null : toDateColumn(columns.documentDate),
      },
    });
    const target = { id, companyId: actor.companyId, postingDate: columns.postingDate };
    const fileEntries = await this.save.writeContent(
      tx,
      actor,
      target,
      {
        prepared,
        attachments: input.attachments,
        cashFlowOverrides: input.cashFlowOverrides,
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
   * The draft sent again by whoever saved it last, as after an answer that never came: it is saved,
   * so nothing is written and the answer is that of the first time (FIN-01 mục 6 dòng 7). Once
   * "Lưu và ghi sổ" has posted it, only "Lưu và ghi sổ" is that save again. `null` when it is
   * another save, one with indicators chosen by hand included: those are not compared.
   */
  private async findRepeated(
    tx: TTx,
    { companyId, actorId }: IDraftActor,
    id: string,
    input: IUpdateJournalEntryInput,
  ): Promise<ISavedDraft | null> {
    const saved = await tx.journalEntry.findFirst({
      where: { id, companyId, updatedById: actorId, kind: EJournalEntryKind.Normal },
      select: SAVED_DRAFT_SELECT,
    });
    const isPosted = saved?.status === EJournalEntryStatus.Posted && input.post === true;
    if (saved === null || !(isPosted || saved.status === EJournalEntryStatus.Draft)) {
      return null;
    }
    const prepared = await this.save.compose(tx, companyId, input, {
      entryId: id,
      origin: saved.origin,
      saved: toSavedReferences(saved),
      savedBookRates: toSavedBookRates(saved),
      attachedFileCount: input.attachments.length,
    });
    const isSame =
      input.cashFlowOverrides.length === 0 &&
      isSameDraft(
        { ...toEntryInput(saved), attachments: saved.attachments },
        { ...prepared.header, lines: prepared.lines },
      );
    return isSame
      ? { id, version: saved.version, warnings: this.save.warningsOf(prepared), isPosted }
      : null;
  }

  /**
   * Data-design 5.1, last paragraph: a draft of a payroll import keeps its date and its document
   * type.
   */
  private assertImportKept(saved: TSavedEntry, input: IJournalEntryInput): void {
    if (saved.payrollImportId === null) {
      return;
    }
    const savedInput = toEntryInput(saved);
    if (
      input.postingDate !== savedInput.postingDate ||
      input.documentTypeId !== savedInput.documentTypeId
    ) {
      throw journalEntryErrors.inPayrollImport();
    }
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
   * of a payroll import is refused as such only where its import keeps it (`payrollBlocks`). Any
   * other was saved, posted or deleted since the page read it: who did, and when (UC 4.2,
   * MSG-CHUNG-02, 03, 10).
   */
  private async explainRefusal(
    tx: TTx,
    { companyId, actorId }: IDraftActor,
    id: string,
    payrollBlocks: boolean,
  ): Promise<AppException> {
    const row = await tx.journalEntry.findFirst({
      where: { id, companyId },
      select: { status: true, payrollImportId: true },
    });
    if (row === null) {
      const removal = await this.changes.findRemoval(tx, id, companyId);
      return removal?.refusal ?? journalEntryErrors.notFound();
    }
    const isImportDraft = row.status === EJournalEntryStatus.Draft && row.payrollImportId !== null;
    return payrollBlocks && isImportDraft
      ? journalEntryErrors.inPayrollImport()
      : this.changes.describeChange(tx, id, actorId);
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
    let postResult: IJournalPostResult | null = saved.isPosted === true ? POSTED : null;
    let notices: IJournalNotice[] = [];
    if (wantsPost && postResult === null) {
      try {
        notices = await this.posting.post(
          companyId,
          { id: saved.id, version: saved.version },
          request.audit,
          request.user.id,
        );
        postResult = POSTED;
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
