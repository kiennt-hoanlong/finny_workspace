import {
  EApiErrorCode,
  EAuditAction,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPermissionAction,
  IApiErrorDetail,
  ICreateJournalEntryInput,
  IJournalEntry,
  IJournalEntryInput,
  IJournalIssue,
  IJournalNotice,
  IJournalPostResult,
  IPostedJournalEntry,
  ISavedJournalEntry,
  IUpdateJournalEntryInput,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EntryImportStateService } from './entry-import-state.service';
import { IJournalAccess, JournalAccessService, seesPayroll } from './journal-access.service';
import { JournalDraftDeletionService } from './journal-draft-deletion.service';
import {
  IReadDraft,
  ISavedDraft,
  JournalDraftRepeatService,
  TDraftInput,
} from './journal-draft-repeat.service';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import {
  composeEntrySnapshot,
  SAVED_DRAFT_SELECT,
  toEntryInput,
  toSavedBookRates,
  toSavedReferences,
  TSavedEntry,
} from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { hasHiddenLines } from './journal-entry.view';
import { hidesPay, PAY_MONTH_SELECT, PAY_ORIGIN_SELECT, payMonthOf } from './journal-payroll.rules';
import { JournalPostingService } from './journal-posting.service';
import { composePaidIssue } from './payroll-import-paid.rules';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import { PayrollImportPostingService } from './payroll-import-posting.service';
import { PayrollImportStateService } from './payroll-import-state.service';

type TTx = Prisma.TransactionClient;

/** Who asks, where, and what they may do there. */
export interface IDraftRequest {
  user: IAuthUser;
  audit: IAuditContext;
  /** The route, for the log of a refusal. */
  path: string;
}

const isJournalIssue = (detail: IApiErrorDetail): detail is IJournalIssue => 'severity' in detail;

const isPaidAlready = (error: unknown): boolean =>
  error instanceof AppException &&
  (error.details ?? []).some(({ code }) => code === EJournalIssueCode.EmployeePaidAlready);

/** What came of the posting that was asked for, and what it told. */
interface IPostOutcome {
  postResult: IJournalPostResult;
  notices: IJournalNotice[];
}

const POSTED: IJournalPostResult = { posted: true, code: null, issues: [] };

/**
 * Routes 1.1, 1.2, 1.3 and 2.1: a draft made, changed, deleted (UC 4.2, data-design 5.1), posted
 * (UC 4.4). "Lưu và ghi sổ" saves, then posts in a second transaction (5.3): a posting refused
 * leaves the draft saved.
 */
@Injectable()
export class JournalDraftService {
  private readonly logger = new Logger(JournalDraftService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly save: JournalDraftSaveService,
    private readonly repeats: JournalDraftRepeatService,
    private readonly read: JournalEntryReadService,
    private readonly posting: JournalPostingService,
    private readonly changes: JournalEntryChangesService,
    private readonly deletion: JournalDraftDeletionService,
    private readonly payrollPosting: PayrollImportPostingService,
    private readonly payrollState: PayrollImportStateService,
    private readonly entryImports: EntryImportStateService,
    private readonly payments: PayrollImportPaidService,
  ) {}

  async create(
    request: IDraftRequest,
    input: ICreateJournalEntryInput,
    idempotencyKey: string | null,
  ): Promise<ISavedJournalEntry> {
    const { user, audit } = request;
    const companyId = workingCompanyOf(user);
    const access = await this.readAccess(request, companyId, input.post === true);
    await this.assertSeesCopySource(companyId, access, input);
    const actor: IDraftActor = { companyId, actorId: user.id, at: new Date() };
    const saved =
      (await this.saveOverMade(audit, actor, input, idempotencyKey)) ??
      (await this.createOnce(audit, actor, input, idempotencyKey));
    return this.answerSaved(audit, actor, access, saved, input);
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
    const saved = await this.save.inTransaction(audit, async (tx) => {
      await this.assertSeesEveryLine(tx, companyId, access, { id, version: input.version });
      return this.updateInside(tx, actor, id, input);
    });
    return this.answerSaved(audit, actor, access, saved, input);
  }

  /**
   * QT-20: only a draft without a number, at the version read. The `deleteMany` decides; the read
   * before it only gives the audit log what was deleted, and the import the draft is of (UC 4.16 and
   * UC 4.17, 5d), whose row is held first as by whoever posts it, and which may go with its last
   * draft (1307-q2). Asked again by whoever deleted it, it is done (FIN-01 mục 6 dòng 7).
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
      const followImport = await this.holdImport(tx, actor, before);
      const deleted = await tx.journalEntry.deleteMany({
        where: { id, companyId, version, status: EJournalEntryStatus.Draft, entryNumber: null },
      });
      if (deleted.count === 0 || before === null) {
        const removal = await this.changes.findRemoval(tx, id, companyId);
        if (removal?.actorId === actor.actorId) {
          return { result: undefined, auditEntries: [] };
        }
        throw await this.explainRefusal(tx, actor, id);
      }
      return {
        result: undefined,
        auditEntries: [...this.deletion.composeAudits(actor, before), ...(await followImport())],
      };
    });
  }

  /** Holds the import of a draft; the answer says what became of it once the draft is deleted. */
  private async holdImport(
    tx: TTx,
    actor: IDraftActor,
    draft: Pick<TSavedEntry, 'payrollImportId' | 'entryImportId'> | null,
  ): Promise<() => Promise<IAuditEntry[]>> {
    const { payrollImportId = null, entryImportId = null } = draft ?? {};
    if (payrollImportId !== null) {
      const held = await this.payrollState.find(tx, actor.companyId, payrollImportId);
      return async () => (held === null ? [] : this.payrollState.followDeletion(tx, actor, held));
    }
    const held =
      entryImportId === null
        ? null
        : await this.entryImports.find(tx, actor.companyId, entryImportId);
    return async () => (held === null ? [] : this.entryImports.followDeletion(tx, actor, held));
  }

  /** "Ghi sổ" on the page of a draft: posts it, then answers it as its author now reads it. */
  async post(
    { user, audit }: Omit<IDraftRequest, 'path'>,
    draft: IReadDraft,
  ): Promise<IPostedJournalEntry> {
    const companyId = workingCompanyOf(user);
    const actor: IDraftActor = { companyId, actorId: user.id, at: new Date() };
    const notices = await this.postAsRead(audit, actor, draft);
    return { entry: await this.read.readView(user, draft.id), notices };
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

  /**
   * A new entry whose key has made one already; `null` when it made none, or a draft deleted since.
   * The same content is not written twice. Another one goes over that draft while it is at the
   * version its form names, and as the caller left it: that needs no right to change drafts. When it
   * is not, the caller is told what became of the entry (MSG-CHUNG-02, 03). Without a version it may
   * be the older of the two, come late: it is refused.
   */
  private async saveOverMade(
    audit: IAuditContext,
    actor: IDraftActor,
    input: ICreateJournalEntryInput,
    idempotencyKey: string | null,
  ): Promise<ISavedDraft | null> {
    const { replacesVersion: version } = input;
    if (idempotencyKey === null) {
      if (version !== undefined) {
        throw journalEntryErrors.rejected('replacesVersion: only with an Idempotency-Key');
      }
      return null;
    }
    const made = await this.prisma.journalEntry.findFirst({
      where: { companyId: actor.companyId, createdById: actor.actorId, idempotencyKey },
      select: { id: true },
    });
    if (made === null) {
      return null;
    }
    const repeated = await this.repeats.findSaved(this.prisma, actor, made.id, input);
    if (repeated !== null) {
      return repeated;
    }
    if (version === undefined) {
      throw journalEntryErrors.alreadyMade();
    }
    return this.save.inTransaction(audit, (tx) =>
      this.updateInside(tx, actor, made.id, { ...input, version }, { updatedById: actor.actorId }),
    );
  }

  private async createOnce(
    audit: IAuditContext,
    actor: IDraftActor,
    input: ICreateJournalEntryInput,
    idempotencyKey: string | null,
  ): Promise<ISavedDraft> {
    try {
      return await this.save.inTransaction(audit, (tx) =>
        this.createInside(tx, actor, input, idempotencyKey),
      );
    } catch (error) {
      // Two requests with the same key at once: the second one finds what the first made, by that key
      // or as the pay it may not make twice.
      const made =
        isUniqueViolation(error) || isPaidAlready(error)
          ? await this.saveOverMade(audit, actor, input, idempotencyKey)
          : null;
      if (made === null) throw error;
      return made;
    }
  }

  private async createInside(
    tx: TTx,
    actor: IDraftActor,
    input: ICreateJournalEntryInput,
    idempotencyKey: string | null,
  ): Promise<{ result: ISavedDraft; auditEntries: IAuditEntry[] }> {
    const payrollSourceMonth = await this.holdCopySource(tx, actor.companyId, input);
    await this.assertPaidOnce(tx, actor.companyId, input);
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
        payrollSourceMonth,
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
      result: { id: created.id, version: created.version, prepared },
      auditEntries: [
        this.save.composeAuditEntry(EAuditAction.Create, actor, created.id, {
          before: null,
          after: { ...this.save.snapshotOf(prepared), ...copy },
        }),
        ...fileEntries,
      ],
    };
  }

  /** `only`: what else the draft must be for this save to go over it. */
  private async updateInside(
    tx: TTx,
    actor: IDraftActor,
    id: string,
    input: IUpdateJournalEntryInput,
    only: { updatedById?: string } = {},
  ): Promise<{ result: ISavedDraft; auditEntries: IAuditEntry[] }> {
    // 5.1 step 3: the first statement checks the version and locks the row in one go.
    const claimed = await tx.journalEntry.updateMany({
      where: {
        id,
        companyId: actor.companyId,
        version: input.version,
        status: EJournalEntryStatus.Draft,
        ...only,
      },
      data: { version: { increment: 1 }, updatedById: actor.actorId },
    });
    if (claimed.count === 0) {
      const repeated = await this.repeats.findSaved(tx, actor, id, input);
      if (repeated !== null) {
        return { result: repeated, auditEntries: [] };
      }
      throw await this.explainRefusal(tx, actor, id);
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
      result: { id, version: input.version + 1, prepared },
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

  /**
   * QT-59 d: who may not see the pay an entry is about makes nothing from it, as the form is not
   * filled with it either (route 1.5). What an entry is about never changes: nothing is held here.
   */
  private async assertSeesCopySource(
    companyId: string,
    access: IJournalAccess,
    { copiedFromEntryId }: ICreateJournalEntryInput,
  ): Promise<void> {
    if (copiedFromEntryId === undefined) {
      return;
    }
    const source = await this.prisma.journalEntry.findFirst({
      where: { id: copiedFromEntryId, companyId },
      select: PAY_ORIGIN_SELECT,
    });
    if (source !== null && hidesPay(source, { canSeePayroll: seesPayroll(access) })) {
      throw journalEntryErrors.rejected('copiedFromEntryId: this entry cannot be copied');
    }
  }

  /**
   * QT-59 d: the form of whoever may not see pay holds a total in place of the lines hidden from
   * them, and saving it would lose those lines. A version never changes what it holds, and the save
   * goes over the one it names: nothing is held here. Any other version is left for the save to tell.
   */
  private async assertSeesEveryLine(
    tx: TTx,
    companyId: string,
    access: IJournalAccess,
    { id, version }: IReadDraft,
  ): Promise<void> {
    const draft = await this.findWithHiddenLines(tx, companyId, access, id);
    if (draft?.version === version) {
      throw journalEntryErrors.linesHidden();
    }
  }

  /** The draft as the caller reads it, some of its lines a total; `null` when they see them all. */
  private async findWithHiddenLines(
    db: TTx,
    companyId: string,
    access: IJournalAccess,
    id: string,
  ): Promise<IJournalEntry | null> {
    if (seesPayroll(access)) {
      return null;
    }
    const draft = await this.read.findView(db, companyId, id, { canSeePayroll: false });
    return draft !== null && hasHiddenLines(draft) ? draft : null;
  }

  /**
   * QT-77: a copy names an entry of the same company, and says which kind of copy it is. That entry
   * is held until the copy is saved: a draft deleted meanwhile would no longer tell what pay the copy
   * is about, which is the answer (`payMonthOf`).
   */
  private async holdCopySource(
    tx: TTx,
    companyId: string,
    { copiedFromEntryId, copyKind }: ICreateJournalEntryInput,
  ): Promise<Date | null> {
    if (copiedFromEntryId === undefined && copyKind === undefined) {
      return null;
    }
    const held =
      copiedFromEntryId === undefined || copyKind === undefined
        ? []
        : await tx.$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "journal_entries"
            WHERE "id" = ${copiedFromEntryId} AND "companyId" = ${companyId}
            FOR KEY SHARE`;
    const [source] = held;
    if (source === undefined) {
      throw journalEntryErrors.rejected(
        'copiedFromEntryId, copyKind: both name an entry of the working company',
      );
    }
    return payMonthOf(
      await tx.journalEntry.findUniqueOrThrow({
        where: { id: source.id },
        select: PAY_MONTH_SELECT,
      }),
    );
  }

  /**
   * UC 4.16, 2i: "Lập lại bút toán đúng" pays nobody twice for a month. Another file may pay the
   * employee since, someone may have made the entry again already, or it is back in the books from
   * its reversal.
   */
  private async assertPaidOnce(
    tx: TTx,
    companyId: string,
    { copiedFromEntryId, copyKind }: ICreateJournalEntryInput,
  ): Promise<void> {
    if (copiedFromEntryId === undefined || copyKind !== EJournalEntryCopyKind.Redo) {
      return;
    }
    await this.payments.holdMonthOf(tx, companyId, copiedFromEntryId);
    const paid = await this.payments.findOther(tx, companyId, copiedFromEntryId);
    if (paid !== null) {
      throw journalEntryErrors.invalid([composePaidIssue(paid)]);
    }
  }

  /**
   * Why the conditional write touched no row: the draft was saved, posted or deleted since the page
   * read it, by whom and when (UC 4.2, MSG-CHUNG-02, 03, 10).
   */
  private async explainRefusal(
    tx: TTx,
    { companyId, actorId }: IDraftActor,
    id: string,
  ): Promise<AppException> {
    const found = await tx.journalEntry.count({ where: { id, companyId } });
    if (found > 0) {
      return this.changes.describeChange(tx, id, actorId);
    }
    const removal = await this.changes.findRemoval(tx, id, companyId);
    return removal?.refusal ?? journalEntryErrors.notFound();
  }

  /** One of a payroll import takes its import along (UC 4.16, 5d). */
  private async postDraft(
    audit: IAuditContext,
    actor: IDraftActor,
    draft: IReadDraft,
  ): Promise<IJournalNotice[]> {
    const { companyId, actorId } = actor;
    // An entry never changes hands between imports: what is read here holds under the locks. So do
    // its lines, of the version that is posted.
    const [row, access] = await Promise.all([
      this.prisma.journalEntry.findFirst({
        where: { id: draft.id, companyId },
        select: { payrollImportId: true },
      }),
      this.access.read(actorId, companyId),
    ]);
    const payrollImportId = row?.payrollImportId ?? null;
    if (payrollImportId === null) {
      const hidden = await this.findWithHiddenLines(this.prisma, companyId, access, draft.id);
      const ask = { ...draft, isPayHidden: hidden !== null };
      return this.posting.post(companyId, ask, audit, actorId);
    }
    await this.payrollPosting.postDraft(audit, actor, { ...draft, payrollImportId });
    return [];
  }

  /**
   * The draft as the page read it, or why it is no longer: posted already by whoever asks again,
   * which is what they are told (FIN-01 mục 6 dòng 7), posted by someone else (UC 4.4 8b), saved or
   * deleted since (MSG-CHUNG-02, 03, 10).
   */
  private async postAsRead(
    audit: IAuditContext,
    actor: IDraftActor,
    draft: IReadDraft,
  ): Promise<IJournalNotice[]> {
    try {
      return await this.postDraft(audit, actor, draft);
    } catch (error) {
      if (!(error instanceof AppException)) throw error;
      if (error.code === EApiErrorCode.JournalEntryNotDraft) {
        const told = await this.repeats.findPosted(this.prisma, actor, draft);
        if (told === null) throw error;
        return told;
      }
      const isGone =
        error.code === EApiErrorCode.JournalEntryStale ||
        error.code === EApiErrorCode.JournalEntryNotFound;
      throw isGone ? await this.explainRefusal(this.prisma, actor, draft.id) : error;
    }
  }

  /** The draft as it is now, posted first when "Lưu và ghi sổ" asks for it. */
  private async answerSaved(
    audit: IAuditContext,
    actor: IDraftActor,
    access: IJournalAccess,
    saved: ISavedDraft,
    input: TDraftInput,
  ): Promise<ISavedJournalEntry> {
    const outcome = input.post === true ? await this.postSaved(audit, actor, saved, input) : null;
    const entry = await this.read.findView(this.prisma, actor.companyId, saved.id, {
      canSeePayroll: seesPayroll(access),
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return {
      entry,
      issues: outcome?.postResult.posted === true ? [] : this.save.warningsOf(saved.prepared),
      notices: outcome?.notices ?? [],
      postResult: outcome?.postResult ?? null,
    };
  }

  /**
   * 5.3: the second transaction; its refusal goes in `postResult`. So does a failure half-way, which
   * wrote nothing (UC 4.4, 8d): the draft is saved all the same, and the caller has to know.
   */
  private async postSaved(
    audit: IAuditContext,
    actor: IDraftActor,
    saved: ISavedDraft,
    input: TDraftInput,
  ): Promise<IPostOutcome> {
    if (saved.isPosted === true) {
      return this.answerPosted(actor.companyId, saved);
    }
    const { id, version } = saved;
    try {
      const notices = await this.postDraft(audit, actor, { id, version });
      return { postResult: POSTED, notices };
    } catch (error) {
      const refusal = error instanceof AppException ? error : null;
      if (refusal === null) {
        this.logger.error({ err: error, entryId: id }, 'The posting of a draft just saved failed');
      }
      // The same press sent twice at once: the other one has posted the entry meanwhile. So has this
      // one when it failed only after its commit.
      const mayBePosted = refusal === null || refusal.code === EApiErrorCode.JournalEntryNotDraft;
      const repeated = mayBePosted
        ? await this.repeats.findSaved(this.prisma, actor, id, input)
        : null;
      if (repeated?.isPosted === true) {
        return this.answerPosted(actor.companyId, repeated);
      }
      const code = refusal?.code ?? EApiErrorCode.Internal;
      const issues = (refusal?.details ?? []).filter(isJournalIssue);
      return { postResult: { posted: false, code, issues }, notices: [] };
    }
  }

  /** "Lưu và ghi sổ" sent again: what the first one was told. */
  private async answerPosted(companyId: string, saved: ISavedDraft): Promise<IPostOutcome> {
    const notices = await this.repeats.findPostingNotices(this.prisma, companyId, saved);
    return { postResult: POSTED, notices };
  }
}
