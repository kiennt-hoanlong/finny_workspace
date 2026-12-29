import { isDeepStrictEqual } from 'node:util';
import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  ECatalogStatus,
  ECompanyStatus,
  EPermissionAction,
  ERegulationTopic,
  IUpdateVoucherTypeInput,
  IVoucherType,
  IVoucherTypeDetail,
  IVoucherTypeInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { diffFields } from '../../common/rules/diff-fields';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { NumberingRuleWritesService } from '../numbering-rules/numbering-rule-writes.service';
import { VoucherTypeReadsService } from './voucher-type-reads.service';
import { VoucherTypeVersionsService } from './voucher-type-versions.service';
import {
  composeAttachmentRuleEntry,
  composeVoucherTypeEntry,
  toLockError,
  toVoucherTypeWriteError,
  voucherTypeConflict,
  voucherTypeRefusal,
} from './voucher-type.errors';
import {
  composeRegulationWarning,
  composeStoredVoucherType,
  findVoucherTypeRefusal,
  IStoredVoucherTypeFacts,
  isSuggestionChanged,
  isTurningCustomFormOn,
} from './voucher-type.rules';
import { toStoredFacts, TVoucherTypeRow } from './voucher-type.view';

type TClient = Prisma.TransactionClient;

const FIN02_VIEW = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);
const FIN02_UPDATE = composePermissionCode(EAuditModule.Fin02, EPermissionAction.Update);

/** How long an edit or a move waits for a posting that holds the type, as a write to the books does. */
const LOCK_TIMEOUT_MS = 5_000;
const EDIT_TIMEOUT_MS = 15_000;

/**
 * The writes of "Loại chứng từ" (FIN-02 UC 4.10, sequence 19). A create or an edit runs its checks
 * in the transaction that writes; the unique index on the code ignoring case and spaces keeps two
 * saves of one code from both passing 3a (E14). A changed retention is told to every CEO (Bảng 3.1 dòng
 * 25) once saved: a mail that fails does not undo the save (E18).
 */
@Injectable()
export class VoucherTypeWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: VoucherTypeReadsService,
    private readonly versions: VoucherTypeVersionsService,
    private readonly numbering: NumberingRuleWritesService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
  ) {}

  /** Bước 2, 3: saved Đang dùng with its shared rule, "Cần đính kèm" on. */
  async create(
    user: IAuthUser,
    input: IVoucherTypeInput,
    context: IAuditContext,
  ): Promise<IVoucherTypeDetail> {
    try {
      const id = await this.prisma.serializable(async (tx) => {
        const { retention, savedAnyway } = await this.check(tx, user, input, null, null);
        const data = { ...composeStoredVoucherType(input), retention };
        const created = await tx.voucherType.create({
          data: {
            ...data,
            attachmentRules: { create: { companyId: null, attachmentRequired: true } },
          },
          select: { id: true, attachmentRules: { select: { id: true } } },
        });
        await this.auditLog.record(tx, context, [
          composeVoucherTypeEntry(EAuditAction.Create, created.id, null, {
            ...data,
            ...(savedAnyway && { savedWithoutRegulation: true }),
          }),
          ...created.attachmentRules.map((rule) =>
            composeAttachmentRuleEntry(
              EAuditAction.Create,
              { id: rule.id, companyId: null },
              null,
              { voucherTypeId: created.id, attachmentRequired: true, requiredSince: null },
            ),
          ),
        ]);
        return created.id;
      });
      return await this.reads.findOne(id);
    } catch (error) {
      throw toVoucherTypeWriteError(error, input.code);
    }
  }

  /**
   * Bước 3, luồng sửa: 3h on top of the checks of a create; the code locks once used (QT-02). A save
   * sent again by whoever made it writes nothing and warns of nothing (FIN-01 mục 6 dòng 7).
   */
  async update(
    user: IAuthUser,
    id: string,
    input: IUpdateVoucherTypeInput,
    context: IAuditContext,
  ): Promise<IVoucherTypeDetail> {
    const companyId = workingCompanyOf(user);
    let noticeIds: string[];
    try {
      noticeIds = await this.behindTypeLock(id, async (tx) => {
        const row = await this.versions.findType(tx, id, context);
        const sent = { ...composeStoredVoucherType(input), retention: input.retention };
        const verdict = await this.versions.assertTypeFresh(
          tx,
          row,
          input.expectedUpdatedAt,
          context,
          isDeepStrictEqual(this.storedValues(row), sent),
        );
        if (verdict === 'repeat') {
          return [];
        }
        const { retention, savedAnyway } = await this.check(
          tx,
          user,
          input,
          id,
          toStoredFacts(row),
        );
        const data = { ...composeStoredVoucherType(input), retention };
        if (isSuggestionChanged(row, data)) {
          // 3e: companies that gave numbers by the old suggestion keep it.
          const kept = await this.numbering.keepLockedSuggestions(tx, row);
          await Promise.all(kept.map((entry) => this.auditLog.record(tx, context, entry)));
        }
        await tx.voucherType.update({ where: { id }, data });
        const diff = diffFields(this.storedValues(row), data);
        await this.auditLog.record(
          tx,
          context,
          composeVoucherTypeEntry(EAuditAction.Update, id, diff.before, {
            ...diff.after,
            ...(savedAnyway && { savedWithoutRegulation: true }),
          }),
        );
        return retention === row.retention
          ? []
          : this.recordRetentionNotice(tx, user, companyId, data.name);
      });
    } catch (error) {
      throw toVoucherTypeWriteError(error, input.code);
    }
    this.notifications.dispatchAll(noticeIds);
    return this.reads.findOne(id);
  }

  /** Luồng ngừng dùng bước 1; Phiếu kế toán never stops (1a, QT-76). */
  async deactivate(
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IVoucherType> {
    const step = { from: ECatalogStatus.Active, to: ECatalogStatus.Inactive };
    return this.moveStatus(id, step, expectedUpdatedAt, context);
  }

  /** "Dùng lại": no confirmation. */
  async reactivate(
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IVoucherType> {
    const step = { from: ECatalogStatus.Inactive, to: ECatalogStatus.Active };
    return this.moveStatus(id, step, expectedUpdatedAt, context);
  }

  /** Luồng xóa bước 2: a type nothing points at, with its rules (2a, 2b). */
  async remove(id: string, expectedUpdatedAt: string, context: IAuditContext): Promise<void> {
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.versions.findTypeToDelete(tx, id, context);
        if (!row) {
          return;
        }
        const facts = toStoredFacts(row);
        if (facts.isSystem) {
          throw voucherTypeConflict(EApiErrorCode.VoucherTypeSystem);
        }
        await this.versions.assertTypeFresh(tx, row, expectedUpdatedAt, context);
        if (facts.isUsed) {
          throw voucherTypeConflict(EApiErrorCode.VoucherTypeInUse);
        }
        const rules = await tx.voucherAttachmentRule.findMany({
          where: { voucherTypeId: id },
          select: { id: true, companyId: true, attachmentRequired: true, note: true },
        });
        await tx.voucherType.delete({ where: { id } });
        await this.auditLog.record(tx, context, [
          composeVoucherTypeEntry(
            EAuditAction.Delete,
            id,
            { code: row.code, name: row.name },
            null,
          ),
          ...rules.map((rule) => composeAttachmentRuleEntry(EAuditAction.Delete, rule, rule, null)),
        ]);
      });
    } catch (error) {
      // An entry or a rule that came between the check and the delete (QT-02).
      if (isForeignKeyViolation(error, '_fkey')) {
        throw voucherTypeConflict(EApiErrorCode.VoucherTypeInUse);
      }
      throw error;
    }
  }

  /**
   * Every check of 3a to 3i in the order of the flowchart, then 3b. Gives the retention to save and
   * whether "Vẫn lưu" saved a custom form without a regulation (QT-85).
   */
  private async check(
    tx: TClient,
    user: IAuthUser,
    input: IVoucherTypeInput,
    id: string | null,
    stored: IStoredVoucherTypeFacts | null,
  ) {
    const refusal = findVoucherTypeRefusal(input, stored, await this.isCodeTaken(tx, input, id));
    if (refusal || input.retention === null) {
      throw voucherTypeRefusal(
        refusal ?? { code: EApiErrorCode.VoucherTypeRetentionRequired, mentions: [] },
      );
    }
    const warning = isTurningCustomFormOn(input.isCustomForm, stored?.isCustomForm ?? null)
      ? await this.findRegulationWarning(tx, user)
      : null;
    if (warning && input.acknowledgeMissingRegulation !== true) {
      throw voucherTypeConflict(EApiErrorCode.VoucherTypeRegulationMissing, warning);
    }
    return {
      retention: input.retention,
      savedAnyway: warning !== null && input.isDeclaringRegulation !== true,
    };
  }

  /** 3a (QT-43 a): another type with the code, trimmed and case aside. */
  private async isCodeTaken(tx: TClient, input: IVoucherTypeInput, id: string | null) {
    const code = input.code.trim();
    // Ids are uuids: an empty one excludes nothing.
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "voucher_types"
      WHERE upper(btrim("code")) = upper(${code}) AND "id" <> ${id ?? ''}
      LIMIT 1`;
    return rows.length > 0;
  }

  /**
   * 3b (QT-45 b): the active companies with no regulation on vouchers; the caller sees the names
   * of those they may view, the others as a number.
   */
  private async findRegulationWarning(tx: TClient, user: IAuthUser): Promise<string[] | null> {
    const lacking = await tx.company.findMany({
      where: {
        status: ECompanyStatus.Active,
        accountingRegulations: { none: { topic: ERegulationTopic.Voucher } },
      },
      orderBy: { code: 'asc' },
      select: { id: true, name: true },
    });
    const viewable = await this.permissions.findCompaniesWithCell(tx, [user.id], FIN02_VIEW);
    return composeRegulationWarning(lacking, viewable.get(user.id) ?? new Set());
  }

  /** Bảng 3.1 dòng 25: the CEO of every active company, the one who changed it aside. */
  private async recordRetentionNotice(
    tx: TClient,
    user: IAuthUser,
    companyId: string,
    voucherTypeName: string,
  ): Promise<string[]> {
    const directors = await this.recipients.findForCatalogueChange(tx, null, user.id);
    const ofActive = await tx.userCompanyRole.findMany({
      where: {
        userId: { in: directors },
        role: CompanyRole.CEO,
        company: { status: ECompanyStatus.Active },
      },
      select: { userId: true },
    });
    const told = new Set(ofActive.map(({ userId }) => userId));
    return this.notifications.recordForAll(
      tx,
      directors.filter((recipientId) => told.has(recipientId)),
      {
        kind: ENotificationKind.VoucherRetentionChangedControl,
        payload: {
          actor: await this.permissions.composeActorLabel(tx, user.id, companyId, FIN02_UPDATE),
          at: new Date().toISOString(),
          voucherTypeName,
        },
      },
    );
  }

  /**
   * Behind the lock an edit takes, so a move and an edit made on one reading go one after the other:
   * the second one finds the version of the first (FIN-01 mục 6 dòng 7, 12).
   */
  private async moveStatus(
    id: string,
    step: { from: ECatalogStatus; to: ECatalogStatus },
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IVoucherType> {
    try {
      await this.behindTypeLock(id, async (tx) => {
        const row = await this.versions.findType(tx, id, context);
        if (row.isSystem && step.to === ECatalogStatus.Inactive) {
          throw voucherTypeConflict(EApiErrorCode.VoucherTypeSystem);
        }
        const verdict = await this.versions.assertTypeMove(
          tx,
          row,
          step,
          expectedUpdatedAt,
          context,
        );
        if (verdict === 'repeat') {
          return;
        }
        await tx.voucherType.update({ where: { id }, data: { status: step.to } });
        const [before, after] = [{ status: step.from }, { status: step.to }];
        const entry = composeVoucherTypeEntry(EAuditAction.Update, id, before, after);
        await this.auditLog.record(tx, context, entry);
      });
    } catch (error) {
      throw toLockError(error);
    }
    return this.reads.findSummary(id);
  }

  /**
   * READ COMMITTED behind FOR UPDATE on the type: FIN-13 reads the suggestion under FOR SHARE, so the
   * sequences read after the lock include every number it gave by the old one (3e).
   */
  private behindTypeLock<T>(id: string, work: (tx: TClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('lock_timeout', ${String(LOCK_TIMEOUT_MS)}, true)`;
        await tx.$queryRaw`SELECT "id" FROM "voucher_types" WHERE "id" = ${id} FOR UPDATE`;
        return work(tx);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        timeout: EDIT_TIMEOUT_MS,
      },
    );
  }

  private storedValues(row: TVoucherTypeRow): Record<string, unknown> {
    return {
      code: row.code,
      name: row.name,
      defaultPrefix: row.defaultPrefix,
      moduleCode: row.moduleCode,
      tt99FormNo: row.tt99FormNo,
      isCustomForm: row.isCustomForm,
      isDirectPosting: row.isDirectPosting,
      defaultResetCycle: row.defaultResetCycle,
      suggestedPattern: row.suggestedPattern,
      suggestedSeqLength: row.suggestedSeqLength,
      retention: row.retention,
    };
  }
}
