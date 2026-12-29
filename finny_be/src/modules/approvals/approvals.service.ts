import {
  APPROVAL_REASON_MAX_LENGTH,
  composePermissionCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EStoredFilePurpose,
  IApprovalChange,
  IApprovalRequest,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IStoredFileContent, UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { approvalRefusal } from './approval-errors';
import { ApprovalHandlerRegistry, IStoredApproval } from './approval-handlers';
import {
  composeFallbackOrder,
  findApprovalRights,
  IApprovalDeciders,
  ICeoHolder,
  isReminderDue,
  maySeeRequest,
  resolveApprovalDeciders,
} from './approval.rules';

type TClient = Prisma.TransactionClient;

/** What a module sends to make a change wait for the CEO. */
export interface IApprovalSubmission {
  kind: EApprovalRequestKind;
  companyId: string;
  targetType: EApprovalTargetType;
  targetKey: string;
  /** The record's code, e.g. VCB-HL. */
  targetLabel: string;
  /** What the decider's notice adds after the request, e.g. "từ ngày 20 sang ngày 15". */
  detail?: string;
  changes: IApprovalChange[];
  /** What the handler applies once confirmed. */
  data: Record<string, unknown>;
  reason: string;
  evidenceFileIds: string[];
  requesterId: string;
}

/** Bảng 4.9 dòng 1, as the notices and the screen name the change. */
const KIND_LABELS: Readonly<Record<EApprovalRequestKind, string>> = {
  [EApprovalRequestKind.CashSourceCreate]: 'Thêm nguồn tiền',
  [EApprovalRequestKind.CashSourceCustodianChange]: 'Đổi người giữ quỹ',
  [EApprovalRequestKind.CashSourceDeactivate]: 'Ngừng dùng nguồn tiền',
  [EApprovalRequestKind.CashSourceReactivate]: 'Dùng lại nguồn tiền',
  [EApprovalRequestKind.ControlSettingChange]: 'Đổi tham số kiểm soát',
  [EApprovalRequestKind.PeriodReopen]: 'Mở lại kỳ',
  [EApprovalRequestKind.FsIssueDateChange]: 'Sửa ngày phát hành báo cáo tài chính năm',
};

const storedChangesSchema = z.object({
  items: z.array(
    z.object({ field: z.string(), before: z.string().nullable(), after: z.string().nullable() }),
  ),
  data: z.record(z.string(), z.unknown()),
  /** The role that gave the requester the cell when it was sent (FIN-01 mục 6 dòng 23). */
  requesterRole: z.string().optional(),
});

const REQUEST_SELECT = {
  id: true,
  companyId: true,
  company: { select: { id: true, code: true, name: true, status: true } },
  kind: true,
  targetType: true,
  targetKey: true,
  summary: true,
  changes: true,
  reason: true,
  evidenceFileIds: true,
  requesterId: true,
  requester: { select: { id: true, name: true, email: true, status: true } },
  status: true,
  decidedById: true,
  decidedBy: { select: { id: true, name: true } },
  decidedAt: true,
  decisionNote: true,
  lastRemindedAt: true,
  createdAt: true,
} satisfies Prisma.ApprovalRequestSelect;

type TRequestRow = Prisma.ApprovalRequestGetPayload<{ select: typeof REQUEST_SELECT }>;

interface IDeciderContext {
  holders: ICeoHolder[];
  fallbackCompanyIds: string[];
  companyNames: Map<string, string>;
  ceoRoleName: string;
}

const toStored = (row: TRequestRow): IStoredApproval => ({
  id: row.id,
  kind: row.kind,
  companyId: row.companyId,
  targetType: row.targetType as EApprovalTargetType,
  targetKey: row.targetKey,
  data: storedChangesSchema.parse(row.changes).data,
  requesterId: row.requesterId,
  decidedById: row.decidedById,
  decidedAt: row.decidedAt,
});

const requestEntry = (
  action: EAuditAction,
  row: Pick<TRequestRow, 'id' | 'companyId'>,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin21,
  objectType: EAuditObjectType.ApprovalRequest,
  objectId: row.id,
  companyId: row.companyId,
  before: before && { ...before },
  after: after && { ...after },
});

/**
 * "Xác nhận của Tổng giám đốc" (FIN-21 UC 4.9) for the changes of Bảng 4.9. A module sends a
 * change in the transaction it saves the rest in; the decision then runs the module's handler in
 * the transaction that marks the request decided, so both happen together or not at all.
 */
@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly handlers: ApprovalHandlerRegistry,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly files: UploadedFilesService,
    private readonly settings: ControlSettingValuesService,
    private readonly loginAttempts: LoginAttemptsService,
  ) {}

  /** The phrase a notice names a request by: "Thêm nguồn tiền VCB-HL của Hoàn Long". */
  static describe(kind: EApprovalRequestKind, targetLabel: string, companyName: string): string {
    return `${KIND_LABELS[kind]} ${targetLabel} của ${companyName}`;
  }

  /**
   * 4.9 bước 2, 3: the request waits, the decider is told. 1a is the partial unique index on the
   * pending requests, 1c a group with no other CEO. Returns the notices to dispatch once saved.
   */
  async submit(
    tx: TClient,
    submission: IApprovalSubmission,
    context: IAuditContext,
  ): Promise<string[]> {
    const reason = submission.reason.trim();
    if (reason.length === 0) {
      throw approvalRefusal.reasonRequired();
    }
    if (reason.length > APPROVAL_REASON_MAX_LENGTH) {
      throw approvalRefusal.reasonTooLong();
    }
    const pending = await tx.approvalRequest.count({
      where: {
        kind: submission.kind,
        targetType: submission.targetType,
        targetKey: submission.targetKey,
        status: EApprovalRequestStatus.Pending,
      },
    });
    if (pending > 0) {
      throw approvalRefusal.alreadyPending(submission.targetType, submission.targetLabel);
    }
    const deciderContext = await this.loadDeciderContext(tx);
    const deciders = this.decidersOf(
      { companyId: submission.companyId, requesterId: submission.requesterId },
      deciderContext,
    );
    if (!deciders) {
      throw approvalRefusal.noDecider();
    }
    const evidenceOwner = {
      uploadedById: submission.requesterId,
      companyId: submission.companyId,
      purpose: EStoredFilePurpose.ApprovalEvidence,
    };
    if (!(await this.files.attach(tx, submission.evidenceFileIds, evidenceOwner))) {
      throw approvalRefusal.fileNotAttachable();
    }
    const handler = this.handlers.get(submission.kind);
    const permissionCode = composePermissionCode(EAuditModule.Fin02, handler.requiredAction);
    const requesterRole = await this.permissions.findGrantingRole(
      submission.requesterId,
      submission.companyId,
      permissionCode,
      tx,
    );
    const row = await tx.approvalRequest.create({
      data: {
        companyId: submission.companyId,
        kind: submission.kind,
        targetType: submission.targetType,
        targetKey: submission.targetKey,
        summary: submission.targetLabel,
        changes: JSON.parse(
          JSON.stringify({
            items: submission.changes,
            data: submission.data,
            ...(requesterRole === null ? {} : { requesterRole }),
          }),
        ) as Prisma.InputJsonValue,
        reason,
        evidenceFileIds: submission.evidenceFileIds,
        requesterId: submission.requesterId,
      },
      select: { id: true, companyId: true, createdAt: true },
    });
    await this.auditLog.record(
      tx,
      context,
      requestEntry(EAuditAction.Create, row, null, {
        kind: submission.kind,
        target: submission.targetLabel,
        changes: submission.changes,
      }),
    );
    const actorRole = await this.permissions.findGrantingRoleName(
      submission.requesterId,
      submission.companyId,
      permissionCode,
      tx,
    );
    const requester = await tx.user.findUniqueOrThrow({
      where: { id: submission.requesterId },
      select: { name: true },
    });
    return this.notifications.recordForAll(tx, deciders.userIds, {
      kind: ENotificationKind.ApprovalRequestedControl,
      payload: {
        actor: actorRole ? `${requester.name} (${actorRole})` : requester.name,
        at: row.createdAt.toISOString(),
        request: `${ApprovalsService.describe(
          submission.kind,
          submission.targetLabel,
          deciderContext.companyNames.get(submission.companyId) ?? '',
        )}${submission.detail ? `, ${submission.detail},` : ''}`,
      },
    });
  }

  /** The kinds of change a record waits for (QT-37.1, QT-93 f). */
  async findPendingKinds(
    client: TClient,
    targetType: EApprovalTargetType,
    targetKeys: readonly string[],
  ): Promise<Map<string, EApprovalRequestKind[]>> {
    const rows = await client.approvalRequest.findMany({
      where: {
        targetType,
        targetKey: { in: [...targetKeys] },
        status: EApprovalRequestStatus.Pending,
      },
      select: { targetKey: true, kind: true, requesterId: true },
    });
    const byKey = new Map<string, EApprovalRequestKind[]>();
    rows.forEach(({ targetKey, kind }) =>
      byKey.set(targetKey, [...(byKey.get(targetKey) ?? []), kind]),
    );
    return byKey;
  }

  /**
   * The pending requests of records, with their requesters (who sees "Rút đề nghị") and what each
   * would apply (a parameter's new value, Tham số bước 1).
   */
  async findPending(
    client: TClient,
    targetType: EApprovalTargetType,
    targetKeys: readonly string[],
  ): Promise<
    {
      id: string;
      targetKey: string;
      kind: EApprovalRequestKind;
      requesterId: string;
      requesterName: string;
      reason: string | null;
      evidenceFileIds: string[];
      data: Record<string, unknown>;
    }[]
  > {
    const rows = await client.approvalRequest.findMany({
      where: {
        targetType,
        targetKey: { in: [...targetKeys] },
        status: EApprovalRequestStatus.Pending,
      },
      select: {
        id: true,
        targetKey: true,
        kind: true,
        requesterId: true,
        requester: { select: { name: true } },
        reason: true,
        evidenceFileIds: true,
        changes: true,
      },
    });
    return rows.map(({ changes, requester, ...row }) => ({
      ...row,
      requesterName: requester.name,
      data: storedChangesSchema.parse(changes).data,
    }));
  }

  /**
   * FIN-02 QT-20.3 c: the pending request of `kind` on the target expires, in the transaction of the
   * change that makes it pointless. One conditional update: a request decided meanwhile is left as
   * it is and `null` comes back. Answers who sent it, who would have decided it and the audit line
   * the caller writes with the rest of its change.
   */
  async expirePending(
    tx: TClient,
    target: { kind: EApprovalRequestKind; targetType: EApprovalTargetType; targetKey: string },
  ): Promise<{ requesterId: string; deciderIds: string[]; auditEntry: IAuditEntry } | null> {
    const row = await tx.approvalRequest.findFirst({
      where: { ...target, status: EApprovalRequestStatus.Pending },
      select: REQUEST_SELECT,
    });
    if (!row) {
      return null;
    }
    const { count } = await tx.approvalRequest.updateMany({
      where: { id: row.id, status: EApprovalRequestStatus.Pending },
      data: { status: EApprovalRequestStatus.Expired },
    });
    if (count === 0) {
      return null;
    }
    const deciders = this.decidersOf(row, await this.loadDeciderContext(tx));
    return {
      requesterId: row.requesterId,
      deciderIds: deciders?.userIds ?? [],
      auditEntry: requestEntry(
        EAuditAction.Update,
        row,
        { status: EApprovalRequestStatus.Pending },
        { status: EApprovalRequestStatus.Expired },
      ),
    };
  }

  /** 4.9 bước 4: the menu shows to a CEO of any company and to whoever sent a request. */
  async isVisibleTo(userId: string): Promise<boolean> {
    const [ceo, sent] = await Promise.all([
      this.prisma.userCompanyRole.count({ where: { userId, role: ECompanyRole.Ceo } }),
      this.prisma.approvalRequest.count({ where: { requesterId: userId } }),
    ]);
    return ceo > 0 || sent > 0;
  }

  /**
   * 4.9 bước 4: across companies, the requests the viewer decides and those they sent, waiting
   * ones first, then the newest. A request another decider settled leaves this list; its detail
   * stays open to every decider, who may reach it from a notice.
   */
  async findAll(viewer: IAuthUser): Promise<IApprovalRequest[]> {
    const rows = await this.prisma.approvalRequest.findMany({
      where: {
        OR: [
          { requesterId: viewer.id },
          { decidedById: viewer.id },
          { status: EApprovalRequestStatus.Pending },
          // QT-20.3 c: a request that expired stays in the list of whoever would have decided it.
          { status: EApprovalRequestStatus.Expired },
        ],
      },
      select: REQUEST_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    const context = await this.loadDeciderContext(this.prisma);
    const views = await Promise.all(
      rows.map(async (row) => {
        const deciders = this.decidersOf(row, context);
        const isMine = maySeeRequest(
          {
            requesterId: row.requesterId,
            decidedById: row.decidedById,
            deciderIds: deciders?.userIds ?? [],
          },
          viewer.id,
        );
        return isMine ? this.toView(this.prisma, row, deciders, viewer.id) : null;
      }),
    );
    const visible = views.filter((view): view is IApprovalRequest => view !== null);
    const isWaiting = (view: IApprovalRequest): number =>
      Number(view.status === EApprovalRequestStatus.Pending);
    return visible.sort((a, b) => isWaiting(b) - isWaiting(a));
  }

  async findOne(viewer: IAuthUser, id: string): Promise<IApprovalRequest> {
    const row = await this.findRow(this.prisma, id);
    const deciders = this.decidersOf(row, await this.loadDeciderContext(this.prisma));
    this.assertMaySee(row, deciders, viewer.id);
    return this.toView(this.prisma, row, deciders, viewer.id);
  }

  /** A file of the request, for whoever may see the request (Bảng 4.9b row 9). */
  async readFile(viewer: IAuthUser, id: string, fileId: string): Promise<IStoredFileContent> {
    const request = await this.findOne(viewer, id);
    if (!request.evidenceFiles.some((file) => file.id === fileId)) {
      throw new NotFoundException('File not found');
    }
    return this.files.read(fileId);
  }

  /**
   * 4.9 bước 6: checks everything again (QT-37.2), then in one save applies the change, marks
   * the request confirmed and logs both with one trace. A second click finds it handled (6f).
   * Of several things that fail, the CEO reads one, the first of (6a, issue #82): the requester's
   * account, the record itself, the requester's permission.
   */
  async approve(viewer: IAuthUser, id: string, context: IAuditContext): Promise<IApprovalRequest> {
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const row = await this.findDecidable(tx, viewer, id);
      const handler = this.handlers.get(row.kind);
      await this.assertRequesterActive(tx, row);
      const refusal = await handler.recheck(tx, toStored(row));
      if (refusal) {
        throw refusal;
      }
      await this.assertRequesterStillMay(tx, row, handler.requiredAction);
      const decidedAt = await this.markDecided(tx, row, EApprovalRequestStatus.Approved, viewer.id);
      await this.auditLog.record(
        tx,
        context,
        requestEntry(
          EAuditAction.Update,
          row,
          { status: EApprovalRequestStatus.Pending },
          { status: EApprovalRequestStatus.Approved },
        ),
      );
      const applied = await handler.apply(
        tx,
        { ...toStored(row), decidedById: viewer.id, decidedAt },
        context,
      );
      const told = await this.recordDecided(tx, row, viewer.id, true, decidedAt);
      return [...applied, ...told];
    });
    this.notifications.dispatchAll(noticeIds);
    return this.findOne(viewer, id);
  }

  /** 6b: a rejection needs a note; the record goes back as it was (QT-37.5). */
  async reject(
    viewer: IAuthUser,
    id: string,
    note: string | undefined,
    context: IAuditContext,
  ): Promise<IApprovalRequest> {
    const decisionNote = note?.trim() ?? '';
    if (decisionNote.length === 0) {
      throw approvalRefusal.noteRequired();
    }
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const row = await this.findDecidable(tx, viewer, id);
      const decidedAt = await this.markDecided(
        tx,
        row,
        EApprovalRequestStatus.Rejected,
        viewer.id,
        decisionNote,
      );
      await this.auditLog.record(
        tx,
        context,
        requestEntry(
          EAuditAction.Update,
          row,
          { status: EApprovalRequestStatus.Pending },
          { status: EApprovalRequestStatus.Rejected, decisionNote },
        ),
      );
      await this.handlers.get(row.kind).discard(tx, toStored(row), context);
      return this.recordDecided(tx, row, viewer.id, false, decidedAt);
    });
    this.notifications.dispatchAll(noticeIds);
    return this.findOne(viewer, id);
  }

  /** 4a, Rút đề nghị: only the requester, only while it waits (QT-37.6, QT-83 c). */
  async withdraw(viewer: IAuthUser, id: string, context: IAuditContext): Promise<IApprovalRequest> {
    await this.prisma.serializable(async (tx) => {
      const row = await this.findRow(tx, id);
      this.assertMaySee(row, this.decidersOf(row, await this.loadDeciderContext(tx)), viewer.id);
      if (row.requesterId !== viewer.id) {
        throw approvalRefusal.notRequester();
      }
      this.assertCompanyActive(row);
      const { count } = await tx.approvalRequest.updateMany({
        where: { id, status: EApprovalRequestStatus.Pending },
        data: { status: EApprovalRequestStatus.Withdrawn },
      });
      if (count === 0) {
        throw row.status === EApprovalRequestStatus.Approved ||
          row.status === EApprovalRequestStatus.Rejected
          ? approvalRefusal.withdrawDecided()
          : approvalRefusal.alreadyHandled();
      }
      await this.auditLog.record(
        tx,
        context,
        requestEntry(
          EAuditAction.Update,
          row,
          { status: EApprovalRequestStatus.Pending },
          { status: EApprovalRequestStatus.Withdrawn },
        ),
      );
      await this.handlers.get(row.kind).discard(tx, toStored(row), context);
    });
    return this.findOne(viewer, id);
  }

  /**
   * 3a (QT-38.2): reminds the deciders of every request due today, skipping inactive companies,
   * every "Số ngày nhắc lại" of the request's company (QT-83 f). A request is claimed by a
   * conditional update first, so two runs remind it once (E54).
   */
  async remindDue(now: Date): Promise<number> {
    const rows = await this.prisma.approvalRequest.findMany({
      where: { status: EApprovalRequestStatus.Pending },
      select: REQUEST_SELECT,
    });
    const context = await this.loadDeciderContext(this.prisma);
    const companyIds = [...new Set(rows.flatMap((row) => (row.companyId ? [row.companyId] : [])))];
    const days = await this.settings.findReminderDays(this.prisma, companyIds);
    let reminded = 0;
    // One after the other: each is its own transaction and a request is never half reminded.
    for (const row of rows) {
      const isActive = row.company?.status === ECompanyStatus.Active;
      const everyDays = (row.companyId && days.get(row.companyId)) || 0;
      if (isActive && everyDays > 0 && isReminderDue(row, now, everyDays)) {
        const deciders = this.decidersOf(row, context);
        const noticeIds = await this.prisma.serializable(async (tx) => {
          const { count } = await tx.approvalRequest.updateMany({
            where: {
              id: row.id,
              status: EApprovalRequestStatus.Pending,
              lastRemindedAt: row.lastRemindedAt,
            },
            data: { lastRemindedAt: now },
          });
          if (count === 0 || !deciders) {
            return [];
          }
          return this.notifications.recordForAll(tx, deciders.userIds, {
            kind: ENotificationKind.ApprovalReminderControl,
            payload: {
              request: ApprovalsService.describe(row.kind, row.summary, row.company?.name ?? ''),
              since: row.createdAt.toISOString(),
            },
          });
        });
        this.notifications.dispatchAll(noticeIds);
        reminded += noticeIds.length > 0 ? 1 : 0;
      }
    }
    return reminded;
  }

  /** Every active CEO, and the companies in fallback order: a handful of rows. */
  private async loadDeciderContext(client: TClient): Promise<IDeciderContext> {
    const [companies, holders, ceoRole] = await Promise.all([
      client.company.findMany({
        select: { id: true, code: true, name: true, status: true, parentCompanyId: true },
      }),
      client.userCompanyRole.findMany({
        where: { role: ECompanyRole.Ceo, user: { status: UserStatus.ACTIVE } },
        select: { userId: true, companyId: true },
      }),
      client.companyRoleDefinition.findUnique({
        where: { code: ECompanyRole.Ceo },
        select: { displayName: true },
      }),
    ]);
    return {
      holders,
      fallbackCompanyIds: composeFallbackOrder(
        companies.map((company) => ({
          id: company.id,
          code: company.code,
          isRoot: company.parentCompanyId === null,
          isActive: company.status === ECompanyStatus.Active,
        })),
      ),
      companyNames: new Map(companies.map((company) => [company.id, company.name])),
      ceoRoleName: ceoRole?.displayName ?? 'Tổng giám đốc',
    };
  }

  private decidersOf(
    row: { companyId: string | null; requesterId: string },
    context: IDeciderContext,
  ): IApprovalDeciders | null {
    // Release 0 has no change shared by the group: a request always belongs to a company.
    const companyId = row.companyId ?? context.fallbackCompanyIds[0] ?? '';
    return resolveApprovalDeciders(
      { companyId, requesterId: row.requesterId },
      context.holders,
      context.fallbackCompanyIds,
    );
  }

  private async findRow(client: TClient, id: string): Promise<TRequestRow> {
    const row = await client.approvalRequest.findUnique({ where: { id }, select: REQUEST_SELECT });
    if (!row) {
      throw new NotFoundException('Request not found');
    }
    return row;
  }

  private assertMaySee(
    row: TRequestRow,
    deciders: IApprovalDeciders | null,
    viewerId: string,
  ): void {
    const facts = {
      requesterId: row.requesterId,
      decidedById: row.decidedById,
      deciderIds: deciders?.userIds ?? [],
    };
    if (!maySeeRequest(facts, viewerId)) {
      throw new NotFoundException('Request not found');
    }
  }

  private assertCompanyActive(row: TRequestRow): void {
    if (row.company && row.company.status !== ECompanyStatus.Active) {
      throw approvalRefusal.companyInactive(row.company.name);
    }
  }

  /** A pending request of an active company the viewer decides (6c, 6e, 6f). */
  private async findDecidable(tx: TClient, viewer: IAuthUser, id: string): Promise<TRequestRow> {
    const row = await this.findRow(tx, id);
    const deciders = this.decidersOf(row, await this.loadDeciderContext(tx));
    // Who may not see it learns nothing of it; a decided one was seen by its decider.
    this.assertMaySee(row, deciders, viewer.id);
    if (row.status !== EApprovalRequestStatus.Pending) {
      throw approvalRefusal.alreadyHandled();
    }
    this.assertCompanyActive(row);
    if (!deciders?.userIds.includes(viewer.id)) {
      throw new ForbiddenException('Not a decider of this request');
    }
    return row;
  }

  /**
   * 6a: the requester is not gone or locked, nor locked for a while by wrong passwords at any IP
   * address, which the CEO may wait out.
   */
  private async assertRequesterActive(tx: TClient, row: TRequestRow): Promise<void> {
    if (row.requester.status !== UserStatus.ACTIVE) {
      throw approvalRefusal.requesterInactive();
    }
    const locks = await this.loginAttempts.findLocks(row.requester.email, tx);
    if (locks.length > 0) {
      throw approvalRefusal.requesterTemporarilyLocked();
    }
  }

  /** 6a: the requester still holds the cell of the change. */
  private async assertRequesterStillMay(
    tx: TClient,
    row: TRequestRow,
    action: Parameters<typeof composePermissionCode>[1],
  ): Promise<void> {
    const held = await this.permissions.findCompaniesWithCell(
      tx,
      [row.requesterId],
      composePermissionCode(EAuditModule.Fin02, action),
    );
    if (!row.companyId || !held.get(row.requesterId)?.has(row.companyId)) {
      // FIN-02 4.4 Mở lại 4b names who lost the cell by the role that gave it when they sent the
      // request; a request sent before that was kept names the first role they hold there.
      const [held] = row.companyId
        ? await this.permissions.findRolesAt(tx, row.requesterId, row.companyId)
        : [];
      const role = storedChangesSchema.parse(row.changes).requesterRole ?? held;
      throw approvalRefusal.requesterLacksPermission([
        row.requester.name,
        role ?? '',
        row.company?.name ?? '',
      ]);
    }
  }

  /** 6f: only a request still pending is decided; the second click finds it handled. */
  private async markDecided(
    tx: TClient,
    row: TRequestRow,
    status: EApprovalRequestStatus,
    deciderId: string,
    decisionNote: string | null = null,
  ): Promise<Date> {
    const decidedAt = new Date();
    try {
      const { count } = await tx.approvalRequest.updateMany({
        where: { id: row.id, status: EApprovalRequestStatus.Pending },
        data: { status, decidedById: deciderId, decidedAt, decisionNote },
      });
      if (count === 0) {
        throw approvalRefusal.alreadyHandled();
      }
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw approvalRefusal.alreadyHandled();
      }
      throw error;
    }
    return decidedAt;
  }

  /** QT-37.9: the requester is told the decision. */
  private async recordDecided(
    tx: TClient,
    row: TRequestRow,
    deciderId: string,
    isApproved: boolean,
    at: Date,
  ): Promise<string[]> {
    const decider = await tx.user.findUniqueOrThrow({
      where: { id: deciderId },
      select: {
        name: true,
        companyRoles: { where: { role: ECompanyRole.Ceo }, select: { companyId: true } },
      },
    });
    const context = await this.loadDeciderContext(tx);
    const heldAt = decider.companyRoles.map(({ companyId }) => companyId);
    const where =
      row.companyId && !heldAt.includes(row.companyId) && heldAt[0]
        ? ` tại ${context.companyNames.get(heldAt[0]) ?? ''}`
        : '';
    const noticeId = await this.notifications.record(tx, {
      recipientUserId: row.requesterId,
      kind: ENotificationKind.ApprovalDecided,
      payload: {
        decider: `${decider.name} (${context.ceoRoleName}${where})`,
        request: ApprovalsService.describe(row.kind, row.summary, row.company?.name ?? ''),
        isApproved,
        at: at.toISOString(),
      },
    });
    return [noticeId];
  }

  private async toView(
    client: TClient,
    row: TRequestRow,
    deciders: IApprovalDeciders | null,
    viewerId: string,
  ): Promise<IApprovalRequest> {
    const stored = storedChangesSchema.parse(row.changes);
    const isCompanyActive = row.company ? row.company.status === ECompanyStatus.Active : true;
    return {
      id: row.id,
      company: row.company && {
        id: row.company.id,
        code: row.company.code,
        name: row.company.name,
      },
      kind: row.kind,
      targetType: row.targetType as EApprovalTargetType,
      targetLabel: row.summary,
      targetId: await this.handlers.get(row.kind).findTargetId(client, toStored(row)),
      changes: stored.items,
      reason: row.reason,
      evidenceFiles: (
        await this.files.findRefs(client, [
          ...(await this.handlers.get(row.kind).findFileIds(client, toStored(row))),
          ...row.evidenceFileIds,
        ])
      ).map(({ id, fileName }) => ({ id, fileName })),
      requester: { id: row.requester.id, fullName: row.requester.name },
      requestedAt: row.createdAt.toISOString(),
      status: row.status,
      decidedBy: row.decidedBy && { id: row.decidedBy.id, fullName: row.decidedBy.name },
      decidedAt: row.decidedAt?.toISOString() ?? null,
      decisionNote: row.decisionNote,
      isCompanyInactive: !isCompanyActive,
      rights: findApprovalRights(
        {
          isPending: row.status === EApprovalRequestStatus.Pending,
          isCompanyActive,
          requesterId: row.requesterId,
          deciderIds: deciders?.userIds ?? [],
        },
        viewerId,
      ),
    };
  }
}
